// Method 1.2.0 tests for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Output enters EEH only in a department with scanned agent time. Output with no agent time is an unchecked reading,
// outside the headline and the rankings. Removing agent time can only lower an EEH.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compute, fmt, DEPARTMENTS } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { check } from '../core/integrity.js';
import { buildBoard, loadCore, rowFor } from '../scripts/build-leaderboard.mjs';
import { rank, percentile } from '../web/leaderboard.js';
import { existsSync as __exists } from 'node:fs';
// David's own scan (schema/examples/david-real.json) powers the live demo but is not published here.
// Without it, tests that only need a busy profile use solo-builder and tests pinned to his numbers skip.
const HAS_REAL = __exists(new URL('../schema/examples/david-real.json', import.meta.url));
const REAL = HAS_REAL ? 'david-real' : 'solo-builder';

const root = new URL('..', import.meta.url);
const read = p => JSON.parse(fs.readFileSync(new URL(p, root), 'utf8'));
const params = read('core/params.json');
const baselines = read('core/baselines.json');
const schema = read('schema/profile.schema.json');
const EXAMPLES = ['empty', 'solo-builder', 'programmatic-10k-pages', REAL];
const ex = n => read('schema/examples/' + n + '.json');
const clone = o => JSON.parse(JSON.stringify(o));
const SQRT5 = Math.sqrt(params.blend.disagreement_ratio);
const DISCLOSURE = 'EEH counts output only where agent time was scanned for it. Output with no scanned agent time is shown as an output-only reading, unchecked, outside the headline and the rankings. Removing agent time can only lower an EEH.';
const publicRepos = () => read('test/fixtures/public-repos-only.json');
const EPS = 1e-9;

test('params carry method 1.2.0 and the missing time rule, every other blend constant unchanged', () => {
  assert.equal(params.method_version, '1.2.0');
  assert.equal(params.params_version, '1.2.0');
  assert.equal(params.blend.on_missing_time, 'output_reported_unchecked');
  assert.equal(params.blend.disagreement_ratio, 5);
  assert.equal(params.blend.on_disagreement, 'cap_at_lower_times_sqrt_ratio');
});

test('continuity at B = 0: A fixed, 0 hours gives 0, 0.01 hours gives sqrt(5) x B', () => {
  const p = { schema: 'eeh.profile/1', window: { days: 90 }, humans: 1, departments: { product_eng: { artifacts: { code_lines_surviving: 20000 } } } };
  const zero = compute(p, params, baselines).departments.product_eng;
  assert.equal(zero.blend, 'output_only');
  assert.deepEqual(zero.ee, { low: 0, mid: 0, high: 0 });
  assert.ok(zero.unchecked.mid > 0 && Math.abs(zero.unchecked.mid - zero.A.mid) < EPS);
  p.departments.product_eng.active_hours = 0.01;
  const tiny = compute(p, params, baselines).departments.product_eng;
  assert.equal(tiny.blend, 'capped_geometric_mean');
  assert.ok(Math.abs(tiny.ee.mid - SQRT5 * tiny.B.mid) < EPS, 'mid = 2.236 x B');
  assert.ok(Math.abs(tiny.ee.mid / tiny.B.mid - 2.236) < 0.001);
  assert.ok(tiny.ee.mid < 0.001, 'the step from 0 hours is tiny');
  assert.equal(tiny.unchecked, null);
});

test('evidence monotonicity: removing active_hours from any department never raises EEH low, mid or high', () => {
  const profiles = EXAMPLES.map(n => [n, ex(n)]).concat([['public-repos-only', publicRepos()]]);
  for (const [n, prof] of profiles) {
    for (const measuredOnly of [false, true]) {
      const base = compute(prof, params, baselines, { measuredOnly }).eeh;
      const withHours = DEPARTMENTS.filter(k => prof.departments && prof.departments[k] && prof.departments[k].active_hours > 0);
      const strip = keys => { const q = clone(prof); for (const k of keys) delete q.departments[k].active_hours; return compute(q, params, baselines, { measuredOnly }).eeh; };
      for (const k of withHours) {
        const e = strip([k]);
        for (const b of ['low', 'mid', 'high']) assert.ok(e[b] <= base[b] + EPS, n + '/' + k + ' ' + b + ' rose when hours were removed');
      }
      const all = strip(withHours);
      for (const b of ['low', 'mid', 'high']) assert.ok(all[b] <= base[b] + EPS, n + ' all departments ' + b);
      assert.equal(all.mid, prof.humans, n + ': with no hours anywhere EEH is the humans');
    }
  }
});

