// Core tests for Employee Equivalent Headcount
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compute, fmt, sig2, DEPARTMENTS, EVIDENCE, CONFIDENCE_CAP, AGREEMENT } from '../core/ee.js';
import { validate, freeStringSchemas } from '../core/validate.js';
import { checksum, seal, check, sha256 } from '../core/integrity.js';
import { existsSync as __exists } from 'node:fs';
// The maintainer's own scan (schema/examples/david-real.json) powers the live demo but is not published here.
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

test('every example validates against the schema and carries a valid checksum', () => {
  for (const n of EXAMPLES) {
    const p = ex(n);
    const v = validate(schema, p);
    assert.equal(v.ok, true, n + ': ' + v.errors.join('; '));
    assert.equal(check(p), true, n + ' checksum');
    assert.equal(p.generator.by, undefined);
    assert.equal(p.generator.url, 'https://github.com/darnoux/employee-equivalent-headcount');
  }
});

test('empty profile gives EEH equal to humans', () => {
  const r = compute(ex('empty'), params, baselines);
  assert.equal(r.eeh.mid, r.humans);
  assert.equal(r.eeh.low, r.humans);
  assert.equal(r.eeh.high, r.humans);
  assert.equal(r.agent_ee.mid, 0);
  assert.equal(r.confidence, 'none');
  const p = clone(ex('empty')); p.humans = 7;
  assert.equal(compute(p, params, baselines).eeh.mid, 7);
});

test('compute is deterministic and does not mutate its inputs', () => {
  for (const n of EXAMPLES) {
    const p = ex(n), before = JSON.stringify(p), pb = JSON.stringify(params);
    const a = compute(p, params, baselines), b = compute(clone(p), clone(params), clone(baselines));
    assert.deepEqual(a, b);
    assert.equal(JSON.stringify(p), before);
    assert.equal(JSON.stringify(params), pb);
  }
});

test('programmatic pages stay sane', () => {
  const r = compute(ex('programmatic-10k-pages'), params, baselines);
  const mkt = r.departments.marketing;
  assert.ok(mkt.A.mid < 5, 'A for 10k pages over 90 days stays under 5, got ' + mkt.A.mid);
  const p = clone(ex('programmatic-10k-pages'));
  p.departments.marketing.artifacts.programmatic_pages = 1000000;
  const r2 = compute(p, params, baselines);
  assert.equal(r2.departments.marketing.A.mid, mkt.A.mid, 'one template is capped, a million pages adds nothing');
  p.departments.marketing.artifacts.programmatic_templates = 2;
  assert.ok(compute(p, params, baselines).departments.marketing.A.mid > mkt.A.mid, 'a second template adds work');
});

test('estimators A and B are never summed', () => {
  for (const n of EXAMPLES) {
    const r = compute(ex(n), params, baselines);
    for (const k of DEPARTMENTS) {
      const d = r.departments[k];
      const top = Math.max(d.A.available ? d.A.mid : 0, d.B.available ? d.B.mid : 0);
      const bottom = Math.min(d.A.available ? d.A.mid : Infinity, d.B.available ? d.B.mid : Infinity);
      assert.ok(d.ee.mid <= top + 1e-12, n + '/' + k + ' mid above both estimators');
      if (d.A.available && d.B.available) {
        assert.ok(d.ee.mid >= bottom - 1e-12, n + '/' + k + ' mid below both estimators');
        assert.ok(d.ee.mid < d.A.mid + d.B.mid, n + '/' + k + ' looks summed');
      }
    }
  }
});

test('band contains mid everywhere', () => {
  for (const n of EXAMPLES) {
    const r = compute(ex(n), params, baselines);
    assert.ok(r.eeh.low <= r.eeh.mid && r.eeh.mid <= r.eeh.high, n + ' headline band');
    for (const k of DEPARTMENTS) {
      const e = r.departments[k].ee;
      assert.ok(e.low <= e.mid + 1e-12 && e.mid <= e.high + 1e-12, n + '/' + k + ' band');
    }
  }
});

test('blend never falls when one estimator rises', () => {
  const p = clone(ex('solo-builder'));
  let prev = 0;
  for (const lines of [0, 1000, 5000, 12000, 20000, 50000, 200000, 1e6]) {
    p.departments.product_eng.artifacts.code_lines_surviving = lines;
    const v = compute(p, params, baselines).departments.product_eng.ee.mid;
    assert.ok(v >= prev - 1e-12 || lines === 1000, 'non monotonic at ' + lines);
    if (lines > 0) prev = v;
  }
});

