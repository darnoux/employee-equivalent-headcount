// `eeh merge` for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Combines scans from several machines into one profile. Each profile needs the ledger the scanner wrote next to it
// with `eeh --ledger`. Items are counted once across machines: sessions by session id, subagent runs by spawn id,
// tool calls by tool call id, commits by SHA, pull requests by repo and number. Ids are hashed. A page written in an
// agent session counts once by its hashed path. Bulk page counts from git travel with their commit.
// Reads only the files named on the command line and their ledgers. Writes the merged profile and its ledger.
import fs from 'node:fs';
import path from 'node:path';
import { DEPARTMENTS } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { seal, check } from '../core/integrity.js';
import { assemble, ordered } from './assemble.js';
import { LEDGER_SCHEMA, LEDGER_PRIVACY, hid, prKey, sessionRecord, ledgerToEvent, checkLedger, ledgerPathFor } from './ledger.js';

const r1 = x => Math.round(x * 10) / 10;
const rc = x => Math.round(Math.min(1, Math.max(0, x)) * 100) / 100;
const day = 864e5;
export const MAX_MACHINES = 20;

/** The team size used when --humans is not given: the largest one in the profiles. The CLI says so. */
export const defaultHumans = profiles => Math.max(...profiles.map(p => p.humans || 1));

/** Build the ledger of one scan. All ids are hashed here. Called by cli/index.js after the profile is sealed. */
export function buildLedger({ profile, claude, codex, git, skillsByDept }) {
  const gitUsed = !!(git && git.used);
  const items = [].concat(claude && claude.items || [], codex && codex.items || []);
  return {
    schema: LEDGER_SCHEMA,
    note: LEDGER_PRIVACY,
    profile_integrity: profile.integrity,
    window: profile.window,
    humans: profile.humans,
    peak_parallel: (profile.agents && profile.agents.peak_parallel) || 0,
    coverage: profile.coverage || 0,
    sources: profile.sources,
    git: { used: gitUsed, blame_complete: gitUsed ? !!git.blame_complete : true },
    skills: skillsByDept || {},
    sessions: items.map(it => sessionRecord({ ...it, git: gitUsed })),
    commits: gitUsed ? (git.perCommit || []).map(([sha, lines, bug, pages, templates]) => [hid('commit', sha), Math.round(lines * 1000) / 1000, bug, pages, templates]) : [],
    prs: [...new Set([...(claude && claude.prLinks || [])].map(u => hid('pr', prKey(u))))]
  };
}

export const WINDOW_MISMATCH = 'The profiles cover different windows. Scan every machine over the same dates before merging.';

/** The shared window. Every profile must cover the same from, to and days, or the merge is refused. */
export function mergeWindow(ws) {
  const key = w => [w && w.from || '', w && w.to || '', w && w.days || 0].join('|');
  if (new Set(ws.map(key)).size !== 1) throw new Error(WINDOW_MISMATCH);
  const w = ws[0];
  return Object.fromEntries(['from', 'to', 'days'].filter(k => w[k] !== undefined).map(k => [k, w[k]]));
}

/** Total active time of one session record, for picking the longer copy of a duplicate session. */
const sessionMs = s => Object.values(s.ms || {}).reduce((a, b) => a + b, 0);
/** true when copy a beats copy b: more active time, then more tool calls, then more tools, then the larger JSON. Order free. */
function longer(a, b) {
  const d = sessionMs(a) - sessionMs(b) || a.tool_calls - b.tool_calls || (a.tools || []).length - (b.tools || []).length;
  if (d) return d > 0;
  return JSON.stringify(a) > JSON.stringify(b);
}

/**
 * mergeLedgers(entries, params, opts) -> { profile (sealed), ledger, machines }
 * entries: [{ profile, ledger }]. Every profile must cover the same window. Counts do not depend on the order.
 * A duplicate session keeps its longer copy, a duplicate commit keeps its smaller surviving line count.
 */
