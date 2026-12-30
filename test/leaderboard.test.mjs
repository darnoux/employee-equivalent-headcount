// Leaderboard tests for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute } from '../core/ee.js';
import { seal } from '../core/integrity.js';
import { check, cleanLabel, bracketOf, LIMITS } from '../core/plausibility.js';
import { handleSubmit, handleComment, parseIssueBody, context } from '../scripts/ingest-entry.mjs';
import { buildBoard, loadCore } from '../scripts/build-leaderboard.mjs';
import { rank, percentile, issueUrl, payloadText, MAX_URL, LB_COPY } from '../web/leaderboard.js';
import { existsSync as __exists } from 'node:fs';
// David's own scan (schema/examples/david-real.json) powers the live demo but is not published here.
// Without it, tests that only need a busy profile use solo-builder and tests pinned to his numbers skip.
const HAS_REAL = __exists(new URL('../schema/examples/david-real.json', import.meta.url));
const REAL = HAS_REAL ? 'david-real' : 'solo-builder';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test/fixtures/leaderboard');
const read = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const core = loadCore(ROOT);
const clone = o => JSON.parse(JSON.stringify(o));
const david = read('schema/examples/' + REAL + '.json');
const solo = read('schema/examples/solo-builder.json');
const NOW = '2026-12-19T12:00:00Z';
const OLD = { id: '1001', login: 'old-builder', created_at: '2015-01-01T00:00:00Z' };

function body(profile, name = '_No response_', company = '_No response_') {
  const tpl = fs.readFileSync(path.join(FIX, 'issue-template.md'), 'utf8');
  const text = typeof profile === 'string' ? profile : JSON.stringify(profile, null, 2);
  return tpl.replace('__PROFILE__', () => text).replace('__NAME__', () => name).replace('__COMPANY__', () => company);
}

function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eeh-lb-'));
  return context(ROOT, { core, entriesDir: path.join(dir, 'entries'), boardFile: path.join(dir, 'board.json') });
}
const board = ctx => JSON.parse(fs.readFileSync(ctx.boardFile, 'utf8'));
const submit = (ctx, b, sender = OLD, now = NOW) => handleSubmit({ body: b, sender, issue: 7, now }, ctx);

test('valid submission is accepted, stored by user id and put on the board', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const ctx = sandbox();
  const res = submit(ctx, body(david, 'David Arnoux', 'heyarnoux'));
  assert.equal(res.outcome, 'accepted', res.comment);
  assert.equal(res.close, true);
  assert.ok(fs.existsSync(path.join(ctx.entriesDir, '1001.json')));
  const b = board(ctx);
  assert.equal(b.count, 1);
  assert.equal(b.entries[0].name, 'David Arnoux');
  assert.equal(b.entries[0].company, null, 'company hidden until verified by hand');
  assert.equal(b.entries[0].method_version, JSON.parse(fs.readFileSync(new URL('../core/params.json', import.meta.url), 'utf8')).method_version);
  assert.equal(b.entries[0].window.days, 80);
  assert.equal(b.entries[0].evidence, 'measured');
  assert.match(res.comment, /heyarnoux\.com/);
  assert.match(b.credit, /David Arnoux · heyarnoux\.com/);
});

test('Action EEH equals browser EEH (measured only, recomputed from counts)', () => {
  const ctx = sandbox();
  for (const [i, p] of [david, solo].entries()) submit(ctx, body(p), { ...OLD, id: String(2000 + i), login: 'u' + i });
  const b = board(ctx);
  for (const [i, p] of [david, solo].entries()) {
    const browser = compute(p, core.params, core.baselines, { measuredOnly: true });
    const row = b.entries.find(r => r.id === String(2000 + i));
    assert.ok(Math.abs(row.eeh.mid - browser.eeh.mid) < 0.001);
    assert.ok(Math.abs(row.leverage - browser.leverage.mid) < 0.001);
    assert.ok(Math.abs(row.eeh.low - browser.eeh.low) < 0.001);
    assert.ok(Math.abs(row.eeh.high - browser.eeh.high) < 0.001);
  }
  // solo-builder has a self reported input: shown as such, excluded from its score
  const soloRow = b.entries.find(r => r.id === '2001');
  assert.equal(soloRow.evidence, 'measured_plus_self_declared');
  const full = compute(solo, core.params, core.baselines);
  assert.ok(soloRow.eeh.mid < full.eeh.mid, 'self reported posts do not lift the ranked number');
});

