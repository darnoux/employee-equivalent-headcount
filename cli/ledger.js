// Merge ledger for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// A ledger (eeh.ledger/1) is an optional local file written by `eeh --ledger`. It lists the items behind one scan
// (sessions, subagent runs, commits, pull requests, pages) under hashed ids, so `eeh merge` can combine scans from
// several machines and count every item once. Ids are SHA-256 hashes cut to 16 hex characters (64 bits).
// The ledger stores counts and stable 64 bit identifier hashes. It stores no raw paths, names, prompts, repository names, URLs or commit text.
// The hashes support deduplication. They are pseudonymous: someone holding a candidate ID can test it,
// so the ledger stays on your machines. It is never part of a profile, a share link, a PNG or a leaderboard entry. See docs/PRIVACY.md.
export const LEDGER_PRIVACY = 'The ledger stores counts and stable 64 bit identifier hashes. It stores no raw paths, names, prompts, repository names, URLs or commit text. The hashes support deduplication. They are pseudonymous: someone holding a candidate ID can test it, so the ledger stays on your machines.';
import crypto from 'node:crypto';
import { DEPARTMENTS, EVIDENCE } from '../core/ee.js';

export const LEDGER_SCHEMA = 'eeh.ledger/1';
const HEX16 = /^[0-9a-f]{16}$/;
const MODES = ['sum', 'distinct', 'max', 'page'];

/** Hashed id for one item. kind keeps ids of different item kinds apart. */
export function hid(kind, raw) {
  return crypto.createHash('sha256').update('eeh:' + kind + ':' + String(raw)).digest('hex').slice(0, 16);
}

/** A pull request link reduced to owner/repo#number, lower case, so the same PR seen on two machines hashes the same. */
export function prKey(url) {
  const m = String(url).match(/github\.com\/([^/\s]+)\/([^/\s#?]+)\/pull\/(\d+)/i);
  return m ? (m[1] + '/' + m[2] + '#' + m[3]).toLowerCase() : String(url).trim().toLowerCase();
}

/** Where the ledger of a profile file lives: eeh-profile.json -> eeh-profile.ledger.json. */
export function ledgerPathFor(profilePath) {
  return /\.json$/i.test(profilePath) ? profilePath.replace(/\.json$/i, '.ledger.json') : profilePath + '.ledger.json';
}

const dirOf = fp => { const i = String(fp).lastIndexOf('/'); return i > 0 ? fp.slice(0, i) : fp; };

/** One artifact event as a ledger tuple [key, mode, id, n, ev, dir]. Page events keep a hashed folder so the page tally still groups them. */
export function eventToLedger(e) {
  const id = e.id ? hid('item', e.id) : null;
  const dir = e.mode === 'page' && e.id ? hid('dir', dirOf(e.id)) : null;
  return [e.key, e.mode || 'sum', id, Number(e.n) || 0, e.ev || 'inferred', dir];
}

/** A ledger tuple back into an event for tally(). Page ids become dir/id so the folder grouping survives. */
export function ledgerToEvent([key, mode, id, n, ev, dir]) {
  return { key, mode, id: id ? (dir ? dir + '/' + id : id) : null, n, ev };
}

/** One session or subagent run. tools = [[toolUseId, events, codeLines]] as the scanners keep them. */
export function sessionRecord({ kind, rawId, sub, deptMs, tokens, toolCalls, tools, git }) {
  const ms = {};
  for (const [d, v] of Object.entries(deptMs || {})) if (v > 0) ms[d] = v;
  return {
    id: hid(kind, rawId),
    sub: sub ? 1 : 0,
    ms,
    tokens: Number(tokens) || 0,
    tool_calls: Number(toolCalls) || 0,
    git: git ? 1 : 0,
    tools: (tools || []).map(([tid, arts, lines]) => [tid ? hid('tool', tid) : null, (arts || []).map(eventToLedger), Number(lines) || 0])
  };
}

const finite = x => typeof x === 'number' && isFinite(x) && x >= 0;

/** Structural check. Returns a list of problems, empty when the ledger can be merged. */
export function checkLedger(L, params) {
  const bad = [];
  if (!L || L.schema !== LEDGER_SCHEMA) return ['not an ' + LEDGER_SCHEMA + ' file'];
  if (!/^eeh1:[0-9a-f]{16}$/.test(String(L.profile_integrity || ''))) bad.push('profile_integrity missing');
  if (!Array.isArray(L.sessions) || !Array.isArray(L.commits) || !Array.isArray(L.prs)) bad.push('sessions, commits or prs missing');
  for (const s of L.sessions || []) {
    if (!HEX16.test(s.id)) { bad.push('session id'); break; }
    if (Object.keys(s.ms || {}).some(d => !DEPARTMENTS.includes(d) || !finite(s.ms[d]))) { bad.push('session time'); break; }
    for (const [tid, evs, lines] of s.tools || []) {
      if (tid !== null && !HEX16.test(tid)) bad.push('tool id');
      if (!finite(lines)) bad.push('tool lines');
      for (const [key, mode, id, n, ev, dir] of evs || []) {
        if (!params.artifacts[key] || !MODES.includes(mode) || !EVIDENCE.includes(ev) || !finite(n)) bad.push('event');
        if ((id !== null && !HEX16.test(id)) || (dir !== null && !HEX16.test(dir))) bad.push('event id');
      }
    }
  }
  for (const c of L.commits || []) if (!Array.isArray(c) || !HEX16.test(c[0]) || !c.slice(1).every(finite)) { bad.push('commit'); break; }
  for (const p of L.prs || []) if (!HEX16.test(p)) { bad.push('pr id'); break; }
  return [...new Set(bad)];
}
