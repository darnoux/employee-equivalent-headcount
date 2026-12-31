// Privacy allowlist test for Employee Equivalent Headcount
// docs/PRIVACY.md carries a fenced `allowlist` block of every path the scanner may list, check or read.
// This test runs the scanner in process on a fake home folder, records every path it touches through node:fs,
// and fails if one falls outside that block. It also checks the Codex file pattern and the skill folders in the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, parseArgs } from '../cli/index.js';
import { scanTmp } from '../scripts/lib/scan-tmp.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test', 'fixtures');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const PRIVACY = read('docs/PRIVACY.md');

/** Parse the allowlist block into [{ kind, pattern }]. */
function allowlist() {
  const m = PRIVACY.match(/```allowlist\n([\s\S]*?)```/);
  assert.ok(m, 'docs/PRIVACY.md has an allowlist block');
  return m[1].trim().split('\n').map(l => { const [kind, pattern] = l.trim().split(/\s+/); return { kind, pattern }; });
}

const esc = s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
function toRegex(pattern, home) {
  let s = pattern.replace(/^~/, '\u0001').replace(/^\{eeh\}/, '\u0002').replace(/^\{folder\}/, '\u0003');
  s = esc(s).replace(/\*\*/g, '\u0004').replace(/\*/g, '[^/]*').replace(/\u0004/g, '.*');
  s = s.replace('\u0001', esc(home)).replace('\u0002', esc(ROOT)).replace('\u0003', '.+');
  return new RegExp('^' + s + '$');
}

function buildHome() {
  const real = scanTmp('eeh-priv-');
  const repo = path.join(real, 'work', 'RepoOne');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  spawnSync('git', ['init', '-q'], { cwd: repo });
  const fill = f => fs.readFileSync(path.join(FIX, f), 'utf8').split('__REPO__').join(repo);
  const proj = path.join(real, '.claude', 'projects', '-work-RepoOne');
  fs.mkdirSync(path.join(proj, 's-1', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(proj, 's-1.jsonl'), fill('claude-session.jsonl'));
  fs.writeFileSync(path.join(proj, 's-1', 'subagents', 'agent-a1.jsonl'), fill('claude-subagent.jsonl'));
  const cx = path.join(real, '.codex', 'sessions', '2026', '12', '10');
  fs.mkdirSync(cx, { recursive: true });
  fs.writeFileSync(path.join(cx, 'rollout-a.jsonl'), fill('codex-rollout.jsonl'));
  // A Codex log that does not start with rollout-. The scanner reads every .jsonl, and PRIVACY.md says so.
  fs.writeFileSync(path.join(cx, 'other-name.jsonl'), fill('codex-rollout.jsonl'));
  fs.mkdirSync(path.join(real, '.claude', 'skills', 'post-writer'), { recursive: true });
  fs.mkdirSync(path.join(real, '.codex', 'prompts'), { recursive: true });
  fs.writeFileSync(path.join(real, '.codex', 'prompts', 'invoice-chaser.md'), 'x');
  fs.mkdirSync(path.join(repo, '.claude', 'commands'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.claude', 'commands', 'deploy.md'), 'x');
  // Decoys the scanner must never touch.
  const decoys = [
    path.join(real, '.claude', 'settings.json'),
    path.join(real, '.claude', 'CLAUDE.md'),
    path.join(real, '.codex', 'config.toml'),
    path.join(real, '.codex', 'auth.json'),
    path.join(real, 'Documents', 'secret.txt'),
    path.join(repo, 'src', 'app.js'),
    path.join(repo, '.env')
  ];
  for (const d of decoys) { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, 'DECOY'); }
  const t = new Date('2026-12-10T12:00:00Z');
  for (const f of [path.join(proj, 's-1.jsonl'), path.join(proj, 's-1', 'subagents', 'agent-a1.jsonl'), path.join(cx, 'rollout-a.jsonl'), path.join(cx, 'other-name.jsonl')]) fs.utimesSync(f, t, t);
  return { home: real, decoys, otherCodex: path.join(cx, 'other-name.jsonl') };
}

/** Run fn with every node:fs path call recorded as [op, absolute path]. */
async function traced(fn) {
  const seen = [];
  const ops = { readdirSync: 'list', readFileSync: 'read', createReadStream: 'read', openSync: 'read', statSync: 'stat', lstatSync: 'stat', existsSync: 'check', accessSync: 'check', realpathSync: 'stat' };
  const orig = {};
  for (const [k, op] of Object.entries(ops)) {
    orig[k] = fs[k];
    fs[k] = function (p, ...rest) { if (typeof p === 'string') seen.push([k === 'openSync' && /[wa]/.test(String(rest[0] ?? 'r')) ? 'write' : op, path.resolve(p)]); return orig[k].call(this, p, ...rest); };
  }
  try { await fn(); } finally { for (const k of Object.keys(ops)) fs[k] = orig[k]; }
  return seen;
}

const H = buildHome();
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'eeh-priv-out-'));
const o = parseArgs(['--home', H.home, '--now', '2026-12-19', '--days', '90', '--threads', '1', '--quiet', '--out', path.join(OUT, 'p.json')]);
let RES;
const SEEN = await traced(async () => { RES = await run(o, { out: () => {}, err: () => {} }); });