test('numbers typed into the profile are ignored, the checksum catches edits', () => {
  const ctx = sandbox();
  const edited = clone(david);
  edited.departments.product_eng.artifacts.code_lines_surviving *= 10;
  const res = submit(ctx, body(edited));
  assert.equal(res.outcome, 'rejected');
  assert.match(res.comment, /checksum/);
  assert.equal(fs.existsSync(path.join(ctx.entriesDir, '1001.json')), false);
});

test('malformed bodies are rejected without writing anything', () => {
  const ctx = sandbox();
  const malformed = fs.readFileSync(path.join(FIX, 'issue-malformed.md'), 'utf8');
  assert.equal(submit(ctx, malformed).outcome, 'rejected');
  assert.equal(submit(ctx, fs.readFileSync(path.join(FIX, 'issue-no-consent.md'), 'utf8')).outcome, 'rejected');
  assert.equal(submit(ctx, 'hello').outcome, 'rejected');
  assert.equal(submit(ctx, body('[1,2,3]')).outcome, 'rejected');
  assert.equal(submit(ctx, body('x'.repeat(30000))).outcome, 'rejected');
  const extra = clone(david); extra.note = '<script>alert(1)</script>';
  const r = submit(ctx, body(seal(extra)));
  assert.equal(r.outcome, 'rejected');
  assert.doesNotMatch(r.comment, /<script>/);
  assert.equal(fs.existsSync(ctx.entriesDir) ? fs.readdirSync(ctx.entriesDir).length : 0, 0);
});

test('accounts younger than 30 days are refused', () => {
  const ctx = sandbox();
  const young = { id: '3003', login: 'newbie', created_at: '2026-12-10T00:00:00Z' };
  assert.equal(submit(ctx, body(david), young).outcome, 'rejected');
  assert.equal(submit(ctx, body(david), { id: '3004', login: 'x' }).outcome, 'rejected', 'missing created_at');
  assert.equal(submit(ctx, body(david), { id: '12; rm -rf /', login: 'x', created_at: OLD.created_at }).outcome, 'rejected');
});

test('plausibility caps: hours, peak parallel, window and leverage hold', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const ctx = sandbox();
  const over = clone(david); over.agents.active_hours = 80 * 24 * 10 + 1;
  let r = submit(ctx, body(seal(over)));
  assert.equal(r.outcome, 'rejected'); assert.match(r.comment, /days x 24 x peak parallel/);

  const deptOver = clone(david); deptOver.agents.peak_parallel = 1; deptOver.departments.product_eng.active_hours = 80 * 24 + 5;
  assert.equal(submit(ctx, body(seal(deptOver))).outcome, 'rejected');

  const peak = clone(david); peak.agents.peak_parallel = LIMITS.peak_parallel_max + 1;
  assert.equal(submit(ctx, body(seal(peak))).outcome, 'rejected');

  const short = clone(david); short.window = { from: '2026-12-01', to: '2026-12-21', days: 20 };
  r = submit(ctx, body(seal(short)));
  assert.equal(r.outcome, 'rejected'); assert.match(r.comment, /at least 30/);

  const lying = clone(david); lying.window.days = 365;
  assert.equal(submit(ctx, body(seal(lying))).outcome, 'rejected', 'dates and days disagree');

  const big = clone(david);
  big.departments.product_eng.artifacts.code_lines_surviving = 5_000_000;
  big.departments.product_eng.active_hours = 15000;
  big.agents.active_hours = 15000;
  big.agents.peak_parallel = 20;
  const res = compute(big, core.params, core.baselines, { measuredOnly: true });
  assert.ok(res.leverage.mid > 100, 'fixture must exceed 100x, got ' + res.leverage.mid);
  r = submit(ctx, body(seal(big)));
  assert.equal(r.outcome, 'held');
  assert.deepEqual(r.labels, ['held for review']);
  assert.equal(r.close, false);
  assert.equal(board(ctx).count, 0, 'held entries stay off the board');
  const stored = JSON.parse(fs.readFileSync(path.join(ctx.entriesDir, '1001.json'), 'utf8'));
  stored.reviewed = true;
  assert.equal(buildBoard([stored], core).count, 1, 'a reviewed entry shows');
});

