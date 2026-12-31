// eeh merge tests for Employee Equivalent Headcount
// Scans the same synthetic home as test/cli.test.mjs with --ledger, then merges scans as if they came from
// several machines. Every item must count once: sessions by id, subagent runs by spawn id, tool calls by id, commits by SHA,
// pull requests by repo and number, session pages by hashed path. Windows must match. Counts do not depend on file order.
// The ledger holds hashed ids and counts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validate, freeStringSchemas } from '../core/validate.js';
import { check } from '../core/integrity.js';
import { compute } from '../core/ee.js';
import { mergeLedgers, readPair, WINDOW_MISMATCH, defaultHumans } from '../cli/merge.js';
import { hid, prKey, ledgerPathFor, sessionRecord, checkLedger, LEDGER_SCHEMA } from '../cli/ledger.js';
import { parseMergeArgs } from '../cli/index.js';
import { scanTmp } from '../scripts/lib/scan-tmp.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test', 'fixtures');
const CLI = path.join(ROOT, 'cli', 'index.js');
const CANARIES = JSON.parse(fs.readFileSync(path.join(FIX, 'CANARIES.json'), 'utf8'));
const readJ = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const schema = readJ(path.join(ROOT, 'schema', 'profile.schema.json'));
const params = readJ(path.join(ROOT, 'core', 'params.json'));
const baselines = readJ(path.join(ROOT, 'core', 'baselines.json'));

function sh(cmd, args, opts) {
  const r = spawnSync(cmd, args, Object.assign({ encoding: 'utf8' }, opts));
  if (r.status !== 0) throw new Error(cmd + ' ' + args.join(' ') + ' failed: ' + r.stderr);
  return r.stdout;
}

function buildHome() {
  const real = scanTmp('eeh-home-');
  const repo = path.join(real, 'CanaryRepoZeta');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'test'), { recursive: true });
  fs.writeFileSync(path.join(real, '.gitconfig'), '[user]\n\temail = canary.person@example.com\n\tname = Canary Person\n[init]\n\tdefaultBranch = main\n');
  const env = Object.assign({}, process.env, { HOME: real, GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_DATE: '2026-12-10T10:30:00Z', GIT_COMMITTER_DATE: '2026-12-10T10:30:00Z' });
  sh('git', ['init', '-q'], { cwd: repo, env });
  fs.writeFileSync(path.join(repo, 'src', 'canary_secret_module.js'), '// CANARY_PROMPT_7f3a\nconst k="sk-ant-CANARYKEY0000000000000000";\nexport const a=1;\n');
  fs.writeFileSync(path.join(repo, 'test', 'canary.test.js'), "test('CanaryClientCorp works', () => {});\ntest('second', () => {});\n");
  fs.writeFileSync(path.join(repo, 'package-lock.json'), '{\n"a": 1\n}\n');
  sh('git', ['add', '-A'], { cwd: repo, env });
  sh('git', ['commit', '-q', '-m', 'CanaryClientCorp work for canary.person@example.com'], { cwd: repo, env });
  // Three commits that only touch notes: two bug fixes by subject, one that only looks like one.
  for (const [i, msg] of [[1, 'fix(ui): canary button'], [2, 'Hotfix for the CanaryClientCorp export'], [3, 'fixtures for later']]) {
    fs.writeFileSync(path.join(repo, 'notes-' + i + '.md'), 'note ' + i + '\n');
    sh('git', ['add', '-A'], { cwd: repo, env });
    sh('git', ['commit', '-q', '-m', msg], { cwd: repo, env });
  }
  fs.writeFileSync(path.join(repo, 'src', 'synced.js'), 'x\n'.repeat(50));
  sh('git', ['add', '-A'], { cwd: repo, env });
  sh('git', ['commit', '-q', '-m', 'Brain autosync 2026-12-10'], { cwd: repo, env });

  const fill = f => fs.readFileSync(path.join(FIX, f), 'utf8').split('__REPO__').join(repo);
  const proj = path.join(real, '.claude', 'projects', '-Users-canaryuser-CanaryRepoZeta');
  fs.mkdirSync(path.join(proj, 's-1', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(proj, 's-1.jsonl'), fill('claude-session.jsonl'));
  fs.writeFileSync(path.join(proj, 's-1', 'subagents', 'agent-a1.jsonl'), fill('claude-subagent.jsonl'));
  // The subagent is the research-scout spawned by tool call tu_10 in the main session.
  fs.writeFileSync(path.join(proj, 's-1', 'subagents', 'agent-a1.meta.json'), JSON.stringify({ agentType: 'research-scout', toolUseId: 'tu_10', description: 'CANARY_PROMPT_7f3a' }));
  const tmpProj = path.join(real, '.claude', 'projects', '-private-tmp-canary');
  fs.mkdirSync(tmpProj, { recursive: true });
  fs.writeFileSync(path.join(tmpProj, 't.jsonl'), fill('claude-tmp.jsonl'));
  const cx = path.join(real, '.codex', 'sessions', '2026', '12', '10');
  fs.mkdirSync(cx, { recursive: true });
  fs.writeFileSync(path.join(cx, 'rollout-canary.jsonl'), fill('codex-rollout.jsonl'));
  fs.mkdirSync(path.join(real, '.claude', 'skills', 'linkedin-post-writer'), { recursive: true });
  fs.mkdirSync(path.join(real, '.claude', 'commands'), { recursive: true });
  fs.writeFileSync(path.join(real, '.claude', 'commands', 'invoice-chaser.md'), 'CANARY_PROMPT_7f3a');
  // File times inside the window
  const t = new Date('2026-12-10T12:00:00Z');
  for (const f of [path.join(proj, 's-1.jsonl'), path.join(proj, 's-1', 'subagents', 'agent-a1.jsonl'), path.join(tmpProj, 't.jsonl'), path.join(cx, 'rollout-canary.jsonl')]) fs.utimesSync(f, t, t);
  return { home: real, env };
}