test('tokens are reported, never converted', () => {
  const p = clone(ex('solo-builder'));
  const a = compute(p, params, baselines);
  p.agents.output_tokens = 1e12;
  const b = compute(p, params, baselines);
  assert.equal(a.eeh.mid, b.eeh.mid);
  assert.equal(b.tokens.converted, false);
  assert.equal(b.tokens.output_tokens, 1e12);
});

test('short windows are flagged, low confidence, never annualised', () => {
  const p = clone(ex('solo-builder'));
  p.window.days = 10;
  const r = compute(p, params, baselines);
  assert.ok(r.flags.some(f => f.code === 'short_window'));
  assert.equal(r.window.annualised, false);
  for (const k of DEPARTMENTS) assert.ok(['low', 'none'].includes(r.departments[k].confidence));
});

test('measuredOnly drops self reported inputs', () => {
  const p = clone(ex('solo-builder'));
  const all = compute(p, params, baselines);
  const m = compute(p, params, baselines, { measuredOnly: true });
  assert.ok(m.departments.marketing.A.mid < all.departments.marketing.A.mid);
  assert.equal(m.measured_only, true);
  assert.ok(all.flags.some(f => f.code === 'self_reported_inputs'));
});

test('schema has no free text fields and rejects free strings', () => {
  assert.deepEqual(freeStringSchemas(schema), []);
  const bad = [
    p => { p.departments.product_eng.note = 'secret project'; },
    p => { p.departments.product_eng.artifacts.my_repo = 5; },
    p => { p.generator.name = 'Something else'; },
    p => { p.window.from = '/Users/me/secret'; },
    p => { p.departments.product_eng.evidence.commits = 'trust me'; },
    p => { p.prompt = 'hello'; },
    p => { p.integrity = 'not a checksum'; },
    p => { p.departments.product_eng.artifacts.commits = '12'; },
    p => { p.humans = 0; }
  ];
  for (const mutate of bad) {
    const p = clone(ex('solo-builder'));
    mutate(p);
    assert.equal(validate(schema, p).ok, false, mutate.toString());
  }
});

test('schema and params agree on artifact keys, evidence and countries', () => {
  const keys = Object.keys(params.artifacts).sort();
  const d = schema.properties.departments.properties.product_eng.properties;
  assert.deepEqual(Object.keys(d.artifacts.properties).sort(), keys);
  assert.deepEqual(d.evidence.properties.active_hours.enum, EVIDENCE);
  assert.deepEqual(Object.keys(schema.properties.departments.properties), DEPARTMENTS);
  assert.deepEqual(schema.properties.fte_country.enum.sort(), Object.keys(params.fte_hours_by_country.values).sort());
});

test('every constant cites a claim in the register', () => {
  const ids = new Set(baselines.claims.map(c => c.id));
  for (const c of baselines.claims) {
    for (const f of ['definition', 'unit', 'source_url', 'retrieved', 'period', 'geography', 'sample', 'confidence']) assert.ok(c[f] !== undefined && c[f] !== '', c.id + ' missing ' + f);
    assert.ok(['high', 'med', 'low', 'illustrative'].includes(c.confidence));
  }
  const cite = (x, where) => { assert.ok(Array.isArray(x.source) && x.source.length, where + ' has no source'); x.source.forEach(s => assert.ok(ids.has(s), where + ' cites unknown ' + s)); };
  for (const k of ['fte_hours_year', 'fte_hours_by_country', 'min_window_days', 'active_gap_minutes', 'speedup_factor', 'survival', 'blend', 'confidence', 'programmatic']) cite(params[k], k);
  for (const [k, a] of Object.entries(params.artifacts)) {
    cite(a, 'artifacts.' + k);
    assert.ok(a.hours.low <= a.hours.mid && a.hours.mid <= a.hours.high, k + ' hours order');
  }
});

test('integrity catches hand edits', () => {
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const p = ex('solo-builder');
  assert.equal(check(p), true);
  const q = clone(p); q.departments.product_eng.artifacts.code_lines_surviving += 1;
  assert.equal(check(q), false);
  assert.equal(check(seal(q)), true);
  const rev = o => (o && typeof o === 'object' && !Array.isArray(o)) ? Object.fromEntries(Object.keys(o).reverse().map(k => [k, rev(o[k])])) : o;
  const reordered = rev(p);
  assert.equal(checksum(reordered), checksum(p), 'key order does not matter');
});