test('the scanner only touches paths listed in the PRIVACY.md allowlist', () => {
  assert.ok(RES && RES.ok, 'scan ran');
  const rules = allowlist().map(r => ({ ...r, re: toRegex(r.pattern, H.home) }));
  const bad = [];
  for (const [op, p] of SEEN) {
    // Node 18 opens a file through fs.openSync when it writes one. The only file the scanner may write is its own output.
    if (op === 'write') { if (p !== path.join(OUT, 'p.json')) bad.push(op + ' ' + p); continue; }
    const ok = rules.some(r => r.re.test(p) && (op === 'stat' || op === 'check' || r.kind === op));
    if (!ok) bad.push(op + ' ' + p.replace(H.home, '~'));
  }
  assert.deepEqual([...new Set(bad)], [], 'paths outside the allowlist');
  assert.ok(SEEN.some(([op, p]) => op === 'read' && p === H.otherCodex), 'every .jsonl under ~/.codex/sessions is read, not only rollout-*');
  for (const d of H.decoys) assert.ok(!SEEN.some(([, p]) => p === d), 'decoy touched: ' + d);
  for (const k of ['list', 'read', 'check']) assert.ok(SEEN.some(([op]) => op === k), 'trace saw a ' + k);
});

test('the allowlist matches the patterns in the code', () => {
  const rules = allowlist();
  for (const r of rules) assert.ok(['list', 'read', 'check'].includes(r.kind), 'kind ' + r.kind);
  const has = (kind, pattern) => rules.some(r => r.kind === kind && r.pattern === pattern);
  // Codex: every .jsonl and .jsonl.zst under the sessions root.
  assert.ok(read('cli/scan-codex.js').includes("if (!/\\.jsonl(\\.zst)?$/.test(e.name)) continue;"), 'Codex file pattern unchanged');
  assert.ok(has('read', '~/.codex/sessions/**/*.jsonl') && has('read', '~/.codex/sessions/**/*.jsonl.zst'));
  assert.doesNotMatch(PRIVACY, /rollout-\*/, 'PRIVACY.md no longer narrows Codex to rollout files');
  // Claude Code: every .jsonl under the projects root.
  assert.ok(read('cli/scan-claude.js').includes("if (!e.name.endsWith('.jsonl')) continue;"));
  assert.ok(has('read', '~/.claude/projects/**/*.jsonl'));
  // Default roots in the CLI.
  const idx = read('cli/index.js');
  assert.ok(idx.includes("path.join(home, '.claude', 'projects')") && idx.includes("path.join(home, '.codex', 'sessions')"));
  // Skill folders: the SUBS list in scan-skills.js and the allowlist hold the same set.
  const subs = [...read('cli/scan-skills.js').match(/const SUBS = \[(.*)\];/)[1].matchAll(/\['([^']+)', '([^']+)'\]/g)].map(m => '{folder}/' + m[1] + '/' + m[2]);
  const listed = rules.filter(r => r.kind === 'list' && r.pattern.startsWith('{folder}/')).map(r => r.pattern);
  assert.deepEqual(subs.sort(), listed.sort());
  // Only .git is checked in agent folders.
  assert.deepEqual(rules.filter(r => r.kind === 'check').map(r => r.pattern), ['{folder}/.git']);
  // The prose says working folders are read for exclusion and then dropped.
  assert.match(PRIVACY, /Working folders and written file folders are kept in memory/);
  assert.match(PRIVACY, /Codex logs are read one file at a time, whole/);
});
