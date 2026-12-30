// Tests for method O-1.2.0. Expected numbers are the method's. Tolerances are the spec's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build, employed, spearman, loadInputs, textSweep, run, BASIS, fmtSig } from '../compute.mjs';

const inputs = loadInputs();
const res = build(inputs);
const { out, D, R, RF, base, bands: BD } = res;
const row = iso => out.countries.find(c => c.iso3 === iso);
const rel = (x, t, r) => assert.ok(Math.abs(x - t) <= Math.abs(t) * r, `${x} vs ${t} (rel ${r})`);
const abs = (x, t, a) => assert.ok(Math.abs(x - t) <= a, `${x} vs ${t} (abs ${a})`);
const AB = D.AB, CD = D.CD;
const names = Object.keys(R);

// kept from E-1.0.0
test('employed: H = labour force x (1 - unemployment)', () => {
  const us = inputs.countries.find(c => c.iso3 === 'USA');
  assert.equal(Math.round(employed(us)), Math.round(174833917 * (1 - 0.04198)));
});
test('spearman of identical and reversed maps', () => {
  assert.equal(spearman({ a: 1, b: 2, c: 3 }, { a: 10, b: 20, c: 30 }), 1);
  assert.ok(Math.abs(spearman({ a: 1, b: 2, c: 3 }, { a: 3, b: 2, c: 1 }) + 1) < 1e-12);
});

test('1. N_US, tau, no 1389', () => {
  rel(base.N_US, 3773506, 1e-6);
  abs(base.tau, 0.0480664, 5e-8);
  const src = fs.readFileSync(new URL('../compute.mjs', import.meta.url), 'utf8');
  assert.ok(!/\b1,?389\b/.test(src));
  // No constant equals 1389 and no string carries it. A raw digit search would hit long decimals by chance.
  const walk = o => (typeof o === 'number' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(walk) : []);
  assert.ok(!walk(out).some(v => v === 1389));
  assert.ok(!/(^|[^0-9.])1,?389([^0-9]|$)/.test(JSON.stringify(out, (k, v) => (typeof v === 'number' ? 0 : v))));
  assert.equal(out.meta.unit_hours, 1736);
});

test('2. routes and gate', () => {
  const W = out.headline.world_pool;
  abs(W.H_A, 1539099, 1); abs(W.H_B, 820853, 1); abs(W.gross, 1123999, 1);
  assert.equal(W.gate_pass, true);
});

test('3. sigma, f, pool', () => {
  const W = out.headline.world_pool;
  abs(W.sigma, 0.82537, 1e-4); abs(W.f, 2.87991, 1e-4);
  abs(D.band.sigma_independent, 0.72292, 1e-4); abs(D.band.f_independent, 2.52556, 1e-4);
  abs(W.low, 253688, 2); abs(W.mid, 730599, 2); abs(W.high, 2104063, 2);
});

test('4. mass accounting', () => {
  const M = out.exhibits.mass_accounting;
  for (const [k, r] of Object.entries(M.rows)) abs(r.located + r.residual, 1, 1e-6), k;
  abs(M.rows.s_auto.located, 0.9040, 5e-4); abs(M.rows.or_capped.located, 0.9211, 5e-4); abs(M.rows.s_rec.located, 0.8803, 5e-4);
  abs(M.rows.alt_key.located, 0.7042, 5e-4); abs(M.rows.hub_unalloc.located, 0.7208, 5e-4);
  abs(M.hub.removed_mass_pts, 36.41, 0.05);
  abs(M.hub.capped_economies.find(r => r.iso3 === 'USA').pre_renormalisation_pct, 36.89, 0.02);
});

test('5. United States', () => {
  const u = row('USA');
  abs(u.A.market, 342160, 5); abs(u.A.lab, 42612, 5);
  abs(u.A.low, 74108, 5); abs(u.A.mid, 384772, 5); abs(u.A.high, 1318720, 5);
  abs(u.eeh.low, 2743806, 10); abs(u.eeh.mid, 4158278, 10); abs(u.eeh.high, 5092226, 10);
  abs(u.per100.mid, 2.394, 0.001);
});