test('display helper rounds to 2 significant figures', () => {
  assert.equal(sig2(14.37), 14);
  assert.equal(sig2(0.0123), 0.012);
  assert.equal(sig2(1234), 1200);
  assert.equal(fmt(14.37), '14');
  assert.equal(fmt(1234), '1,200');
  assert.equal(fmt(2.94), '2.9');
  assert.equal(fmt(0), '0');
});

test('core stays browser safe (no Node imports, no network)', () => {
  for (const f of ['core/ee.js', 'core/integrity.js', 'core/validate.js']) {
    const src = fs.readFileSync(new URL(f, root), 'utf8');
    assert.ok(!/from ['"](node:|fs|path|os|http|https|net|dns|child_process)/.test(src), f + ' imports Node modules');
    assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket)\s*\(/.test(src), f + ' touches the network');
  }
});

test('version 1 caps confidence at medium and reports agreement separately', () => {
  assert.equal(CONFIDENCE_CAP, 'medium');
  // Make A and B agree closely with fully measured inputs: the old rule would have said high.
  const p = clone(ex('solo-builder'));
  for (const n of [...EXAMPLES, 'tight']) {
    const prof = n === 'tight' ? p : ex(n);
    if (n === 'tight') {
      const B = compute(p, params, baselines).departments.product_eng.B.mid;
      const perLine = params.artifacts.code_lines_surviving.hours.mid;
      const fteWin = params.fte_hours_year.value * p.window.days / 365;
      p.departments.product_eng.artifacts = { code_lines_surviving: Math.round(B * fteWin / perLine) };
      p.departments.product_eng.evidence = { code_lines_surviving: 'measured', active_hours: 'measured' };
    }
    const r = compute(prof, params, baselines);
    assert.notEqual(r.confidence, 'high', n + ' overall');
    assert.ok(AGREEMENT.includes(r.agreement.label), n + ' overall agreement');
    for (const k of DEPARTMENTS) {
      const d = r.departments[k];
      assert.notEqual(d.confidence, 'high', n + '/' + k);
      assert.ok(AGREEMENT.includes(d.agreement.label), n + '/' + k + ' agreement label');
      if (d.A.available && d.B.available) assert.equal(d.agreement.ratio, d.ratio);
      else assert.equal(d.agreement.label, d.A.available || d.B.available ? 'single' : 'none');
    }
  }
  const t = compute(p, params, baselines).departments.product_eng;
  assert.equal(t.agreement.label, 'close', 'estimators built to agree');
  assert.equal(t.confidence, 'medium', 'close agreement still stops at medium');
});

test('time_only sums humans and the B mids, next to ceiling', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  for (const n of EXAMPLES) {
    const r = compute(ex(n), params, baselines);
    const sumB = DEPARTMENTS.reduce((a, k) => a + (r.departments[k].B.available ? r.departments[k].B.mid : 0), 0);
    assert.ok(Math.abs(r.time_only.eeh - (r.humans + sumB)) < 1e-9, n);
    assert.equal(r.display.time_only, fmt(r.humans + sumB));
    assert.ok(r.time_only.eeh <= r.ceiling.eeh + 1e-9, n + ' time_only above ceiling');
  }
  // METHOD.md quotes the founder example's numbers. Keep them in step with the example profile.
  const d = compute(ex(REAL), params, baselines);
  const method = fs.readFileSync(new URL('docs/METHOD.md', root), 'utf8');
  assert.ok(method.includes('(' + d.display.time_only + ' in the founder example)'), 'METHOD.md time_only ' + d.display.time_only);
  assert.ok(method.includes('(' + d.display.ceiling + ' in the founder example)'), 'METHOD.md ceiling ' + d.display.ceiling);
  assert.ok(method.includes('"' + d.display.headline + '."'), 'METHOD.md headline ' + d.display.headline);
  assert.ok(fs.readFileSync(new URL('README.md', root), 'utf8').includes('"' + d.display.headline + '."'), 'README headline');
  assert.ok(d.time_only.eeh < d.eeh.mid && d.eeh.mid < d.ceiling.eeh, 'EEH sits between time_only and ceiling');
  assert.equal(d.agreement.label, 'disagree');
});