const H = buildHome();
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'eeh-merge-'));
const scan = (name, extra = []) => spawnSync(process.execPath, [CLI, '--home', H.home, '--now', '2026-12-19', '--days', '90', '--out', path.join(OUT, name), '--threads', '2', '--quiet', '--ledger', ...extra],
  { encoding: 'utf8', env: Object.assign({}, H.env, { HOME: H.home }) });
const A = scan('laptop.json');
// The same logs on a second machine (a synced folder, a clone of the same repos): everything is a duplicate.
fs.mkdirSync(path.join(OUT, 'desk'), { recursive: true });
const B = scan('desk/desktop.json');
const merge = (files, extra = []) => spawnSync(process.execPath, [CLI, 'merge', ...files, '--out', path.join(OUT, 'merged.json'), ...extra], { encoding: 'utf8', cwd: OUT });

test('--ledger writes a ledger next to the profile, bound to it by checksum, with hashed ids only', () => {
  assert.equal(A.status, 0, A.stderr);
  const p = readJ(path.join(OUT, 'laptop.json'));
  const lp = ledgerPathFor(path.join(OUT, 'laptop.json'));
  assert.ok(lp.endsWith('laptop.ledger.json'));
  const L = readJ(lp);
  assert.equal(L.schema, LEDGER_SCHEMA);
  assert.equal(L.profile_integrity, p.integrity);
  assert.deepEqual(checkLedger(L, params), []);
  assert.ok(L.sessions.length >= 3 && L.commits.length === 4 && L.prs.length === 1);
  const raw = fs.readFileSync(lp, 'utf8');
  const low = raw.toLowerCase();
  for (const c of CANARIES) assert.equal(low.includes(c.toLowerCase()), false, 'ledger leaks ' + c);
  assert.equal(low.includes(H.home.toLowerCase()), false, 'ledger leaks the home path');
  assert.doesNotMatch(raw, /[0-9a-f]{40}/, 'no raw commit SHA');
  assert.doesNotMatch(raw, /github\.com|\/Users\/|s-1|tu_\d/, 'no URL, path, session file name or tool id');
  // the profile itself is unchanged by --ledger: counts only, no machines list
  assert.equal(p.sources.machines, undefined);
});