test('6. China', () => {
  const c = row('CHN');
  abs(c.A.low, 22035, 5); abs(c.A.mid, 200143, 5); abs(c.A.high, 2081605, 5);
  assert.ok(c.A.high > c.A.high_chipcap, 'high is uncapped');
  abs(out.band_only.CN_A_chipcap.CHN_A_high, 735897, 5);
  abs(c.eeh.low, 2243730, 20); abs(c.eeh.mid, 7105481, 20); abs(c.eeh.high, 16000415, 20);
  abs(c.P.factor, 0.5961, 5e-4);
});

test('7. India', () => {
  const c = row('IND');
  abs(c.eeh.low, 449646, 20); abs(c.eeh.mid, 4541377, 20); abs(c.eeh.high, 8297976, 20);
  abs(c.P.factor, 0.7208, 1e-3);
});

test('8. Korea lab, Germany lab, Singapore', () => {
  assert.equal(Math.round(row('KOR').A.lab), 2109);
  assert.equal(row('DEU').A.lab, 0);
  abs(row('SGP').A.mid, 19248, 2); abs(row('SGP').per100.mid, 3.537, 0.002);
});

test('9. Wk, P_AB, class counts, Ethiopia clip', () => {
  abs(D.Wk, 46.731, 0.01);
  rel(base.P_AB, 10480079, 1e-3);
  const n = k => D.C.filter(c => D.CLS[c] === k).length;
  assert.deepEqual([n('A'), n('B'), n('C'), n('D')], [14, 10, 10, 2]);
  assert.equal(row('ETH').P.factor, 0.5);
});

test('10. EEH = P + A in every economy and scenario, base ordered, K null', () => {
  for (const [k, r] of Object.entries({ ...R, ...RF })) for (const c of D.C) assert.ok(Math.abs(r.T[c] - (r.Pm[c] + r.A[c])) <= 1e-9 * Math.max(1, r.T[c]), `${k} ${c}`);
  for (const [k, s] of Object.entries(out.scenarios)) for (const [c, v] of Object.entries(s.per_country)) assert.ok(Math.abs(v.eeh - (v.P + v.A)) <= 1e-9 * Math.max(1, v.eeh), `${k} ${c}`);
  for (const c of out.countries) {
    assert.ok(c.eeh.low <= c.eeh.mid && c.eeh.mid <= c.eeh.high, c.iso3);
    for (const k of ['low', 'mid', 'high']) assert.ok(Math.abs(c.eeh[k] - (c.P[k] + c.A[k])) <= 1e-9 * c.eeh[k], c.iso3 + k);
    assert.equal(c.K, null); assert.equal(c.K_status, 'not sized');
  }
});

test('11. kind, rank24, adoption status', () => {
  const ranged = out.countries.filter(c => c.kind === 'range').map(c => c.iso3).sort();
  assert.deepEqual(ranged, [...CD].sort());
  for (const c of out.countries) assert.equal(c.rank24 == null, c.kind === 'range');
  assert.deepEqual(out.countries.filter(c => c.adoption_status === 'no national adoption data').map(c => c.iso3).sort(), ['ETH', 'NGA']);
});

test('12. headline sums', () => {
  const h = out.headline;
  rel(h.sum24.low, 6.15e6, 5e-3); rel(h.sum24.mid, 11.12e6, 5e-3); rel(h.sum24.high, 19.38e6, 5e-3);
  const s = h.sum36_conditional;
  rel(s.cd_geo, 27.22e6, 5e-3); rel(s.cd_m1, 35.16e6, 5e-3); rel(s.cd_output_only, 22.16e6, 5e-3);
  rel(s.cd_form_sci, 25.97e6, 5e-3); rel(s.cd_form_code, 27.90e6, 5e-3); rel(s.cd_form_geo, 26.17e6, 5e-3); rel(s.cd_index, 14.48e6, 5e-3);
});