test('adding hours from zero never lowers EEH (mid and low)', () => {
  const steps = [0, 0.01, 0.1, 1, 5, 10, 30, 100, 300, 1000, 3000, 10000, 30000, 1e5];
  const cases = [['public-repos-only', publicRepos(), 'product_eng']];
  for (const n of EXAMPLES) for (const k of DEPARTMENTS) { const d = ex(n).departments[k]; if (d && d.artifacts) cases.push([n, ex(n), k]); }
  for (const [n, prof, k] of cases) {
    let prev = null;
    for (const hrs of steps) {
      const q = clone(prof);
      q.departments[k].active_hours = hrs;
      q.departments[k].evidence = Object.assign({}, q.departments[k].evidence, { active_hours: 'measured' });
      const e = compute(q, params, baselines).eeh;
      if (prev) for (const b of ['mid', 'low']) assert.ok(e[b] >= prev[b] - EPS, n + '/' + k + ' ' + b + ' fell at ' + hrs + ' h');
      prev = e;
    }
  }
});

test('an output-only department is always low confidence and adds 0 to EEH', () => {
  for (const days of [10, 90, 365]) {
    for (const k of DEPARTMENTS.filter(x => x !== 'unclassified')) {
      const key = Object.keys(params.artifacts).find(a => params.artifacts[a].home === k && !params.artifacts[a].modifier);
      const p = { schema: 'eeh.profile/1', window: { days }, humans: 2, departments: { [k]: { artifacts: { [key]: 5000 }, evidence: { [key]: 'measured' } } } };
      const r = compute(p, params, baselines);
      const d = r.departments[k];
      assert.equal(d.blend, 'output_only', k);
      assert.equal(d.confidence, 'low', k + ' ' + days + ' days');
      assert.equal(d.ee.mid, 0);
      assert.ok(r.flags.some(f => f.code === 'output_unchecked' && f.department === k));
      assert.equal(r.eeh.mid, 2);
      assert.equal(r.display.status, 'output_only');
    }
  }
});

test('David’s scan is pinned: EEH 16, range 3.2 to 45, time only 8.7, ceiling 69', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const d = compute(ex(REAL), params, baselines);
  assert.equal(d.display.eeh, '16');
  assert.equal(d.display.band, '3.2 to 45');
  assert.equal(d.display.time_only, '8.7');
  assert.equal(d.display.ceiling, '69');
  assert.equal(d.display.status, 'eeh');
  assert.equal(d.output_unchecked.mid, 0);
  assert.ok(!d.flags.some(f => f.code === 'output_unchecked'));
});

test('public repos only: 391,354 surviving lines and 648 merged PRs over 90 days with no hours give EEH 1 and an unchecked reading of about 190', () => {
  const prof = publicRepos();
  assert.ok(validate(schema, prof).ok);
  assert.ok(check(prof));
  const r = compute(prof, params, baselines);
  assert.equal(r.eeh.mid, 1);
  assert.equal(r.display.eeh, '1');
  assert.equal(r.agent_ee.mid, 0);
  assert.equal(r.display.status, 'output_only');
  assert.equal(r.display.unchecked_reading, '190');
  assert.equal(r.display.unchecked_reading_band, '75 to 490');
  assert.equal(r.display.headline, 'No EEH yet. Output-only reading 190, range 75 to 490');
  assert.ok(Math.abs(r.output_unchecked.reading.mid - (1 + r.output_unchecked.mid)) < EPS);
  assert.equal(r.departments.product_eng.confidence, 'low');
  assert.equal(r.display.ceiling, '190', 'ceiling keeps the output estimate as an upper reference');
  assert.ok(r.flags.some(f => f.code === 'no_agent_work' && /agent logs/.test(f.message)));
});

test('public repos only with 300, 1,000 and 3,000 logged product hours', () => {
  const got = [300, 1000, 3000].map(hrs => {
    const q = publicRepos();
    q.departments.product_eng.active_hours = hrs;
    q.departments.product_eng.evidence.active_hours = 'measured';
    const r = compute(q, params, baselines);
    assert.equal(r.display.status, 'eeh');
    assert.equal(r.output_unchecked.mid, 0);
    return r.display.eeh;
  });
  // Figures from the 20 Dec 2026 ruling: about 7.9, 24 and 70. Measured, not tuned.
  assert.deepEqual(got, ['7.9', '24', '70']);
});