test('merging two scans of the same logs counts every item once', () => {
  assert.equal(B.status, 0, B.stderr);
  const r = merge([path.join(OUT, 'laptop.json'), path.join(OUT, 'desk', 'desktop.json')]);
  assert.equal(r.status, 0, r.stderr);
  const one = readJ(path.join(OUT, 'laptop.json'));
  const m = readJ(path.join(OUT, 'merged.json'));
  assert.ok(validate(schema, m).ok, validate(schema, m).errors.join('; '));
  assert.ok(check(m), 'merged profile is sealed');
  assert.deepEqual(m.departments, one.departments, 'same counts as one machine');
  for (const k of ['sessions', 'subagent_runs', 'active_hours', 'output_tokens', 'tool_calls']) assert.equal(m.agents[k], one.agents[k], k);
  assert.deepEqual(m.window, one.window);
  assert.equal(compute(m, params, baselines).display.headline, compute(one, params, baselines).display.headline);
  const [m1, m2] = m.sources.machines;
  assert.deepEqual(m.sources.machines.map(x => x.label), ['machine-1', 'machine-2']);
  assert.equal(m1.duplicates, 0);
  assert.equal(m2.sessions + m2.subagent_runs + m2.commits + m2.prs_merged, 0, 'the second machine brings nothing new');
  assert.equal(m2.duplicates, m1.sessions + m1.subagent_runs + m1.commits + m1.prs_merged);
  assert.match(r.stdout, /duplicates dropped/);
  const ml = readJ(ledgerPathFor(path.join(OUT, 'merged.json')));
  assert.equal(ml.profile_integrity, m.integrity, 'merged ledger is bound to the merged profile, so merges chain');
  const low = (fs.readFileSync(path.join(OUT, 'merged.json'), 'utf8') + r.stdout + r.stderr).toLowerCase();
  for (const c of CANARIES) assert.equal(low.includes(c.toLowerCase()), false, 'merge output leaks ' + c);
  assert.equal(low.includes(H.home.toLowerCase()), false);
  assert.deepEqual(freeStringSchemas(schema), [], 'the machines list adds no free text field');
});

test('a single ledger merged alone reproduces its scan', () => {
  const pair = readPair(path.join(OUT, 'laptop.json'), schema, params);
  const { profile } = mergeLedgers([pair], params);
  assert.deepEqual(profile.departments, pair.profile.departments);
  assert.deepEqual(profile.agents, pair.profile.agents);
});