test('13. recompute contract', () => {
  rel(R.CN_a_floor.T.CHN, 5867225, 1e-3); abs(R.CN_a_floor.m.CHN, 0.7264, 5e-4);
  rel(RF.CN_a_floor_fixed_m.T.CHN, 4.85e6, 5e-3);
  rel(R.CN_hours_2000.T.CHN, 6.70e6, 5e-3);
  rel(R.CN_a_floor_hours_2000.T.CHN, 5.54e6, 5e-3);
  rel(R.t_q4.T.USA, 3054470, 1e-3); rel(R.t_q4.T.CHN, 5814483, 1e-3); rel(R.t_q4.T.IND, 3696838, 1e-3);
  for (const c of D.C) if (c !== 'USA') abs(R.t_q4.P1[c] / base.P1[c], 0.83663, 1e-5);
});

test('14. t_q4 puts the US 9th of 24 per 100', () => {
  assert.equal(R.t_q4.rank24p.USA, 9);
  abs(R.t_q4.p100.USA, 1.759, 1e-3); abs(R.t_q4.p100.BEL, 1.862, 1e-3);
});

test('15. spans over the 34', () => {
  assert.equal(names.length, 34);
  const s = (iso, f) => row(iso)[f];
  assert.deepEqual(s('USA', 'rank24_span'), [1, 1]); assert.deepEqual(s('KOR', 'rank24_span'), [2, 2]);
  assert.deepEqual(s('FRA', 'rank24_span'), [5, 6]); assert.deepEqual(s('DEU', 'rank24_span'), [5, 6]);
  assert.deepEqual(s('AUS', 'rank24_span'), [11, 12]); assert.deepEqual(s('SAU', 'rank24_span'), [11, 12]);
  assert.deepEqual(s('USA', 'rank24_per100_span'), [1, 20]); assert.deepEqual(s('SGP', 'rank24_per100_span'), [1, 3]);
  assert.deepEqual(s('ARE', 'rank24_per100_span'), [1, 3]); assert.deepEqual(s('KOR', 'rank24_per100_span'), [2, 4]);
  assert.deepEqual(s('NLD', 'rank24_per100_span'), [4, 5]);
  assert.deepEqual(s('USA', 'place36_scenario_span'), [1, 3]); assert.deepEqual(s('CHN', 'place36_scenario_span'), [1, 2]);
  assert.deepEqual(s('IND', 'place36_scenario_span'), [2, 8]); assert.deepEqual(s('KOR', 'place36_scenario_span'), [3, 6]);
});

test('16. claim test', () => {
  const kept = Object.fromEntries(out.claims.map(c => [c.id, c]));
  // Fix pass: claim 10 is a base claim (M3). Claims 13 and 16 carry the new predicates (M2, M1).
  for (const id of [9, 11, 12, 13, 14, 15, 16]) {
    assert.ok(kept[id], `claim ${id} kept`);
    assert.equal(kept[id].holds_over_full_set, true);
    assert.equal(kept[id].check_pass, true);
    assert.ok(kept[id].margin > 0, `claim ${id} margin`);
    assert.equal(kept[id].scenario_note, '34 scenarios, one assumption changed at a time.');
    assert.equal(kept[id].scenarios_evaluated, id === 15 ? 33 : 34);
  }
  assert.equal(kept[10].scope, 'base'); assert.equal(kept[10].holds_over_full_set, null); assert.equal(kept[10].check_pass, true);
  assert.equal(kept[10].text, 'In the base calculation South Korea is second of the 24.');
  assert.equal(kept[13].text, 'Per worker, the US is ahead of China in every scenario I ran.');
  assert.equal(kept[16].text, 'Agents working on their own are under a sixth of the total for the 24 economies I can estimate in every scenario I ran.');
  for (const k of names) assert.ok(R[k].A24 / R[k].sum24 < 1 / 6, k);
  for (const c of out.claims) if (c.scope !== 'all34') assert.equal(c.holds_over_full_set, null, `claim ${c.id}`);
  assert.equal(out.claims_removed.length, 0);
  assert.equal(out.meta.claim_test_pass, true);
  const ret = Object.fromEntries(out.claims_retired.map(c => [c.id, c]));
  for (const id of ['R1', 'R2', 'R4b', 'R6', 'R10']) assert.deepEqual([...ret[id].failing_scenarios].sort(), [...ret[id].expected_failing].sort(), id);
  assert.deepEqual(ret.R3.failing_scenarios, ['range ends']);
  assert.ok(ret.R9.failing_scenarios.includes('base'));
  assert.equal(ret.R7.fails, true); assert.equal(ret.R7.india_above_us_in, 29);
  // R4 as written in section 8.4 holds over the set. It is retired as a duplicate of claim 9.
  assert.equal(ret.R4.fails, false); assert.equal(ret.R4.reason, 'replaced by claim 9');
  for (const r of out.claims_retired) assert.equal(r.render, 'method page only');
});

