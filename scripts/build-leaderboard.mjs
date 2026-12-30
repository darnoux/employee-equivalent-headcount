#!/usr/bin/env node
// Rebuilds web/data/leaderboard.json from leaderboard/entries/*.json.
// Employee Equivalent Headcount by David Arnoux · heyarnoux.com
//
// Every entry is recomputed from its stored counts with core/ee.js (measured only), so a method or
// params change flows through on the next build. Numbers a user typed are never read.
// Held entries (plausibility severity "hold") stay off the board until the entry file has "reviewed": true.
// Company names show only when the entry file has "company_verified": true (set by hand).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute, DEPARTMENTS, GENERATOR } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { check as integrityCheck } from '../core/integrity.js';
import { check as plausible, bracketOf, cleanLabel } from '../core/plausibility.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BOARD_SCHEMA = 'eeh.leaderboard/1';
const readJSON = p => JSON.parse(fs.readFileSync(p, 'utf8'));

export function loadCore(root = ROOT) {
  return {
    params: readJSON(path.join(root, 'core/params.json')),
    baselines: readJSON(path.join(root, 'core/baselines.json')),
    schema: readJSON(path.join(root, 'schema/profile.schema.json'))
  };
}

const r3 = x => Math.round(x * 1000) / 1000;

/** Turns one stored entry into a public board row, or null when it must stay off the board. */
export function rowFor(entry, core) {
  if (!entry || !/^\d{1,12}$/.test(String(entry.github_id))) return null;
  const profile = entry.profile;
  if (!validate(core.schema, profile).ok || !integrityCheck(profile)) return null;
  const result = compute(profile, core.params, core.baselines, { measuredOnly: true });
  const pl = plausible(profile, result);
  if (!pl.ok) return null;
  if (pl.held && entry.reviewed !== true) return null;

  const login = /^[A-Za-z0-9-]{1,39}$/.test(entry.github_login || '') ? entry.github_login : null;
  const name = cleanLabel(entry.display_name).value || login || 'builder ' + entry.github_id;
  const company = entry.company_verified === true ? cleanLabel(entry.company).value : null;
  const selfDeclared = DEPARTMENTS.some(k => {
    const ev = (profile.departments && profile.departments[k] && profile.departments[k].evidence) || {};
    return Object.values(ev).includes('self_reported');
  });
  const departments = {};
  for (const k of DEPARTMENTS) departments[k] = r3(result.departments[k].ee.mid);

  return {
    id: String(entry.github_id),
    login,
    name,
    company,
    humans: result.humans,
    bracket: bracketOf(result.humans),
    eeh: { low: r3(result.eeh.low), mid: r3(result.eeh.mid), high: r3(result.eeh.high) },
    agent_ee: r3(result.agent_ee.mid),
    // Method 1.2.0: the board ranks EEH only. A row with no agent EE (output with no scanned agent time) stays unranked.
    ranked: result.agent_ee.mid > 0,
    output_unchecked: r3(result.output_unchecked ? result.output_unchecked.mid : 0),
    leverage: r3(result.leverage ? result.leverage.mid : 0),
    departments,
    confidence: result.confidence,
    method_version: result.method_version,
    params_version: result.params_version,
    window: { days: result.window.days, from: result.window.from, to: result.window.to },
    evidence: selfDeclared ? 'measured_plus_self_declared' : 'measured',
    reviewed: pl.held ? true : undefined,
    submitted_at: entry.submitted_at || null
  };
}

/** Pure: entries[] -> board object. Deterministic (no clock), ranked rows first, then by EEH, then id. */
export function buildBoard(entries, core) {
  const rows = [];
  for (const e of entries) {
    const row = rowFor(e, core);
    if (row) { if (row.reviewed === undefined) delete row.reviewed; rows.push(row); }
  }
  rows.sort((a, b) => (b.ranked ? 1 : 0) - (a.ranked ? 1 : 0) || b.eeh.mid - a.eeh.mid || a.id.localeCompare(b.id));
  const brackets = { solo: 0, '2-5': 0, '6-20': 0, '21+': 0 };
  for (const r of rows) brackets[r.bracket]++;
  const stamps = rows.map(r => r.submitted_at).filter(Boolean).sort();
  return {
    schema: BOARD_SCHEMA,
    generator: GENERATOR,
    credit: 'Employee Equivalent Headcount by David Arnoux · heyarnoux.com',
    method_version: core.params.method_version,
    params_version: core.params.params_version,
    ranked_on: 'measured_only',
    updated_at: stamps.length ? stamps[stamps.length - 1] : null,
    count: rows.length,
    brackets,
    entries: rows
  };
}

export function readEntries(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => /^\d{1,12}\.json$/.test(f))
    .sort()
    .map(f => { try { return readJSON(path.join(dir, f)); } catch { return null; } })
    .filter(Boolean);
}

export function writeBoard(root = ROOT, opts = {}) {
  const core = opts.core || loadCore(root);
  const entriesDir = opts.entriesDir || path.join(root, 'leaderboard/entries');
  const out = opts.out || path.join(root, 'web/data/leaderboard.json');
  const board = buildBoard(readEntries(entriesDir), core);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(board, null, 2) + '\n');
  return board;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const board = writeBoard();
  console.log('Leaderboard rebuilt: ' + board.count + ' entries.');
}