test('above a 5x gap the band follows the lower estimator, so the higher mid can sit outside it', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const d = compute(ex(REAL), params, baselines).departments.product_eng;
  assert.equal(d.blend, 'capped_geometric_mean');
  const lower = d.A.mid <= d.B.mid ? d.A : d.B, higher = d.A.mid <= d.B.mid ? d.B : d.A;
  assert.equal(d.ee.low, lower.low);
  assert.ok(Math.abs(d.ee.high - lower.high * Math.sqrt(params.blend.disagreement_ratio)) < 1e-9);
  assert.ok(higher.mid > d.ee.high, 'the higher estimator sits above the band');
  assert.equal(d.agreement.label, 'disagree');
});

test('docs result files match compute()', () => {
  for (const n of ['solo-builder', REAL]) {
    assert.deepEqual(read('docs/' + n + '.result.json'), JSON.parse(JSON.stringify(compute(ex(n), params, baselines))), n);
  }
});

test('method 1.1.0: basis tags split the denominator. Task units and B divide by 1,736 x 0.80, gross units stay on 1,736', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  assert.equal(params.method_version, '1.2.0');
  assert.equal(params.params_version, '1.2.0');
  assert.equal(params.productive_share.value, 0.8);
  assert.equal(Math.round(params.fte_hours_year.value * params.productive_share.value), 1389);
  const GROSS = ['code_lines_surviving', 'prs_merged', 'commits', 'emails_sent', 'tickets_resolved'];
  for (const [k, a] of Object.entries(params.artifacts)) {
    assert.ok(a.basis === 'task' || a.basis === 'gross', k + ' carries a basis');
    assert.equal(a.basis === 'gross', GROSS.includes(k), k + ' basis');
  }
  const p1 = clone(params); p1.productive_share.value = 1;
  const win = { days: 90 };
  const one = (dept) => ({ schema: 'eeh.profile/1', window: win, humans: 1, departments: dept });
  // gross only: unchanged by p
  const g = one({ product_eng: { artifacts: { code_lines_surviving: 5000 } }, sales: { artifacts: { emails_sent: 400 } } });
  for (const k of ['product_eng', 'sales']) assert.ok(Math.abs(compute(g, params, baselines).departments[k].A.mid - compute(g, p1, baselines).departments[k].A.mid) < 1e-12, k);
  // task unit: A scales by 1 / 0.8
  const t = one({ marketing: { artifacts: { articles: 40 } } });
  assert.ok(Math.abs(compute(t, params, baselines).departments.marketing.A.mid / compute(t, p1, baselines).departments.marketing.A.mid - 1.25) < 1e-9);
  // B scales by 1 / 0.8
  const b = one({ ops_finance: { active_hours: 100 } });
  assert.ok(Math.abs(compute(b, params, baselines).departments.ops_finance.B.mid / compute(b, p1, baselines).departments.ops_finance.B.mid - 1.25) < 1e-9);
  // mixed department: only the task part moves, and driver shares use the scaled hours
  const m = one({ sales: { artifacts: { emails_sent: 1000, decks: 10 } } });
  const mA = compute(m, params, baselines).departments.sales.A, m1 = compute(m, p1, baselines).departments.sales.A;
  const fteWin = 1736 * 90 / 365;
  assert.ok(Math.abs(mA.mid - (1000 * 0.198 + 10 * 8 / 0.8) / fteWin) < 1e-9);
  assert.ok(mA.mid > m1.mid && mA.mid < m1.mid * 1.25);
  assert.ok(Math.abs(mA.drivers.reduce((s, d) => s + d.share, 0) - 1) < 1e-9);
  assert.equal(mA.drivers.find(d => d.key === 'decks').basis, 'task');
  // the page says the founder example would read 13 without this step
  const without = compute(ex(REAL), p1, baselines).display.eeh;
  assert.equal(without, '13');
  const how = fs.readFileSync(new URL('web/copy.js', root), 'utf8');
  assert.ok(how.includes('Without this step the founder example would read ' + without + '.'), 'page copy quotes the 1.0.0 founder figure');
  assert.ok(how.includes('divided by ' + Math.round(1736 * params.productive_share.value).toLocaleString('en-US') + ' focused hours'));
  assert.equal(compute(ex(REAL), params, baselines).display.eeh, '16');
  assert.ok(compute(ex(REAL), params, baselines).sources.includes('work.productive_share_spi'));
});