test('fix. print gate separates the arithmetic from evidence', () => {
  const kept = Object.fromEntries(out.claims.map(c => [c.id, c]));
  for (const id of [4, 7, 8, 26, 27]) { assert.equal(kept[id].print_ok, false, `claim ${id}`); assert.equal(kept[id].evidence.status, 'pending'); }
  for (const c of out.claims) assert.equal(c.print_ok, c.check_pass && c.evidence.status !== 'pending', `claim ${c.id}`);
  for (const id of [1, 2, 3, 5, 6]) assert.ok(kept[id].evidence.inputs.every(i => i.verification === 'verified'), `claim ${id}`);
  assert.deepEqual(out.meta.claims_pending, [4, 7, 8, 26, 27]);
  assert.ok(kept[12].india_sentence.includes('8.3 million'));
  assert.ok(kept[27].suggested_text.startsWith('For this calculation, I assume'));
});

test('fix. mass conservation in every scenario', () => {
  const M = out.exhibits.mass_accounting.rows;
  const row = { s_auto: 's_auto', or_capped: 'or_capped', s_rec: 's_rec', alt_key: 'alt_key', outkey: 'outkey', hub_unalloc: 'hub_unalloc', compute: 'compute', owner: 'owner' };
  for (const [k, r] of Object.entries({ ...R, ...RF })) {
    const m = r.mass;
    abs(m.lab_total, m.lab_expected, 1e-6);
    if (r.p.noA) { assert.equal(m.located_market, 0); continue; }
    const acc = M[row[m.key]];
    const located = m.key === 'alt_key' ? acc.located_in_row : acc.located;
    // located market terms from the per economy run against the pool times the accounting row, two code paths
    abs(m.located_market, m.pool_ex_china * located, 1e-6 * m.pool_ex_china);
    const cnShare = { compute: D.CN_EXTRA.compute, owner: D.CN_EXTRA.owner }[m.key] ?? 0;
    abs(m.china_external, m.pool_ex_china * cnShare, 1e-6 * m.pool_ex_china);
    const unlocated = m.pool_ex_china - m.located_market - m.china_external;
    assert.ok(unlocated >= -1e-6, k);
    abs(m.located_market + m.china_external + unlocated, m.pool_ex_china, 1e-6);
    abs(sum36A(r), m.located_market + m.china_external + m.china_own_route + m.lab_total, 1e-6 * r.A36);
  }
});
const sum36A = r => D.C.reduce((s, c) => s + r.A[c], 0);

test('fix. b_geomean14 and K_CHN recompute', () => {
  abs(out.exhibits.adoption_test.b_geomean14, 0.9738302, 1e-3);
  assert.equal(out.exhibits.adoption_test.b_geomean14_cells.length, 14);
  rel(R.CN_rho_01.S.CHN, 5415764, 1e-6);
  rel(run({ D: 20e9 }, D).S.CHN, 3368283, 1e-6);
  rel(base.S.CHN, 2221694, 1e-6);
});