test('leaderboard: an output-only entry is unranked, ranked rows rank on EEH only', () => {
  const core = loadCore(new URL('..', import.meta.url).pathname);
  const entry = (id, profile) => ({ github_id: id, github_login: 'u' + id, profile, reviewed: true });
  const solo = rowFor(entry('2', ex(REAL)), core);
  assert.equal(solo.ranked, true);
  const pub = rowFor(entry('1', publicRepos()), core);
  assert.ok(pub, "the fixture reaches the board as a row"); {
    assert.equal(pub.ranked, false);
    assert.equal(pub.eeh.mid, 1);
    assert.ok(pub.output_unchecked > 150);
    const board = buildBoard([entry('1', publicRepos()), entry('2', ex(REAL))], core);
    assert.deepEqual(board.entries.map(r => [r.id, r.ranked]), [['2', true], ['1', false]]);
  }
  const rows = [
    { id: 'a', ranked: false, bracket: 'solo', eeh: { mid: 1 }, leverage: 1, output_unchecked: 190, departments: { product_eng: 0 } },
    { id: 'b', ranked: true, bracket: 'solo', eeh: { mid: 16 }, leverage: 16, departments: { product_eng: 11 } },
    { id: 'c', bracket: 'solo', eeh: { mid: 5 }, leverage: 5, departments: { product_eng: 3 } }
  ];
  for (const [tab, key] of [['total'], ['leverage', 'solo'], ['dept', 'product_eng']]) {
    assert.deepEqual(rank(rows, tab, key).map(x => x.row.id), ['b', 'c'], tab);
  }
  assert.equal(percentile(rows.concat(rows.slice(1), rows.slice(1)), 1, 10).n, 6, 'the unranked row is no peer (7 rows, 6 ranked)');
});

test('the disclosure sentence sits word for word in METHOD.md and the page method section', () => {
  const method = fs.readFileSync(new URL('docs/METHOD.md', root), 'utf8');
  assert.ok(method.includes(DISCLOSURE), 'METHOD.md');
  const copy = fs.readFileSync(new URL('web/copy.js', root), 'utf8');
  assert.ok(copy.includes("disclosure: '" + DISCLOSURE + "'"), 'web/copy.js how.disclosure');
  const app = fs.readFileSync(new URL('web/app.js', root), 'utf8');
  assert.ok(app.includes('COPY.how.disclosure'), 'renderHow shows it');
  assert.ok(method.includes('1.2.0 (20 Dec 2026)'), 'changelog entry');
  assert.ok(fmt(16.2) === '16');
});

test('page and card: no EEH in the headline when agent EE is 0, a secondary line when some departments are output-only', async () => {
  const { heroLine, cardOptions } = await import('../web/app.js');
  const { COPY } = await import('../web/copy.js');
  const r = compute(publicRepos(), params, baselines);
  const line = heroLine(r, 'yours', false);
  assert.ok(line.includes('No EEH yet. Output-only reading 190, range 75 to 490.'), line);
  assert.ok(line.includes(COPY.result.noEehAsk));
  assert.ok(!/Range 1 to 1/.test(line));
  for (const size of ['tall', 'wide']) {
    const o = cardOptions(r, { w: 100, h: 100 }, size, 'yours');
    const text = [o.headline, o.sub, o.big, o.bigSub, o.bigLabel].join(' ');
    assert.ok(!/\b1 full time people\b|add up to 1\b/.test(text), size);
    assert.ok(/No EEH/.test(text) && /190/.test(text) && /unchecked/i.test(text), size + ': ' + text);
  }
  // partial: David's scan plus an output-only People department
  const p = clone(ex(REAL));
  p.departments.people = { artifacts: { job_descriptions: 30 }, evidence: { job_descriptions: 'measured' } };
  const key = Object.keys(params.artifacts).find(a => params.artifacts[a].home === 'people' && !params.artifacts[a].modifier);
  if (key !== 'job_descriptions') p.departments.people = { artifacts: { [key]: 30 }, evidence: { [key]: 'measured' } };
  const pr = compute(p, params, baselines);
  assert.equal(pr.display.status, 'eeh');
  assert.ok(pr.display.unchecked);
  const pl = heroLine(pr, 'yours', false);
  assert.ok(pl.includes(COPY.result.uncheckedLine(pr.display.unchecked, pr.display.unchecked_band)));
  assert.ok(pr.eeh.mid <= compute(ex(REAL), params, baselines).eeh.mid + EPS, 'an output-only department adds nothing to EEH');
});