test('check() direct: good profile passes, result must be measured only', () => {
  const r = compute(david, core.params, core.baselines, { measuredOnly: true });
  assert.deepEqual(check(david, r).ok, true);
  const def = compute(david, core.params, core.baselines);
  assert.equal(check(david, def).ok, false);
  assert.equal(bracketOf(1), 'solo'); assert.equal(bracketOf(5), '2-5'); assert.equal(bracketOf(6), '6-20'); assert.equal(bracketOf(21), '21+');
});

test('duplicate user: one entry per GitHub id, newest wins, verified company survives only if unchanged', () => {
  const ctx = sandbox();
  submit(ctx, body(david, 'First', 'Acme'));
  const f = path.join(ctx.entriesDir, '1001.json');
  const e = JSON.parse(fs.readFileSync(f, 'utf8')); e.company_verified = true; fs.writeFileSync(f, JSON.stringify(e));
  const r = submit(ctx, body(solo, 'Second', 'Acme'));
  assert.equal(r.outcome, 'accepted'); assert.match(r.comment, /updated/);
  let b = board(ctx);
  assert.equal(b.count, 1);
  assert.equal(b.entries[0].name, 'Second');
  assert.equal(b.entries[0].company, 'Acme');
  submit(ctx, body(solo, 'Second', 'Other Co'));
  b = board(ctx);
  assert.equal(b.entries[0].company, null, 'a changed company needs a new check');
});