test('fix. quadrant fields, Russia low, display, order, tie group', () => {
  const ru = row('RUS');
  abs(ru.a.low, 0.9738302 * 0.099, 1e-12);
  for (const c of out.countries) for (const k of ['x_pct', 'x_low_pct', 'x_high_pct', 'y_low', 'y_high']) assert.ok(Number.isFinite(c.quadrant[k]), `${c.iso3} ${k}`);
  for (const c of out.countries) assert.ok(c.quadrant.y_low <= c.quadrant.y && c.quadrant.y <= c.quadrant.y_high, c.iso3);
  assert.equal(row('USA').display.eeh_mid, '4.2M'); assert.equal(row('USA').display.per100, '2.4'); assert.equal(row('QAT').display.per100, '2.0');
  assert.equal(row('CHN').display.eeh_high, '16M');
  // Formatter boundaries (independent method review)
  assert.equal(fmtSig(99600), '100k'); assert.equal(fmtSig(99.96), '100'); assert.equal(fmtSig(999600), '1.0M'); assert.equal(fmtSig(9.96), '10');
  const walk = (o) => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(walk) : []);
  for (const c of out.countries) for (const v of walk(c.display)) assert.ok(/^-?\d+(\.\d+)?[kM]?$/.test(v), `${c.iso3} ${v}`);
  for (const v of walk(out.headline.display)) assert.ok(/^-?\d+(\.\d+)?[kM]?$/.test(v), v);
  assert.equal(row('POL').display.eeh_low, '100k');
  assert.equal(out.headline.display.sum24_mid, '11M'); assert.equal(out.headline.display.sum36_conditional.cd_geo, '27M');
  assert.equal(out.headline.display.sum36_people_only, '35M'); assert.equal(out.headline.display.sum36_output_only, '22M');
  for (const k of ['per100_low', 'per100_high', 'P_mid', 'P_low', 'P_high', 'perP100']) assert.ok(row('USA').display[k], k);
  assert.equal(out.meta.labels.jobs_line, 'The figure counts hours of work. It says nothing about jobs lost.');
  assert.deepEqual(out.order.rank24.slice(0, 3), ['USA', 'KOR', 'JPN']); assert.equal(out.order.rank24.length, 24);
  assert.deepEqual(out.order.range_alpha, ['ARG', 'BGD', 'BRA', 'CHN', 'ETH', 'IND', 'IDN', 'MEX', 'NGA', 'PAK', 'RUS', 'VNM']);
  assert.deepEqual(out.countries.filter(c => !c.card_show_figure).map(c => c.iso3).sort(), ['ETH', 'NGA']);
  assert.deepEqual(out.headline.per100_tie_group, ['ARE', 'KOR', 'SGP']);
  abs(row('CHN').A.a_share, 0.2613, 1e-4);
  assert.ok(!out.countries.some(c => c.flags.some(f => f.includes('11 exposed'))));
  assert.equal(out.headline.physical.ifr_world_stock_2025, 5079078);
  assert.deepEqual([out.headline.maths_overlay_fte.low, out.headline.maths_overlay_fte.mid, out.headline.maths_overlay_fte.high], [100, 400, 2000]);
  assert.equal(row('CHE').robots.density_year, '2024');
  assert.equal(out.exhibits.quadrant.hollow_x_members.length, 12);
  assert.equal(Object.keys(out.exhibits.quadrant.hollow_y_by_key).length, 5);
  abs(out.exhibits.transfer_test.denmark.ratio, 2.8 / 5.4, 1e-12);
});

