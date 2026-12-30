#!/usr/bin/env node
// Leaderboard ingest for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
//
// Called by .github/workflows/leaderboard.yml. Every input comes through environment variables and is
// parsed here in Node. Nothing from an issue or comment is ever placed in a shell command.
//
// Env:
//   EEH_EVENT          "submit" (issue opened) or "comment" (issue comment created)
//   EEH_BODY           issue body (untrusted)
//   EEH_COMMENT        comment body (untrusted)
//   EEH_SENDER_ID      numeric GitHub user id of the event sender
//   EEH_SENDER_LOGIN   GitHub login of the event sender
//   EEH_SENDER_CREATED ISO date the sender account was created (from the GitHub API)
//   EEH_ISSUE          issue number
//   EEH_NOW            optional ISO timestamp (tests)
//   EEH_COMMENT_FILE   where to write the reply comment (markdown)
//   GITHUB_OUTPUT      outcome=accepted|held|rejected|removed|ignored

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { check as integrityCheck } from '../core/integrity.js';
import { check as plausible, cleanLabel } from '../core/plausibility.js';
import { loadCore, writeBoard } from './build-leaderboard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MIN_ACCOUNT_AGE_DAYS = 30;
export const MAX_BODY_BYTES = 20000;
const CREDIT = 'Employee Equivalent Headcount by David Arnoux · [heyarnoux.com](https://heyarnoux.com)';