test('merge refuses a profile with no ledger, a ledger of another scan and a hand edited profile', () => {
  const lone = path.join(OUT, 'lone.json');
  fs.copyFileSync(path.join(OUT, 'laptop.json'), lone);
  let r = merge([lone, path.join(OUT, 'laptop.json')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no ledger next to it.*--ledger/);
  fs.copyFileSync(ledgerPathFor(path.join(OUT, 'merged.json')), ledgerPathFor(lone));
  r = merge([lone, path.join(OUT, 'laptop.json')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /belongs to another scan/);
  const edited = readJ(path.join(OUT, 'laptop.json'));
  edited.departments.product_eng.active_hours += 100;
  fs.writeFileSync(lone, JSON.stringify(edited));
  r = merge([lone, path.join(OUT, 'laptop.json')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed since the scanner sealed it/);
  assert.throws(() => parseMergeArgs([path.join(OUT, 'laptop.json')]), /two or more/);
});

// ---------- dedupe rules on hand made ledgers

const DAY = { from: '2026-09-20', to: '2026-12-19', days: 90 };
function pairOf(sessions, commits, prs, o = {}) {
  const ledger = { schema: LEDGER_SCHEMA, profile_integrity: 'eeh1:0000000000000000', window: o.window || DAY, humans: 1, peak_parallel: o.peak || 1, coverage: 1,
    sources: { claude_code: { used: true, coverage: 1 } }, git: { used: o.git !== false, blame_complete: true }, skills: o.skills || {}, sessions, commits, prs };
  const profile = { schema: 'eeh.profile/1', generator: { name: 'Employee Equivalent Headcount', url: 'https://github.com/darnoux/employee-equivalent-headcount', version: '0.1.0' },
    method_version: '1.2.0', window: o.window || DAY, humans: o.humans || 1, sources: { claude_code: { used: true, coverage: 1 } }, agents: {}, departments: {}, coverage: 1 };
  return { profile, ledger };
}
const H1 = 36e5;
const sess = (raw, opts = {}) => sessionRecord({ kind: 'claude', rawId: raw, sub: !!opts.sub, deptMs: opts.ms || { product_eng: H1 }, tokens: 10, toolCalls: 2, git: opts.git !== false, tools: opts.tools || [] });
const page = (fp, tid) => [tid || null, [{ key: 'pages_published', mode: 'page', id: fp, n: 1, ev: 'inferred' }], 0];
const commit = (sha, lines, bug = 0) => [hid('commit', sha), lines, bug, 0, 0];

test('dedupe: sessions by id, subagent runs by spawn id, tool calls by id, commits by SHA, PRs by repo and number, pages by path', () => {
  const a = pairOf(
    [sess('session:s-1', { tools: [page('/site/a/index.html', 'tu_1')] }), sess('spawn:tu_9', { sub: true, ms: { marketing: H1 } }), sess('session:s-2', { tools: [page('/site/b/index.html', 'tu_2')] })],
    [commit('a'.repeat(40), 100, 1), commit('b'.repeat(40), 50)],
    [hid('pr', prKey('https://github.com/Acme/Web/pull/12'))]);
  const b = pairOf(
    [sess('session:s-1', { tools: [page('/site/a/index.html', 'tu_1')] }), sess('spawn:tu_9', { sub: true, ms: { marketing: H1 } }),
      sess('session:s-3', { tools: [page('/site/a/index.html', 'tu_7'), page('/site/c/index.html', 'tu_8'), page('/site/b/index.html', 'tu_2')] })],
    [commit('a'.repeat(40), 100, 1), commit('c'.repeat(40), 25, 1)],
    [hid('pr', prKey('https://github.com/acme/web/pull/12/files')), hid('pr', prKey('https://github.com/acme/web/pull/13'))]);
  const { profile, machines } = mergeLedgers([a, b], params);
  assert.equal(profile.agents.sessions, 3, 's-1 once, s-2, s-3');
  assert.equal(profile.agents.subagent_runs, 1, 'spawn tu_9 once');
  assert.equal(profile.agents.active_hours, 4);
  assert.equal(profile.departments.product_eng.active_hours, 3);
  assert.equal(profile.departments.marketing.active_hours, 1);
  const pe = profile.departments.product_eng.artifacts;
  assert.equal(pe.commits, 3, 'commit a once');
  assert.equal(pe.code_lines_surviving, 175);
  assert.equal(pe.bugs_fixed, 2);
  assert.equal(pe.prs_merged, 2, 'Acme/Web#12 and acme/web#12 are one PR');
  assert.equal(profile.departments.marketing.artifacts.pages_published, 3, 'pages a, b and c, each once');
  assert.deepEqual(machines.map(m => [m.sessions, m.subagent_runs, m.commits, m.prs_merged, m.duplicates]), [[2, 1, 2, 1, 0], [1, 0, 1, 1, 4]]);
  assert.ok(validate(schema, profile).ok, validate(schema, profile).errors.join('; '));
});

test('merge refuses profiles over different windows, with the plain message', () => {
  const a = pairOf([sess('session:x')], [], [], { window: { from: '2026-10-01', to: '2026-12-19', days: 79 } });
  const b = pairOf([sess('session:y')], [], []);
  assert.throws(() => mergeLedgers([a, b], params), new RegExp('^Error: ' + WINDOW_MISMATCH.replace(/\./g, '\\.') + '$'));
  assert.equal(WINDOW_MISMATCH, 'The profiles cover different windows. Scan every machine over the same dates before merging.');
  for (const w of [{ ...DAY, days: 89 }, { ...DAY, from: '2026-09-21' }, { ...DAY, to: '2026-12-18' }]) {
    assert.throws(() => mergeLedgers([pairOf([sess('session:x')], [], [], { window: w }), b], params), /different windows/, JSON.stringify(w));
  }
});

test('merge keeps the largest team (or --humans) and the most skills, never sums them', () => {
  const a = pairOf([sess('session:x')], [], [], { humans: 2, skills: { marketing: 3 }, peak: 4 });
  const b = pairOf([sess('session:y')], [], [], { humans: 1, skills: { marketing: 2, sales: 1 }, peak: 6 });
  const { profile } = mergeLedgers([a, b], params);
  assert.equal(profile.humans, 2);
  assert.equal(defaultHumans([a.profile, b.profile]), 2);
  assert.deepEqual(profile.window, DAY);
  assert.equal(profile.departments.marketing.skills_count, 3);
  assert.equal(profile.departments.sales.skills_count, 1);
  assert.equal(profile.agents.peak_parallel, 6);
  assert.equal(mergeLedgers([a, b], params, { humans: 5 }).profile.humans, 5);
});

test('a duplicate session keeps its longer copy, whatever the order', () => {
  const short = sess('session:s-1', { ms: { product_eng: H1 }, tools: [page('/site/a/index.html', 'tu_1')] });
  const long = sess('session:s-1', { ms: { product_eng: 3 * H1 }, tools: [page('/site/a/index.html', 'tu_1'), page('/site/b/index.html', 'tu_2')] });
  const a = pairOf([short], [], []), b = pairOf([long], [], []);
  for (const order of [[a, b], [b, a]]) {
    const { profile, machines } = mergeLedgers(order, params);
    assert.equal(profile.agents.sessions, 1);
    assert.equal(profile.agents.active_hours, 3, 'the longer copy counts');
    assert.equal(profile.departments.marketing.artifacts.pages_published, 2, 'its pages too');
    assert.equal(machines.reduce((s, m) => s + m.duplicates, 0), 1, 'one duplicate dropped');
  }
});

test('a tool call held by two sessions counts once', () => {
  const a = pairOf([sess('session:s-1', { tools: [page('/site/a/index.html', 'tu_1')] })], [], []);
  const b = pairOf([sess('session:s-9', { tools: [page('/site/z/index.html', 'tu_1')] })], [], []);
  const { profile } = mergeLedgers([a, b], params);
  assert.equal(profile.agents.sessions, 2);
  assert.equal(profile.departments.marketing.artifacts.pages_published, 1, 'tool call tu_1 lands once');
  assert.deepEqual(mergeLedgers([b, a], params).profile.departments, profile.departments, 'same result in the other order');
});

test('a duplicate commit keeps the smaller surviving line count, a duplicate PR counts once', () => {
  const sha = 'd'.repeat(40);
  const a = pairOf([], [commit(sha, 120, 1)], [hid('pr', prKey('https://github.com/acme/web/pull/7'))]);
  const b = pairOf([], [commit(sha, 80, 1)], [hid('pr', prKey('https://github.com/ACME/web/pull/7'))]);
  for (const order of [[a, b], [b, a]]) {
    const pe = mergeLedgers(order, params).profile.departments.product_eng.artifacts;
    assert.equal(pe.commits, 1);
    assert.equal(pe.code_lines_surviving, 80, 'the smaller count, so a stale clone never adds lines');
    assert.equal(pe.bugs_fixed, 1);
    assert.equal(pe.prs_merged, 1);
  }
});

test('merge counts do not depend on the order of the files', () => {
  const a = pairOf([sess('session:s-1', { tools: [page('/site/a/index.html', 'tu_1')] }), sess('spawn:tu_9', { sub: true, ms: { marketing: H1 } })],
    [commit('a'.repeat(40), 100, 1), commit('b'.repeat(40), 50)], [hid('pr', prKey('https://github.com/acme/web/pull/12'))]);
  const b = pairOf([sess('session:s-1', { ms: { product_eng: 2 * H1 }, tools: [page('/site/a/index.html', 'tu_1')] }), sess('session:s-3', { tools: [page('/site/c/index.html', 'tu_8')] })],
    [commit('a'.repeat(40), 90, 1), commit('c'.repeat(40), 25)], [hid('pr', prKey('https://github.com/acme/web/pull/12')), hid('pr', prKey('https://github.com/acme/web/pull/13'))]);
  const c = pairOf([sess('spawn:tu_9', { sub: true, ms: { marketing: H1 } })], [commit('c'.repeat(40), 30)], []);
  const ref0 = mergeLedgers([a, b, c], params).profile;
  for (const order of [[b, a, c], [c, b, a], [a, c, b]]) {
    const p = mergeLedgers(order, params).profile;
    assert.deepEqual(p.departments, ref0.departments);
    assert.deepEqual(p.agents, ref0.agents);
    assert.deepEqual(p.window, ref0.window);
  }
  assert.equal(ref0.agents.sessions, 2);
  assert.equal(ref0.agents.subagent_runs, 1);
  assert.equal(ref0.departments.product_eng.artifacts.code_lines_surviving, 90 + 50 + 25);
});

test('the CLI refuses a window mismatch and asks about the team size when --humans is missing', () => {
  // a second scan of the same logs, run a day later, so its window ends on another date
  const short = scan('short.json', ['--now', '2026-12-20']);
  assert.equal(short.status, 0, short.stderr);
  assert.notDeepEqual(readJ(path.join(OUT, 'short.json')).window, readJ(path.join(OUT, 'laptop.json')).window);
  let r = merge([path.join(OUT, 'laptop.json'), path.join(OUT, 'short.json')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /The profiles cover different windows\. Scan every machine over the same dates before merging\./);
  r = merge([path.join(OUT, 'laptop.json'), path.join(OUT, 'desk', 'desktop.json')]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /No --humans given, so the merge uses 1, the largest team size in the profiles\..*--humans <n>/);
  r = merge([path.join(OUT, 'laptop.json'), path.join(OUT, 'desk', 'desktop.json')], ['--humans', '3']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stderr, /No --humans given/);
  assert.equal(readJ(path.join(OUT, 'merged.json')).humans, 3);
});

test('ledger checks reject paths and free text', () => {
  const p = pairOf([sess('session:z')], [], []);
  assert.deepEqual(checkLedger(p.ledger, params), []);
  const bad = JSON.parse(JSON.stringify(p.ledger));
  bad.sessions[0].id = '/Users/someone/project';
  assert.ok(checkLedger(bad, params).length);
  const bad2 = JSON.parse(JSON.stringify(p.ledger));
  bad2.prs = ['https://github.com/a/b/pull/1'];
  assert.ok(checkLedger(bad2, params).length);
  const bad3 = JSON.parse(JSON.stringify(p.ledger));
  bad3.sessions[0].tools = [[null, [['not_a_key', 'sum', null, 1, 'measured', null]], 0]];
  assert.ok(checkLedger(bad3, params).length);
  const mutate = f => { const x = JSON.parse(JSON.stringify(p.ledger)); f(x); return checkLedger(x, params); };
  assert.deepEqual(checkLedger(null, params), ['not an eeh.ledger/1 file']);
  assert.ok(mutate(x => { x.schema = 'eeh.ledger/0'; }).length, 'wrong schema');
  assert.ok(mutate(x => { x.profile_integrity = 'sha:abc'; }).length, 'bad checksum field');
  assert.ok(mutate(x => { delete x.commits; }).length, 'missing commits');
  assert.ok(mutate(x => { x.sessions[0].ms = { not_a_dept: 5 }; }).length, 'unknown department');
  assert.ok(mutate(x => { x.sessions[0].ms = { product_eng: -1 }; }).length, 'negative time');
  assert.ok(mutate(x => { x.commits = [['zz', 1, 0, 0, 0]]; }).length, 'commit id not hashed');
  assert.ok(mutate(x => { x.commits = [[hid('commit', 'a'), -5, 0, 0, 0]]; }).length, 'negative lines');
  assert.ok(mutate(x => { x.sessions[0].tools = [['tu_1', [], 0]]; }).length, 'raw tool id');
  assert.ok(mutate(x => { x.sessions[0].tools = [[null, [['pages_published', 'page', '/site/a.html', 1, 'inferred', null]], 0]]; }).length, 'raw page path');
  assert.ok(mutate(x => { x.sessions[0].tools = [[null, [['pages_published', 'bogus', null, 1, 'inferred', null]], 0]]; }).length, 'unknown mode');
  assert.ok(mutate(x => { x.sessions[0].tools = [[null, [['pages_published', 'sum', null, 1, 'guessed', null]], 0]]; }).length, 'unknown evidence');
});

test('--now pins the window: two machines whose logs start on different days still merge, events after --now are dropped', () => {
  const line = (sid, ts, type, extra = {}) => JSON.stringify(Object.assign({ sessionId: sid, cwd: '/w/proj', type, timestamp: ts, uuid: sid + ts,
    message: type === 'assistant' ? { id: 'm-' + sid + ts, role: 'assistant', content: [{ type: 'text', text: 'ok' }], usage: { output_tokens: 10 } } : { role: 'user', content: 'go' } }, extra));
  const mkHome = (sid, day, late) => {
    const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eeh-pin-')));
    const proj = path.join(home, '.claude', 'projects', '-w-proj');
    fs.mkdirSync(proj, { recursive: true });
    const rows = [line(sid, day + 'T10:00:00.000Z', 'user'), line(sid, day + 'T10:05:00.000Z', 'assistant')];
    if (late) rows.push(line(sid, '2026-12-21T10:00:00.000Z', 'user'), line(sid, '2026-12-21T12:00:00.000Z', 'assistant'));
    const f = path.join(proj, sid + '.jsonl');
    fs.writeFileSync(f, rows.join('\n') + '\n');
    const t = new Date(day + 'T12:00:00Z'); fs.utimesSync(f, t, t);
    return home;
  };
  const homes = [mkHome('pin-a', '2026-11-25', true), mkHome('pin-b', '2026-12-15', false)];
  const outs = homes.map((home, i) => {
    const out = path.join(OUT, 'pin-' + i + '.json');
    const r = spawnSync(process.execPath, [CLI, '--home', home, '--now', '2026-12-19', '--days', '30', '--no-git', '--no-codex', '--out', out, '--threads', '1', '--quiet', '--ledger'],
      { encoding: 'utf8', env: Object.assign({}, process.env, { HOME: home }) });
    assert.equal(r.status, 0, r.stderr);
    return out;
  });
  const [wa, wb] = outs.map(o => readJ(o).window);
  assert.deepEqual(wa, wb, 'same --days and --now give the same window');
  assert.equal(wa.days, 30);
  assert.equal(wa.to.slice(0, 10), '2026-12-19');
  assert.equal(wa.from.slice(0, 10), '2026-11-19');
  // the events on 21 Dec are after --now: machine A counts only its 25 Nov work
  assert.equal(readJ(outs[0]).agents.output_tokens, 10, 'activity after --now is dropped');
  const r = merge(outs);
  assert.equal(r.status, 0, r.stderr);
  const m = readJ(path.join(OUT, 'merged.json'));
  assert.deepEqual(m.window, wa);
  assert.equal(m.agents.sessions, 2);
});

test('a tool call id that sits in two sessions counts once, in a merge and in one scan', () => {
  const session = (rawId, ids) => sessionRecord({ kind: 'claude', rawId, sub: false, deptMs: { product_eng: 6e4 }, tokens: 10, toolCalls: ids.length, tools: ids.map(id => [id, [], 0]) });
  const window = { from: '2026-10-01', to: '2026-12-30', days: 90 };
  const machine = sessions => ({ profile: { window, humans: 1, sources: {}, generator: {} }, ledger: { sessions, commits: [], prs: [], skills: {}, git: { used: false } } });
  // tu_1 was copied into a second session, on another machine and on the same one
  const a = session('s-a', ['tu_1', 'tu_2']), b = session('s-b', ['tu_1', 'tu_3']);
  assert.equal(mergeLedgers([machine([a]), machine([b])], params).profile.agents.tool_calls, 3);
  assert.equal(mergeLedgers([machine([b]), machine([a])], params).profile.agents.tool_calls, 3, 'any order');
  assert.equal(mergeLedgers([machine([a, b])], params).profile.agents.tool_calls, 3);
  // an older ledger lists only the calls with output. The others still count.
  assert.equal(mergeLedgers([machine([{ ...a, tool_calls: 9 }]), machine([b])], params).profile.agents.tool_calls, 10);
  // the scanner itself: the same call in two session files
  const home = scanTmp('eeh-twice-'), dir = path.join(home, '.claude', 'projects', '-Users-x-repo'), cx = path.join(home, '.codex', 'sessions', '2026', '12', '10');
  fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(cx, { recursive: true });
  const row = (id, min) => JSON.stringify({ type: 'assistant', timestamp: `2026-12-10T10:0${min}:00.000Z`, message: { id: 'm_' + id, content: [{ type: 'tool_use', id, name: 'Read', input: {} }] } });
  const t = new Date('2026-12-10T12:00:00Z');
  const put = (f, rows) => { fs.writeFileSync(f, rows.join('\n') + '\n'); fs.utimesSync(f, t, t); };
  put(path.join(dir, 'one.jsonl'), [row('tu_1', 1), row('tu_2', 2)]);
  put(path.join(dir, 'two.jsonl'), [row('tu_1', 1), row('tu_3', 3)]);
  const call = (id, min) => JSON.stringify({ timestamp: `2026-12-10T10:0${min}:00.000Z`, type: 'response_item', payload: { type: 'function_call', name: 'shell', call_id: id, arguments: '{}' } });
  put(path.join(cx, 'rollout-one.jsonl'), [call('call_1', 1), call('call_2', 2)]);
  put(path.join(cx, 'rollout-two.jsonl'), [call('call_1', 1), call('call_3', 3)]);
  const run = out => spawnSync(process.execPath, [CLI, '--home', home, '--now', '2026-12-19', '--days', '90', '--no-git', '--quiet', '--ledger', '--out', path.join(OUT, out)], { encoding: 'utf8', env: { ...process.env, HOME: home } });
  for (const out of ['twice-1.json', 'twice-2.json']) { const r = run(out); assert.equal(r.status, 0, r.stderr); }
  const one = readJ(path.join(OUT, 'twice-1.json'));
  assert.equal(one.agents.sessions, 4);
  assert.equal(one.agents.tool_calls, 6, 'three Claude Code ids and three Codex ids');
  const r = merge([path.join(OUT, 'twice-1.json'), path.join(OUT, 'twice-2.json')]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readJ(path.join(OUT, 'merged.json')).agents.tool_calls, 6);
});

test('a scan without --humans says that the team size is 1', () => {
  assert.match(A.stdout, /Team size is 1, because --humans was not given/);
  const r = scan('team.json', ['--humans', '5']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /was not given/);
  assert.equal(readJ(path.join(OUT, 'team.json')).humans, 5);
});