test('injection strings never survive as names and never reach a comment raw', () => {
  const ctx = sandbox();
  const strings = JSON.parse(fs.readFileSync(path.join(FIX, 'injection-strings.json'), 'utf8'));
  const mustDrop = s => /[<>$`;|/:"\\\[\]{}@\u0000]/.test(s) || /https?|www\.|\.com/.test(s) || s.length > 40;
  for (const s of strings) {
    const c = cleanLabel(s);
    if (c.value !== null) assert.match(c.value, /^[\p{L}\p{N} .'&_-]+$/u, s);
    if (mustDrop(s)) assert.equal(c.value, null, 'should drop: ' + s);
    const r = submit(ctx, body(david, s, s), { ...OLD, id: '4004' });
    assert.equal(r.outcome, 'accepted');
    for (const bad of ['<script', '<img', '$(', '`curl', '${{', 'javascript:', 'https://evil']) assert.ok(!r.comment.includes(bad), bad + ' leaked into comment');
  }
  const b = board(ctx);
  for (const row of b.entries) for (const bad of ['<', '>', '$', '`', ';', '|']) assert.ok(!row.name.includes(bad));
  // body parser takes only the fenced JSON
  const parsed = parseIssueBody(body(david, '<script>x</script>'));
  assert.equal(JSON.parse(parsed.profileText).integrity, david.integrity);
});

test('/remove deletes only the commenter own entry', () => {
  const ctx = sandbox();
  submit(ctx, body(david), { ...OLD, id: '5005' });
  submit(ctx, body(solo), { ...OLD, id: '6006' });
  assert.equal(handleComment({ body: 'please remove', sender: { id: '5005' } }, ctx).outcome, 'ignored');
  assert.equal(handleComment({ body: '/remove', sender: { id: '7007' } }, ctx).outcome, 'ignored');
  assert.equal(board(ctx).count, 2);
  assert.equal(handleComment({ body: '  /remove \n', sender: { id: '5005' } }, ctx).outcome, 'removed');
  const b = board(ctx);
  assert.equal(b.count, 1);
  assert.equal(b.entries[0].id, '6006');
  assert.equal(handleComment({ body: '/remove', sender: { id: '../6006' } }, ctx).outcome, 'ignored');
});

test('the shipped board is empty, honest and matches a fresh build', () => {
  const shipped = read('web/data/leaderboard.json');
  assert.equal(shipped.schema, 'eeh.leaderboard/1');
  assert.equal(shipped.count, 0);
  assert.deepEqual(shipped.entries, []);
  assert.deepEqual(shipped, buildBoard([], core));
  const files = fs.readdirSync(path.join(ROOT, 'leaderboard/entries')).filter(f => f.endsWith('.json'));
  assert.deepEqual(files, [], 'no seed entries');
});

test('browser helpers: ranking tabs, percentile gate, prefilled issue URL', () => {
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push({ id: String(i), bracket: i < 35 ? 'solo' : '2-5', humans: i < 35 ? 1 : 3, eeh: { mid: i }, leverage: i, departments: { marketing: i % 3 } });
  assert.equal(rank(rows, 'total')[0].row.id, '39');
  assert.equal(rank(rows, 'leverage', '2-5').length, 5);
  assert.ok(rank(rows, 'dept', 'marketing').every(x => x.value > 0));
  const p = percentile(rows, 1, 25.5);
  assert.equal(p.n, 35); assert.equal(p.pct, Math.round(26 / 35 * 100));
  assert.equal(percentile(rows, 3, 100).pct, null, 'hidden under 30 entries');

  const { url, fallback } = issueUrl(david, 'David Arnoux', '<b>x</b>');
  assert.equal(fallback, false);
  assert.ok(url.length <= MAX_URL);
  const q = new URL(url).searchParams;
  assert.equal(q.get('template'), 'submit.yml');
  assert.deepEqual(JSON.parse(q.get('profile')), david);
  assert.equal(q.get('display_name'), 'David Arnoux');
  assert.equal(q.get('company'), null, 'refused company is not sent');
  assert.equal(new URL(url).origin + new URL(url).pathname, 'https://github.com/darnoux/employee-equivalent-headcount/issues/new');
  assert.equal(payloadText(david), JSON.stringify(david, null, 2));
});

test('issue form field ids match what the app prefills and the Action parses', () => {
  const yml = fs.readFileSync(path.join(ROOT, '.github/ISSUE_TEMPLATE/submit.yml'), 'utf8');
  for (const id of ['profile', 'display_name', 'company', 'consent']) assert.match(yml, new RegExp('id: ' + id + '\\b'));
  assert.match(yml, /label: EEH profile/);
  assert.match(yml, /labels: \["eeh-submission"\]/);
});

test('workflows never interpolate user text inside run blocks and keep permissions minimal', () => {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/leaderboard.yml'), 'utf8');
  const runBlocks = wf.split(/\n\s+- /).filter(s => /\brun:/.test(s)).map(s => s.slice(s.indexOf('run:')));
  for (const blk of runBlocks) {
    assert.doesNotMatch(blk, /\$\{\{/, 'no expressions inside run: blocks');
  }
  assert.match(wf, /^permissions: \{\}/m);
  assert.match(wf, /concurrency:\n\s+group: eeh-leaderboard/);
  assert.doesNotMatch(wf, /pull_request_target/);
  for (const f of ['leaderboard.yml', 'test.yml', 'pages.yml']) {
    const t = fs.readFileSync(path.join(ROOT, '.github/workflows', f), 'utf8');
    assert.doesNotMatch(t, /permissions:\s*write-all/);
  }
});

test('leaderboard copy follows the house rules', () => {
  const files = ['web/leaderboard.js', 'core/plausibility.js', 'scripts/ingest-entry.mjs', 'scripts/build-leaderboard.mjs', '.github/ISSUE_TEMPLATE/submit.yml'];
  const texts = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8'));
  texts.push(Object.values(LB_COPY).map(v => (typeof v === 'function' ? v(3, 30, 'solo') + ' ' + v(72, 140, 'solo') : v)).join('\n'));
  for (const t of texts) {
    assert.ok(!t.includes('\u2014'), 'em dash');
    assert.ok(!/, and\b/.test(t), 'comma before and');
    assert.ok(!/\b(seats?|unlock|seamless(ly)?|landscape|delve|harness)\b/i.test(t), 'banned word');
    assert.ok(!/\bit'?s not\b[^.]*\bit'?s\b/i.test(t), 'X not Y antithesis');
  }
});