test('17. holdout values', () => {
  const H = out.exhibits.holdout;
  const r = H.C1.by_economy.IND.ratio_to_us;
  abs(r.sci, 0.93, 0.02); abs(r.code, 1.28, 0.02); abs(r.geo, 1.09, 0.02);
  assert.equal(H.C1.pass, false); assert.equal(H.C2.pass, false); assert.equal(H.C3.pass, false);
  abs(H.C2.slope, 0.687, 1e-3); abs(H.C2.err_slope, 1.42, 0.005); abs(H.C2.err_const, 1.29, 0.005);
  abs(H.C3.slope, 0.475, 1e-3); abs(H.C3.share, 0.98, 0.03);
  abs(H.C5.median, 1.324, 1e-3);
});

test('18. validation', () => {
  const V = out.exhibits.validation;
  abs(V.V1.value, 0.83, 0.02); abs(V.V2.value, 0.85, 0.02); abs(V.V4.value, 0.87, 0.02);
  assert.ok(V.V3.value < 0.75);
});

test('19. Korea', () => {
  const K = out.exhibits.transfer_test.korea;
  abs(K.envelope[0], 0.881, 0.005); abs(K.envelope[1], 1.914, 0.005);
  rel(K.survey_bar[0], 863936, 0.01); rel(K.survey_bar[1], 1877508, 0.01);
  abs(K.P_KOR, 980925, 1);
  abs(K.envelope[0], K.survey_bar[0] / K.P_KOR, 1e-9); abs(K.envelope[1], K.survey_bar[1] / K.P_KOR, 1e-9);
  abs(K.KOR_us_freq, 1.659, 1e-3);
});

test('20. quadrant', () => {
  const Q = out.exhibits.quadrant;
  abs(Q.median_x, 0.4039, 1e-4); abs(Q.median_y, 0.0640, 1e-4);
  assert.equal(Q.hollow_x.length, 12); assert.equal(Q.hollow_y.length, 6); assert.equal(Q.hollow_union.length, 14);
  assert.equal(Q.cornerLabels, false);
  assert.ok(!/top_scale|topScale/.test(JSON.stringify(out)));
  abs(row('CHN').quadrant.perP100, 0.725, 0.005);
});

test('21. alloc_hub_unallocated', () => {
  const r = R.alloc_hub_unallocated;
  abs(r.A.USA, 315433, 10); abs(r.T.USA, 4088939, 10);
  for (const c of AB) assert.equal(r.rank24[c], base.rank24[c], c);
});

test('22. JSON and JS identical, basis line', () => {
  const j = JSON.parse(fs.readFileSync(new URL('../data/countries-eeh.json', import.meta.url), 'utf8'));
  const js = fs.readFileSync(new URL('../data/countries-eeh.js', import.meta.url), 'utf8');
  const m = js.match(/^window\.EEH = (.*);\n$/s);
  assert.ok(m);
  assert.deepEqual(JSON.parse(m[1]), j);
  assert.equal(j.meta.basis, 'Q2 2026 savings rate, 2025 employment, modelled 2026 agent spend');
  assert.equal(j.meta.basis, BASIS);
  assert.equal(j.meta.method, 'O-1.2.0');
  assert.equal(j.meta.scenario_names.length, 34); assert.equal(j.meta.fixed_m_names.length, 5);
});

test('23. text sweep', () => {
  assert.deepEqual(textSweep(out), []);
  const j = JSON.parse(fs.readFileSync(new URL('../data/countries-eeh.json', import.meta.url), 'utf8'));
  assert.deepEqual(textSweep(j), []);
  for (const f of ['sensitivity.md', 'transfer-test.md', 'holdout.md']) {
    const t = fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8');
    assert.ok(!t.includes('\u2014') && !t.includes(', and'), f);
  }
});

test('extra. hours and GDP candidates stay out of the base', () => {
  for (const c of ['SGP', 'TWN', 'SAU', 'QAT']) assert.equal(row(c).hours, 1736);
  assert.equal(out.exhibits.holdout.C3.economies.length, 7);
  assert.equal(out.exhibits.transfer_test.korea.prev_week_use, null);
});