/** Splits an issue form body into { heading: text } sections. */
export function sections(body) {
  const out = {};
  const parts = String(body || '').replace(/\r\n/g, '\n').split(/^###[ \t]+(.+)$/m);
  for (let i = 1; i < parts.length; i += 2) out[parts[i].trim()] = (parts[i + 1] || '').trim();
  return out;
}

function pick(sec, prefix) {
  const k = Object.keys(sec).find(h => h.toLowerCase().startsWith(prefix));
  return k === undefined ? undefined : sec[k];
}

/** Pulls the profile JSON text, the display name, the company and the consent box out of an issue body. */
export function parseIssueBody(body) {
  const sec = sections(body);
  let profileText = pick(sec, 'eeh profile');
  if (profileText !== undefined) {
    const fence = profileText.match(/```[a-z]*\n([\s\S]*?)\n?```/);
    if (fence) profileText = fence[1];
  }
  const consentText = pick(sec, 'consent') || '';
  return {
    profileText: profileText === undefined ? null : profileText.trim(),
    displayName: pick(sec, 'display name'),
    company: pick(sec, 'company'),
    consent: /^- \[[xX]\]/m.test(consentText)
  };
}

function safePath(p) { return String(p).replace(/[^A-Za-z0-9_.$\[\]]/g, '').slice(0, 80); }

/**
 * Pure-ish core of the Action. Reads and writes only under entriesDir and the board file.
 * Returns { outcome, comment, labels, close, entry }.
 */
export function handleSubmit(input, ctx) {
  const { body, sender, issue } = input;
  const now = input.now ? new Date(input.now) : new Date();
  const reply = (outcome, lines, extra = {}) => ({ outcome, comment: lines.concat(['', CREDIT]).join('\n'), labels: [], close: true, ...extra });

  if (!/^\d{1,12}$/.test(String(sender && sender.id))) return reply('rejected', ['Could not read the GitHub user id of this issue. Nothing was added.']);
  const created = Date.parse(sender.created_at || '');
  if (!isFinite(created)) return reply('rejected', ['Could not check the age of this GitHub account. Nothing was added.']);
  const ageDays = (now.getTime() - created) / 86400000;
  if (ageDays < MIN_ACCOUNT_AGE_DAYS) return reply('rejected', ['The leaderboard takes entries from GitHub accounts that are at least ' + MIN_ACCOUNT_AGE_DAYS + ' days old. Nothing was added.']);
  if (Buffer.byteLength(String(body || ''), 'utf8') > MAX_BODY_BYTES) return reply('rejected', ['The issue is larger than ' + MAX_BODY_BYTES + ' bytes. A profile is about 1 KB. Nothing was added.']);

  const parsed = parseIssueBody(body);
  if (!parsed.consent) return reply('rejected', ['The consent box was not ticked. Nothing was added.']);
  if (!parsed.profileText) return reply('rejected', ['No profile JSON found in the issue. Nothing was added.']);

  let profile;
  try { profile = JSON.parse(parsed.profileText); }
  catch { return reply('rejected', ['The profile is not valid JSON. Copy it again from the app without edits. Nothing was added.']); }
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return reply('rejected', ['The profile must be a JSON object. Nothing was added.']);

  const v = validate(ctx.core.schema, profile);
  if (!v.ok) {
    const shown = v.errors.slice(0, 5).map(e => '- `' + safePath(e.split(':')[0]) + '` ' + e.split(':').slice(1).join(':').replace(/[^A-Za-z0-9 .,_-]/g, '').trim());
    return reply('rejected', ['The profile does not match eeh.profile/1. Nothing was added.', ''].concat(shown));
  }
  if (!integrityCheck(profile)) return reply('rejected', ['The profile checksum does not match its content, so it was edited after the app sealed it. Run the scan again and submit without edits. Nothing was added.']);

  const result = compute(profile, ctx.core.params, ctx.core.baselines, { measuredOnly: true });
  const pl = plausible(profile, result);
  if (!pl.ok) {
    return reply('rejected', ['The profile did not pass the plausibility checks. Nothing was added.', ''].concat(pl.flags.filter(f => f.severity === 'reject').map(f => '- ' + f.message)));
  }

  const name = cleanLabel(parsed.displayName);
  const company = cleanLabel(parsed.company);
  const file = path.join(ctx.entriesDir, sender.id + '.json');
  let previous = null;
  try { previous = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { previous = null; }
  const login = /^[A-Za-z0-9-]{1,39}$/.test(sender.login || '') ? sender.login : null;

  const entry = {
    schema: 'eeh.entry/1',
    github_id: String(sender.id),
    github_login: login,
    display_name: name.value,
    company: company.value,
    company_verified: !!(previous && previous.company_verified === true && previous.company === company.value && company.value),
    reviewed: false,
    status: pl.held ? 'held' : 'ranked',
    issue: Number.isInteger(issue) ? issue : null,
    submitted_at: now.toISOString(),
    profile
  };
  fs.mkdirSync(ctx.entriesDir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(entry, null, 2) + '\n');
  writeBoard(ctx.root, { core: ctx.core, entriesDir: ctx.entriesDir, out: ctx.boardFile });

  const lines = [];
  lines.push(previous ? 'Your entry was updated. One entry per GitHub account, the newest one counts.' : 'Thanks. Your entry was added.');
  lines.push('');
  lines.push('- EEH (recomputed from your counts, measured inputs only): **' + result.display.eeh + '**, range ' + result.display.band);
  lines.push('- Leverage per person: ' + result.display.leverage);
  lines.push('- Window: ' + result.window.days + ' days. Method ' + result.method_version + ', params ' + result.params_version + '.');
  if (name.reason) lines.push('- The display name was left out (' + name.reason + '). Your GitHub handle shows instead.');
  if (company.reason) lines.push('- The company was left out (' + company.reason + ').');
  if (company.value && !entry.company_verified) lines.push('- The company shows once David Arnoux checks it by hand.');
  if (pl.held) lines.push('- ' + pl.flags.find(f => f.severity === 'hold').message);
  lines.push('');
  lines.push('To remove your entry, comment `/remove` on this issue.');
  return { ...reply(pl.held ? 'held' : 'accepted', lines), labels: pl.held ? ['held for review'] : [], close: !pl.held, entry };
}

/** "/remove" by the comment author deletes the author's own entry (entries are keyed by user id). */
export function handleComment(input, ctx) {
  const text = String(input.body || '').trim();
  if (text !== '/remove') return { outcome: 'ignored', comment: '', labels: [], close: false };
  if (!/^\d{1,12}$/.test(String(input.sender && input.sender.id))) return { outcome: 'ignored', comment: '', labels: [], close: false };
  const file = path.join(ctx.entriesDir, input.sender.id + '.json');
  if (!fs.existsSync(file)) {
    return { outcome: 'ignored', comment: 'No leaderboard entry belongs to your account, so nothing was removed.\n\n' + CREDIT, labels: [], close: false };
  }
  fs.unlinkSync(file);
  writeBoard(ctx.root, { core: ctx.core, entriesDir: ctx.entriesDir, out: ctx.boardFile });
  return { outcome: 'removed', comment: 'Your entry was removed from the leaderboard and the board was rebuilt.\n\n' + CREDIT, labels: [], close: true };
}

export function context(root = ROOT, over = {}) {
  return {
    root,
    core: over.core || loadCore(root),
    entriesDir: over.entriesDir || path.join(root, 'leaderboard/entries'),
    boardFile: over.boardFile || path.join(root, 'web/data/leaderboard.json')
  };
}

function main() {
  const env = process.env;
  const ctx = context();
  const input = {
    body: (env.EEH_EVENT === 'comment' ? env.EEH_COMMENT : env.EEH_BODY) || '',
    sender: { id: env.EEH_SENDER_ID, login: env.EEH_SENDER_LOGIN, created_at: env.EEH_SENDER_CREATED },
    issue: parseInt(env.EEH_ISSUE, 10),
    now: env.EEH_NOW || undefined
  };
  const res = env.EEH_EVENT === 'comment' ? handleComment(input, ctx) : handleSubmit(input, ctx);
  if (env.EEH_COMMENT_FILE) fs.writeFileSync(env.EEH_COMMENT_FILE, res.comment || '');
  if (env.GITHUB_OUTPUT) {
    const label = res.labels.includes('held for review') ? 'held' : 'none';
    fs.appendFileSync(env.GITHUB_OUTPUT, 'outcome=' + res.outcome + '\nclose=' + (res.close ? 'true' : 'false') + '\nlabel=' + label + '\n');
  }
  console.log('outcome=' + res.outcome);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