export function mergeLedgers(entries, params, opts = {}) {
  if (!entries.length) throw new Error('Give at least one profile to merge.');
  if (entries.length > MAX_MACHINES) throw new Error('At most ' + MAX_MACHINES + ' profiles in one merge.');
  mergeWindow(entries.map(e => e.profile.window));
  // Sessions: when two machines hold the same session, the longer copy wins, whatever the order on the command line.
  const best = new Map();
  for (const [i, { ledger: L }] of entries.entries()) {
    for (const s of L.sessions) {
      const cur = best.get(s.id);
      if (!cur || longer(s, cur.s)) best.set(s.id, { s, i });
    }
  }
  const machines = entries.map((e, i) => ({ label: 'machine-' + (i + 1), sessions: 0, subagent_runs: 0, commits: 0, prs_merged: 0, duplicates: 0 }));
  for (const [i, { ledger: L }] of entries.entries()) for (const s of L.sessions) if (best.get(s.id).s !== s) machines[i].duplicates++;
  const seen = { tool: new Set(), commit: new Map(), pr: new Set() };
  const kept = { sessions: [], commits: [], prs: [] };
  const events = [], deptMs = {};
  let mainSessions = 0, subRuns = 0, tokens = 0, toolCalls = 0, nonGitLines = 0;
  // Sessions are processed in id order so a tool call shared by two sessions lands the same way in any order.
  for (const { s, i } of [...best.values()].sort((a, b) => (a.s.id < b.s.id ? -1 : a.s.id > b.s.id ? 1 : 0))) {
    const m = machines[i];
    kept.sessions.push(s);
    if (s.sub) { subRuns++; m.subagent_runs++; } else { mainSessions++; m.sessions++; }
    for (const [d, v] of Object.entries(s.ms)) deptMs[d] = (deptMs[d] || 0) + v;
    tokens += s.tokens; toolCalls += s.tool_calls;
    for (const [tid, evs, lines] of s.tools) {
      if (tid) { if (seen.tool.has(tid)) continue; seen.tool.add(tid); }
      for (const e of evs) events.push(ledgerToEvent(e));
      if (!s.git) nonGitLines += lines;
    }
  }
  for (const [i, { ledger: L }] of entries.entries()) {
    const m = machines[i];
    // A commit seen on two machines counts once and keeps the smaller surviving line count, so a stale clone never adds lines.
    for (const c of L.commits) {
      const at = seen.commit.get(c[0]);
      if (at !== undefined) { m.duplicates++; if (c[1] < kept.commits[at][1]) kept.commits[at] = c; continue; }
      seen.commit.set(c[0], kept.commits.length); kept.commits.push(c); m.commits++;
    }
    for (const p of L.prs) {
      if (seen.pr.has(p)) { m.duplicates++; continue; }
      seen.pr.add(p); kept.prs.push(p); m.prs_merged++;
    }
  }

  const ledgers = entries.map(e => e.ledger), profiles = entries.map(e => e.profile);
  const anyGit = ledgers.some(L => L.git && L.git.used);
  let git = null;
  if (anyGit) {
    const sum = k => kept.commits.reduce((a, c) => a + c[k], 0);
    const complete = ledgers.every(L => !L.git.used || L.git.blame_complete) && nonGitLines === 0;
    git = { used: true, commits: kept.commits.length, bugsFixed: sum(2), code_lines_surviving: Math.round(sum(1) + nonGitLines), blame_complete: complete, pages: sum(3), templates: sum(4) };
  }
  const skillsByDept = {};
  for (const L of ledgers) for (const [d, n] of Object.entries(L.skills || {})) if (DEPARTMENTS.includes(d)) skillsByDept[d] = Math.max(skillsByDept[d] || 0, n);
  const { departments } = assemble({ events, git, prs: kept.prs.length, codeLines: anyGit ? 0 : nonGitLines, deptMs, skillsByDept }, params);

  const src = k => {
    const used = profiles.filter(p => p.sources && p.sources[k] && p.sources[k].used);
    if (!used.length) return { used: false };
    const cov = used.map(p => p.sources[k].coverage).filter(x => typeof x === 'number');
    return cov.length ? { used: true, coverage: rc(cov.reduce((a, b) => a + b, 0) / cov.length) } : { used: true };
  };
  const activeMs = Object.values(deptMs).reduce((a, b) => a + b, 0);
  const humans = opts.humans || defaultHumans(profiles);
  const first = profiles[0];
  const profile = ordered({
    schema: 'eeh.profile/1',
    generator: first.generator,
    method_version: params.method_version,
    archetype: profiles.every(p => p.archetype === first.archetype) ? first.archetype : undefined,
    window: mergeWindow(profiles.map(p => p.window)),
    humans,
    fte_country: profiles.every(p => p.fte_country === first.fte_country) ? first.fte_country : undefined,
    sources: { claude_code: src('claude_code'), codex: src('codex'), git: src('git'), self_report: { used: false }, machines },
    agents: {
      sessions: mainSessions,
      subagent_runs: subRuns,
      active_hours: r1(activeMs / 36e5),
      peak_parallel: Math.max(0, ...ledgers.map(L => L.peak_parallel || 0)),
      output_tokens: tokens,
      tool_calls: toolCalls
    },
    departments,
    coverage: rc(profiles.reduce((a, p) => a + (p.coverage || 0), 0) / profiles.length)
  });
  const sealed = seal(profile);
  const ledger = {
    schema: LEDGER_SCHEMA,
    note: LEDGER_PRIVACY,
    profile_integrity: sealed.integrity,
    window: sealed.window,
    humans: sealed.humans,
    peak_parallel: sealed.agents.peak_parallel,
    coverage: sealed.coverage,
    sources: { claude_code: sealed.sources.claude_code, codex: sealed.sources.codex, git: sealed.sources.git, self_report: sealed.sources.self_report },
    git: { used: anyGit, blame_complete: git ? git.blame_complete : true },
    skills: skillsByDept,
    sessions: kept.sessions,
    commits: kept.commits,
    prs: kept.prs
  };
  return { profile: sealed, ledger, machines };
}

/** Read one profile and the ledger next to it. Throws with a plain message when either one is missing or does not match. */
export function readPair(file, schema, params) {
  const name = path.basename(file);
  let profile, ledger;
  try { profile = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(name + ' could not be read as JSON.'); }
  const v = validate(schema, profile);
  if (!v.ok) throw new Error(name + ' is not an eeh.profile/1 file.');
  if (!profile.integrity || !check(profile)) throw new Error(name + ' changed since the scanner sealed it, so it cannot be merged.');
  const lp = ledgerPathFor(file);
  try { ledger = JSON.parse(fs.readFileSync(lp, 'utf8')); } catch { throw new Error(name + ' has no ledger next to it (' + path.basename(lp) + '). Scan that machine again with --ledger.'); }
  const bad = checkLedger(ledger, params);
  if (bad.length) throw new Error(path.basename(lp) + ' is not a valid ledger: ' + bad.slice(0, 3).join(', ') + '.');
  if (ledger.profile_integrity !== profile.integrity) throw new Error(path.basename(lp) + ' belongs to another scan than ' + name + '.');
  return { profile, ledger };
}
