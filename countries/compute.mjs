// Method O-1.2.0 (countries). AI employees per economy, output target.
// EEH_c = P_c + A_c (+ K_c, physical, not sized). Unit 1,736 hours of accepted human work a year.
// Spec: docs/METHOD-countries.md. Inputs: data/inputs.json block o120.
// One result object is written to data/countries-eeh.json and data/countries-eeh.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const METHOD = 'O-1.2.0';
export const BASIS = 'Q2 2026 savings rate, 2025 employment, modelled 2026 agent spend';
export const A_LABEL = 'spend conversion scenario';
const Z = 1.2815515655; // standard normal 90th percentile

// ---------- kept from E-1.0.0 ----------
export function employed(c) {
  return c.employed.labour_force.value * (1 - c.employed.unemployment_pct.value / 100);
}
export const sig2 = x => (x == null ? null : x === 0 ? 0 : Number(x.toPrecision(2)));
export function spearman(a, b) {
  const keys = Object.keys(a).filter(k => b[k] != null && a[k] != null);
  const rk = m => { const s = [...keys].sort((x, y) => m[x] - m[y]); const r = {}; let i = 0;
    while (i < s.length) { let j = i; while (j + 1 < s.length && m[s[j + 1]] === m[s[i]]) j++; for (let q = i; q <= j; q++) r[s[q]] = (i + j) / 2 + 1; i = j + 1; } return r; };
  const ra = rk(a), rb = rk(b), n = keys.length, ma = (n + 1) / 2;
  let num = 0, da = 0, db = 0;
  for (const k of keys) { num += (ra[k] - ma) * (rb[k] - ma); da += (ra[k] - ma) ** 2; db += (rb[k] - ma) ** 2; }
  return num / Math.sqrt(da * db);
}

// ---------- helpers ----------
const sum = xs => xs.reduce((s, v) => s + v, 0);
const mean = xs => sum(xs) / xs.length;
export const median = xs => { const a = [...xs].sort((x, y) => x - y), n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
const clip = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sg = (lo, hi) => Math.log(hi / lo) / (2 * Z);
function ols(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  const b = sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / sum(xs.map(x => (x - mx) ** 2));
  return { a: my - b * mx, b };
}

export function loadInputs(file = path.join(DIR, 'data/inputs.json')) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// ---------- static data from the registered inputs ----------
export function prepare(inputs) {
  const o = inputs.o120, G = o.globals, byIso = Object.fromEntries(inputs.countries.map(c => [c.iso3, c]));
  const C = o.meta.order;
  const g = k => G[k].value;
  const D = { G, C, CLS: {}, name: {}, H: {}, MS: {}, off: {}, oecd: {}, ilo: {}, sci: {}, code: {}, nm: {}, gdp: {}, gdpCand: {}, robots: {}, wf: {}, hoursCand: {} };
  const keys = { s_auto: {}, or_capped: {}, s_rec: {}, alt_raw: {}, or_raw: {} };
  for (const iso of C) {
    const r = o.countries[iso], c = byIso[iso];
    D.CLS[iso] = r.class; D.name[iso] = c.name;
    D.H[iso] = employed(c);
    D.MS[iso] = c.adoption_pct.q2_2026.value / 100;
    D.off[iso] = r.official_adoption ? r.official_adoption.value : null;
    D.oecd[iso] = r.hours.oecd_annual ? r.hours.oecd_annual.value : null;
    D.ilo[iso] = r.hours.ilo_weekly ? r.hours.ilo_weekly.value : null;
    D.hoursCand[iso] = r.hours.national_candidate;
    D.sci[iso] = r.science_key_pct.value; D.code[iso] = r.code_key_pct.value;
    D.nm[iso] = r.notable_models_2025.value;
    D.gdp[iso] = c.gdp_2026_usd_bn ? c.gdp_2026_usd_bn.value : null;
    D.gdpCand[iso] = r.gdp_candidate ? r.gdp_candidate.value : null;
    D.robots[iso] = { stock_2024: r.robots.stock_2024.value, installs_2025: r.robots.installs_2025.value, density: r.robots.density_per10k_mfg.value };
    D.wf[iso] = r.firm_workflow_automation_pct ? r.firm_workflow_automation_pct.value : null;
    const pv = x => (x ? { value: x.value, period: x.period ?? null, source_id: x.source_id ?? null, evidence: x.evidence ?? null, note: x.note ?? null, verification: x.verification?.status ?? null } : null);
    D.prov = D.prov || {};
    D.prov[iso] = {
      adoption: r.official_adoption ? pv(r.official_adoption) : { ...pv(c.adoption_pct.q2_2026), note: 'Microsoft AI Diffusion Q2 2026, share of the working age population using AI, scaled by b. Population usage, not employed work use' },
      hours: { oecd: pv(r.hours.oecd_annual), ilo_weekly: pv(r.hours.ilo_weekly) },
      robots: { stock_2024: pv(r.robots.stock_2024), installs_2025: pv(r.robots.installs_2025), density: pv(r.robots.density_per10k_mfg) },
    };
    keys.or_raw[iso] = r.or_agentic_usd_share_pct.value / 100;
    keys.s_rec[iso] = r.s_recommended_pct.value / 100;
    if (iso !== 'CHN') {
      keys.s_auto[iso] = r.s_auto_pct.value / 100;
      keys.or_capped[iso] = r.or_agentic_usd_capped_pct.value / 100;
      keys.alt_raw[iso] = r.alt_weight.value;
    }
  }
  D.AB = C.filter(c => 'AB'.includes(D.CLS[c]));
  D.CD = C.filter(c => 'CD'.includes(D.CLS[c]));
  D.X35 = C.filter(c => c !== 'CHN');
  // Wk: median of OECD annual over ILOSTAT weekly where both exist.
  const both = C.filter(c => D.oecd[c] != null && D.ilo[c] != null);
  D.Wk_set = both; D.Wk = median(both.map(c => D.oecd[c] / D.ilo[c]));
  // Hub renormalisation factor: capped over raw for uncapped economies (median, they agree to rounding).
  const unc = D.X35.filter(c => !['USA', 'SGP'].includes(c) && keys.or_raw[c] > 0.001);
  D.KREN_all = unc.map(c => keys.or_capped[c] / keys.or_raw[c]);
  D.KREN = keys.or_capped.DEU / keys.or_raw.DEU; // the economy named in the spec, 6.471 / 4.114
  // Allocation keys, shares of the world pool outside China's domestic stack.
  const ok = Object.fromEntries(D.X35.map(c => [c, Math.sqrt(D.sci[c] * D.code[c])])), okt = sum(Object.values(ok));
  const located = sum(Object.values(keys.s_auto));
  const lc = g('loc_compute'), lo = g('loc_owner');
  D.KEYS = {
    s_auto: keys.s_auto,
    or_capped: keys.or_capped,
    s_rec: Object.fromEntries(D.X35.map(c => [c, keys.s_rec[c]])),
    alt_key: Object.fromEntries(D.X35.map(c => [c, keys.alt_raw[c] ?? keys.s_auto[c]])),
    outkey: Object.fromEntries(D.X35.map(c => [c, located * ok[c] / okt])),
    hub_unalloc: Object.fromEntries(D.X35.map(c => [c, keys.s_auto[c] / Math.sqrt(D.KREN)])),
    compute: Object.fromEntries(D.X35.map(c => [c, lc[c] ?? 0])),
    owner: Object.fromEntries(D.X35.map(c => [c, lo[c] ?? 0])),
  };
  D.CN_EXTRA = { compute: lc.CHN, owner: lo.CHN }; // China's share of the pool outside China, added to its own route
  D.rawKeys = keys;
  // Index reading K_c (E-3.1.0), fixed across scenarios.
  const sS = g('index_s_scale'), sUS = g('index_s_us');
  D.K = Object.fromEntries(C.map(c => [c, keys.s_rec[c] * sS / sUS]));
  // China's index coefficient depends on D and rho, so run() recomputes it (kChina). Base value kept here for reference only.
  D.K.CHN = null;
  D.kChinaParts = { west_bn: g('index_cn_west_spend_bn'), sUS, s_rec_term: keys.s_rec.CHN * sS / sUS };
  D.s_rec_china_note = `China's usage and revenue key share (${keys.s_rec.CHN}) equals s_CNw mid (${G.s_cnw.mid}). It enters K_CHN as the external term and the world pool as s_CNw. One figure is used in two places. It is never added twice`;
  // Lab internal output, mid. L_other split by notable models.
  const nmT = sum(C.map(c => D.nm[c]));
  D.labMid = Object.fromEntries(C.map(c => [c, (c === 'USA' ? g('lab_L_disc') : 0) + (G.lab_L.mid - g('lab_L_disc')) * D.nm[c] / nmT]));
  D.nmT = nmT;
  // Pool band (sigma, f), dependent and independent.
  const s = k => sg(G[k].low, G[k].high);
  const sigInd = Math.sqrt(s('S_usd') ** 2 + s('g_agentic') ** 2 + 0.25 * (s('eta') ** 2 + s('k_usd_per_hour') ** 2 + s('r_value_cost') ** 2 + s('w_usd_per_hour') ** 2));
  const sigDep = Math.sqrt(sigInd ** 2 + 0.5 * s('eta') * s('r_value_cost'));
  D.band = { sigma: sigDep, f: Math.exp(Z * sigDep), sigma_independent: sigInd, f_independent: Math.exp(Z * sigInd) };
  return D;
}

export function baseParams(D) {
  const G = D.G;
  return {
    q: G.q_us.value, aus: G.a_us.value, Wk: D.Wk, b: G.b.value, cn_a: G.cn_genai_user_share.value * G.cn_work_share_of_users.value,
    cn_hours: null, S: G.S_usd.mid, g: G.g_agentic.mid, eta: G.eta.mid, k: G.k_usd_per_hour.mid, r: G.r_value_cost.mid, w: G.w_usd_per_hour.mid,
    o: G.overlap_o.mid, D: G.cn_domestic_D.mid, rho: G.cn_rho.mid, cal: G.cn_cal.value, sCNw: G.s_cnw.mid,
    key: 's_auto', lab: 1, Amult: 1, cd: 'geo_base', mAB: 1, Pmult: 1, noA: false, fixed_m: null, hours_override: null,
  };
}

// ---------- the autonomous pool ----------
export function worldAutonomous(p, D) {
  const U = D.G.unit_hours.value;
  const HA = p.S * p.g * p.eta / p.k, HB = p.S * p.g * p.r / p.w;
  const ratio = Math.max(HA, HB) / Math.min(HA, HB), gate = D.G.route_gate_ratio.value;
  const gross = (ratio <= gate ? Math.sqrt(HA * HB) : Math.min(HA, HB) * Math.sqrt(gate)) / U;
  return { H_A: HA / U, H_B: HB / U, route_ratio: ratio, gate_pass: ratio <= gate, gross, A_W: gross * (1 - p.o) * p.Amult };
}
export function allocKeys(D) { return D.KEYS; }
// Share per unit of world pool. China's is its domestic plus external coefficient, (D x cal / rho) / S + s_CNw (lab output separate).
export function aShare(c, D, key = 's_auto') {
  const G = D.G;
  if (c === 'CHN') return G.cn_domestic_D.mid * G.cn_cal.value / G.cn_rho.mid / G.S_usd.mid + G.s_cnw.mid;
  return D.KEYS[key][c] * (1 - G.s_cnw.mid);
}
export function autonomousLab(c, p, D) { return p.lab * D.labMid[c]; }
export function autonomousMarket(c, p, D, AW) {
  if (c === 'CHN') {
    let mk = AW * (p.D * p.cal / p.rho / p.S + p.sCNw);
    if (D.CN_EXTRA[p.key]) mk += AW * (1 - p.sCNw) * D.CN_EXTRA[p.key];
    return mk;
  }
  return AW * (1 - p.sCNw) * D.KEYS[p.key][c];
}
export function autonomous(c, p, D, AW) {
  if (p.noA) return { market: 0, lab: 0, total: 0 };
  const market = autonomousMarket(c, p, D, AW), lab = autonomousLab(c, p, D);
  return { market, lab, total: market + lab };
}

// ---------- adoption, hours, P ----------
export function adoption(c, p, D) {
  if (c === 'USA') return p.aus;
  if (c === 'CHN') return p.cn_a;
  if (c === 'RUS') return D.G.ru_a.mid;
  if (D.CLS[c] === 'A') return D.off[c];
  return p.b * D.MS[c];
}
export function adoptionHigh(c, D) {
  if (c === 'CHN') return D.G.cn_a_high.value;
  if (c === 'RUS') return D.G.ru_a.high;
  return null;
}
export function hours(c, p, D) {
  if (p.hours_override && p.hours_override[c] != null) return { value: p.hours_override[c](p.Wk), source: 'national candidate (diagnostic)' };
  if (c === 'CHN' && p.cn_hours) return { value: p.cn_hours, source: 'scenario CN_hours_2000' };
  if (c === 'USA') return { value: D.G.us_hours_in_use.value, source: 'OECD 2025' };
  if (D.oecd[c] != null) return { value: D.oecd[c], source: 'OECD 2025' };
  if (c === 'CHN') return { value: D.G.cn_weekly_hours.value * p.Wk, source: 'NBS 48.3 weekly x Wk' };
  if (D.ilo[c] != null) return { value: D.ilo[c] * p.Wk, source: 'ILOSTAT weekly x Wk' };
  return { value: D.G.unit_hours.value, source: 'missing, 1,736 assumed (flag)' };
}
export function outputReading(c, form, P_AB, D) {
  const sAB = sum(D.AB.map(x => D.sci[x])), cAB = sum(D.AB.map(x => D.code[x]));
  const Os = P_AB * D.sci[c] / sAB, Oc = P_AB * D.code[c] / cAB;
  if (form === 'sci') return Os;
  if (form === 'code') return Oc;
  if (form === 'geo') return Math.sqrt(Os * Oc);
  return c === 'CHN' ? Os : Math.sqrt(Os * Oc); // geo_base and output_only: China uses science only (GitHub misses Gitee)
}
export function cdValue(c, p, D, P1, P_AB, S) {
  const [lo, hi] = [D.G.cd_clip.low, D.G.cd_clip.high];
  const form = p.cd;
  if (form === 'm1') return { P: P1, m: 1 };
  if (form === 'index') return { P: S, m: S / P1 };
  if (form === 'output_only') { const O = outputReading(c, form, P_AB, D); return { P: O, m: O / P1 }; }
  let m = clip(Math.sqrt(outputReading(c, form, P_AB, D) / P1), lo, hi);
  if (p.fixed_m) m = p.fixed_m[c];
  return { P: P1 * m, m };
}

// China's index coefficient from the scenario's D and rho (E-3.1.0 form).
export function kChina(p, D) {
  const k = D.kChinaParts;
  return (p.D / 1e9 / p.rho) / (k.west_bn * k.sUS) + k.s_rec_term;
}

// Pm guard. Class C and D values are always P1 x m with m clipped to [0.5, 2] (or the named reading). The base band then takes
// low = min(S, O, Pm) and high = max(P1 x high adoption factor, Pm), so low <= mid <= high holds by construction.
export const PM_GUARD = 'Class C and D band. low = min(S, O, mid). high = max(P at high adoption, mid). Factor m clipped to 0.5 to 2 under the geometric reading';

// ---------- one full recomputation ----------
export function run(pOverride, D) {
  const p = { ...baseParams(D), ...pOverride };
  const U = D.G.unit_hours.value, C = D.C;
  const tau = p.q / p.aus;
  const a = {}, hrs = {}, hsrc = {}, Hfte = {}, P1 = {};
  for (const c of C) {
    a[c] = adoption(c, p, D);
    const h = hours(c, p, D); hrs[c] = h.value; hsrc[c] = h.source;
    Hfte[c] = D.H[c] * hrs[c] / U;
    P1[c] = Hfte[c] * a[c] * tau;
  }
  const N_US = D.H.USA * p.q * hrs.USA / U;
  P1.USA = N_US;
  for (const c of D.AB) if (c !== 'USA') P1[c] *= p.mAB;
  const P_AB = sum(D.AB.map(c => P1[c]));
  const O = {}, S = {}, Pm = {}, m = {};
  const K = { ...D.K, CHN: kChina(p, D) };
  for (const c of C) {
    O[c] = outputReading(c, 'geo_base', P_AB, D);
    S[c] = N_US * K[c];
    if ('AB'.includes(D.CLS[c])) { Pm[c] = P1[c]; m[c] = 1; }
    else { const v = cdValue(c, p, D, P1[c], P_AB, S[c]); Pm[c] = v.P; m[c] = v.m; }
    Pm[c] *= p.Pmult;
  }
  const W = worldAutonomous(p, D);
  const A = {}, Amk = {}, Alab = {}, T = {}, p100 = {}, pP = {}, pA = {};
  for (const c of C) {
    const x = autonomous(c, p, D, W.A_W);
    A[c] = x.total; Amk[c] = x.market; Alab[c] = x.lab;
    T[c] = Pm[c] + A[c];
    p100[c] = 100 * T[c] / Hfte[c]; pP[c] = 100 * Pm[c] / Hfte[c]; pA[c] = 100 * A[c] / Hfte[c];
  }
  const order = (pool, v) => { const s = [...pool].sort((x, y) => v[y] - v[x]); return Object.fromEntries(s.map((c, i) => [c, i + 1])); };
  // Mass record. The pool outside China is split into located market terms, China's external share and the unlocated rest.
  const poolExCn = p.noA ? 0 : W.A_W * (1 - p.sCNw);
  const cnDomestic = p.noA ? 0 : W.A_W * (p.D * p.cal / p.rho / p.S + p.sCNw);
  const mass = {
    key: p.key, pool_ex_china: poolExCn, located_market: sum(D.X35.map(c => Amk[c])),
    china_external: p.noA ? 0 : Amk.CHN - cnDomestic, china_own_route: cnDomestic,
    lab_total: sum(C.map(c => Alab[c])), lab_expected: p.noA ? 0 : p.lab * D.G.lab_L.mid,
  };
  return {
    p, tau, N_US, P_AB, W, K_CHN: K.CHN, mass, a, hours: hrs, hours_source: hsrc, Hfte, P1, O, S, Pm, m, A, Amk, Alab, T, p100, pP, pA,
    rank24: order(D.AB, T), rank24p: order(D.AB, p100), place36: order(C, T), place36p: order(C, p100),
    sum24: sum(D.AB.map(c => T[c])), sum36: sum(C.map(c => T[c])), A36: sum(C.map(c => A[c])), A24: sum(D.AB.map(c => A[c])),
  };
}

// ---------- named scenarios ----------
export function scenarioDefs(D) {
  const G = D.G, F = D.band.f;
  const q4 = { q: G.q_us_q4.value, aus: G.a_us_q4.value };
  const SC = {
    base: {}, cd_m1: { cd: 'm1' }, cd_output_only: { cd: 'output_only' }, cd_index: { cd: 'index' },
    cd_form_sci: { cd: 'sci' }, cd_form_code: { cd: 'code' }, cd_form_geo: { cd: 'geo' },
    CN_a_floor: { cn_a: G.cn_a_floor.value }, CN_a_high: { cn_a: G.cn_a_high.value }, CN_hours_2000: { cn_hours: 2000 },
    CN_a_floor_hours_2000: { cn_a: G.cn_a_floor.value, cn_hours: 2000 }, CN_rho_01: { rho: G.cn_rho.high }, CN_rho_05_D8: { rho: G.cn_rho.low, D: G.cn_domestic_D.low },
    alloc_alt: { key: 'alt_key' }, alloc_output_key: { key: 'outkey' }, alloc_or_capped: { key: 'or_capped' }, alloc_s_rec: { key: 's_rec' },
    alloc_hub_unallocated: { key: 'hub_unalloc' }, loc_compute: { key: 'compute' }, loc_owner: { key: 'owner' },
    no_A: { noA: true }, no_lab: { lab: 0 }, o_02: { o: G.overlap_o.low }, o_05: { o: G.overlap_o.high },
    dec_run_rate: { Amult: G.dec_run_rate_multiplier.value }, A_low: { Amult: 1 / F }, A_high: { Amult: F },
    new_work: { Pmult: 1 / (1 - G.new_work_share.value) }, t_q4: q4, b_strict: { b: G.b_strict.value },
    Wk_44: { Wk: 44 }, Wk_48: { Wk: 48 }, m_half: { mAB: G.m_band.low }, m_double: { mAB: G.m_band.high },
  };
  const FIX = {
    CN_a_floor_fixed_m: { cn_a: G.cn_a_floor.value }, CN_hours_2000_fixed_m: { cn_hours: 2000 },
    CN_a_floor_hours_2000_fixed_m: { cn_a: G.cn_a_floor.value, cn_hours: 2000 }, CN_a_high_fixed_m: { cn_a: G.cn_a_high.value }, t_q4_fixed_m: q4,
  };
  return { SC, FIX };
}

export function runAll(D) {
  const { SC, FIX } = scenarioDefs(D);
  const R = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, run(v, D)]));
  const fm = R.base.m;
  const RF = Object.fromEntries(Object.entries(FIX).map(([k, v]) => [k, run({ ...v, fixed_m: fm }, D)]));
  return { SC, FIX, R, RF };
}

// ---------- base bands ----------
export function bands(D, base) {
  const G = D.G, F = D.band.f, AW = base.W.A_W, lo = AW / F, hi = AW * F;
  const labS = [G.lab_L.low / G.lab_L.mid, 1, G.lab_L.high / G.lab_L.mid];
  const BAND4 = ['s_auto', 'or_capped', 's_rec', 'alt_key'];
  const out = {};
  const ratio = i => { const Dv = [G.cn_domestic_D.low, G.cn_domestic_D.mid, G.cn_domestic_D.high][i], rho = [G.cn_rho.low, G.cn_rho.mid, G.cn_rho.high][i]; return Dv * G.cn_cal.value / rho / G.S_usd.mid; };
  const sC = [G.s_cnw.low, G.s_cnw.mid, G.s_cnw.high];
  const cap = G.v9_multiplier.value * G.cn_chip_share.value;
  for (const c of D.C) {
    const lab = labS.map(s => s * D.labMid[c]);
    let mk;
    if (c === 'CHN') mk = [lo * (ratio(0) + sC[0]), AW * (ratio(1) + sC[1]), hi * (ratio(2) + sC[2])];
    else {
      const ks = BAND4.map(k => D.KEYS[k][c]);
      mk = [lo * (1 - sC[1]) * Math.min(...ks), AW * (1 - sC[1]) * D.KEYS.s_auto[c], hi * (1 - sC[1]) * Math.max(...ks)];
    }
    const A = mk.map((v, i) => v + lab[i]);
    let P;
    const P1 = base.P1[c];
    if (c === 'USA') P = [D.H.USA * G.q_us_q4.value * base.hours.USA / G.unit_hours.value, P1, P1];
    else if ('AB'.includes(D.CLS[c])) P = [G.m_band.low * P1, P1, G.m_band.high * P1];
    else {
      const aHi = adoptionHigh(c, D);
      const highFactor = aHi != null ? aHi / base.a[c] : D.G.class_b_adoption_band.high;
      P = [Math.min(base.S[c], base.O[c], base.Pm[c]), base.Pm[c], Math.max(P1 * highFactor, base.Pm[c])];
    }
    out[c] = { P, A, Amk: mk, Alab: lab, T: P.map((v, i) => v + A[i]) };
    if (c === 'CHN') out[c].A_chipcap_high = hi * (cap / (1 - cap)) + lab[2];
  }
  return { rows: out, pool: { low: lo, mid: AW, high: hi } };
}

// ---------- spans over the 34 ----------
export function spans(D, R) {
  const names = Object.keys(R), sp = (f, c) => { const v = names.map(n => f(R[n])[c]).filter(x => x != null); return [Math.min(...v), Math.max(...v)]; };
  const out = {};
  for (const c of D.C) out[c] = {
    rank24_span: 'AB'.includes(D.CLS[c]) ? sp(r => r.rank24, c) : null,
    rank24_per100_span: 'AB'.includes(D.CLS[c]) ? sp(r => r.rank24p, c) : null,
    place36_scenario_span: sp(r => r.place36, c),
  };
  return out;
}

// ---------- mass accounting (section 3.5) ----------
export function massAccounting(D) {
  const K = D.KEYS, X = D.X35, raw = D.rawKeys;
  const located = k => sum(X.map(c => K[k][c]));
  const sAuto = located('s_auto');
  const rawSum36 = sum(D.C.map(c => raw.or_raw[c]));
  const pre = Object.fromEntries(X.map(c => [c, raw.or_capped[c] / D.KREN]));
  const capped = X.filter(c => raw.or_raw[c] - pre[c] > 0.001);
  const removed = sum(capped.map(c => raw.or_raw[c] - pre[c]));
  const altLocated = sum(X.filter(c => raw.alt_raw[c] != null).map(c => raw.alt_raw[c]));
  const hubRow = (1 - sAuto) / Math.sqrt(D.KREN);
  const rows = {
    s_auto: { located: sAuto, residual: 1 - sAuto, note: 'rest of world' },
    or_capped: { located: located('or_capped'), residual: 1 - located('or_capped'), note: 'rest of world' },
    s_rec: { located: located('s_rec'), residual: 1 - located('s_rec'), note: `rest of world ${(1 - located('s_rec') - raw.s_rec.CHN).toFixed(4)}, China ${raw.s_rec.CHN.toFixed(4)} counted through s_CNw. ${D.s_rec_china_note}` },
    alt_key: { located: altLocated, residual: 1 - altLocated, note: 'other economies and unresolved routing. Russia, Ethiopia and China are null. In alloc_alt Russia and Ethiopia keep their base share', located_in_row: located('alt_key') },
    outkey: { located: located('outkey'), residual: 1 - located('outkey'), note: 'set equal to the base residual' },
    hub_unalloc: { located: located('hub_unalloc'), residual: 1 - located('hub_unalloc'), note: `rest of world ${hubRow.toFixed(4)}, removed hub mass left unlocated ${(1 - located('hub_unalloc') - hubRow).toFixed(4)}` },
    compute: { located: located('compute'), residual: 1 - located('compute'), note: `China ${D.CN_EXTRA.compute} (added to China), other ${(1 - located('compute') - D.CN_EXTRA.compute).toFixed(3)}` },
    owner: { located: located('owner'), residual: 1 - located('owner'), note: `China ${D.CN_EXTRA.owner} (added to China), other ${(1 - located('owner') - D.CN_EXTRA.owner).toFixed(3)}` },
  };
  return {
    rows,
    hub: {
      raw_sum_36_pct: 100 * rawSum36, raw_rest_of_world_pct: 100 * (1 - rawSum36),
      renormalisation_factor: D.KREN, factor_range_uncapped: [Math.min(...D.KREN_all), Math.max(...D.KREN_all)],
      capped_economies: capped.map(c => ({ iso3: c, raw_pct: 100 * raw.or_raw[c], pre_renormalisation_pct: 100 * pre[c], after_renormalisation_pct: 100 * raw.or_capped[c] })),
      removed_mass_pts: 100 * removed,
    },
    us_share: Object.fromEntries(Object.keys(K).map(k => [k, K[k].USA])),
  };
}

// ---------- quadrant (section 6) ----------
// Adoption band per economy [low, mid, high]. Russia's low is b x Microsoft (fix pass, B1).
export function adoptionBand(c, D, base) {
  const G = D.G, a = base.a[c];
  if (c === 'USA') return [G.a_us_q4.value, a, a];
  if (D.CLS[c] === 'A') return [Math.min(a, G.b.value * D.MS[c]), a, Math.max(a, G.b.value * D.MS[c])];
  if (c === 'CHN') return [G.cn_a_floor.value, a, G.cn_a_high.value];
  if (c === 'RUS') return [G.b.value * D.MS.RUS, a, G.ru_a.high];
  return [G.class_b_adoption_band.low * a, a, G.class_b_adoption_band.high * a];
}

export function quadrant(D, R, bandRows) {
  const b = R.base, AB = D.AB;
  const mx = median(AB.map(c => b.a[c])), my = median(AB.map(c => b.pA[c]));
  const band = {};
  for (const c of AB) { const ab = adoptionBand(c, D, b); band[c] = [ab[0], ab[2]]; }
  const hollowX = AB.filter(c => band[c].some(v => { const vals = AB.map(x => (x === c ? v : b.a[x])); return (v >= median(vals)) !== (b.a[c] >= mx); }));
  const Ykeys = ['alloc_alt', 'alloc_output_key', 'alloc_or_capped', 'alloc_s_rec', 'alloc_hub_unallocated'];
  const hollowY = new Set(), hollowYByKey = {};
  for (const k of Ykeys) {
    const r = R[k], m_ = median(AB.map(c => r.pA[c]));
    hollowYByKey[k] = AB.filter(c => (r.pA[c] >= m_) !== (b.pA[c] >= my));
    hollowYByKey[k].forEach(c => hollowY.add(c));
  }
  const pts = {};
  for (const c of D.C) {
    const isAB = AB.includes(c);
    const ab = adoptionBand(c, D, b);
    const yb = [bandRows[c].A[0], bandRows[c].A[2]].map(v => 100 * v / b.Hfte[c]);
    pts[c] = {
      x: b.a[c], x_pct: 100 * b.a[c], x_low_pct: ab[0] == null ? null : 100 * ab[0], x_high_pct: ab[2] == null ? null : 100 * ab[2],
      y: b.pA[c], y_low: yb[0], y_high: yb[1], perP100: b.pP[c],
      side: `${b.a[c] >= mx ? 'x_high' : 'x_low'}_${b.pA[c] >= my ? 'y_high' : 'y_low'}`,
      hollow_x: isAB ? hollowX.includes(c) : true, hollow_y: isAB ? hollowY.has(c) : true,
      tag: isAB ? null : (D.CLS[c] === 'D' ? 'no national adoption data' : 'range'),
    };
  }
  const union = new Set([...hollowX, ...hollowY]);
  return {
    median_x: mx, median_y: my, hollow_x: hollowX, hollow_y: [...hollowY], hollow_union: [...union], cornerLabels: false, points: pts, solid: AB.filter(c => !union.has(c)),
    hollow_x_members: hollowX.map(c => ({ iso3: c, band_pct: band[c].map(v => 100 * v) })), hollow_y_by_key: hollowYByKey,
  };
}

// ---------- holdout C1 to C5 (section 2) ----------
export function holdout(D, base, gdp = D.gdp) {
  const AB = D.AB, CD = D.CD, P = base.P1, US = base.T.USA;
  const gpw = Object.fromEntries(D.C.filter(c => gdp[c] != null).map(c => [c, gdp[c] * 1e9 / D.H[c]]));
  const e = Object.fromEntries(D.C.map(c => [c, Math.log(base.O[c] / P[c])]));
  const mid = (c, Oc) => P[c] * clip(Math.sqrt(Oc / P[c]), 0.5, 2);
  // C1
  const forms = ['sci', 'code', 'geo'];
  const c1 = {};
  for (const c of CD) {
    const v = Object.fromEntries(forms.map(f => [f, mid(c, outputReading(c, f, base.P_AB, D))]));
    c1[c] = { spread: Math.max(...Object.values(v)) / Math.min(...Object.values(v)), ratio_to_us: Object.fromEntries(forms.map(f => [f, (v[f] + base.A[c]) / US])) };
  }
  const orderSame = c => new Set(forms.map(f => c1[c].ratio_to_us[f] > 1)).size === 1;
  const C1 = { forms, by_economy: c1, china_order_same: orderSame('CHN'), india_order_same: orderSame('IND'), over_1_5x: CD.filter(c => c1[c].spread > 1.5) };
  C1.pass = C1.china_order_same && C1.india_order_same && C1.over_1_5x.length === 0;
  // C2
  const Gs = AB.filter(c => gpw[c] != null).sort((x, y) => gpw[x] - gpw[y]);
  const ho = Gs.slice(0, 6), tr = Gs.slice(6);
  const f2 = ols(tr.map(c => Math.log(gpw[c])), tr.map(c => e[c])), cm = mean(tr.map(c => e[c]));
  const errS = Math.exp(median(ho.map(c => Math.abs(e[c] - (f2.a + f2.b * Math.log(gpw[c])))))), errC = Math.exp(median(ho.map(c => Math.abs(e[c] - cm))));
  const C2 = { n_ab_with_gdp: Gs.length, held_out: ho, slope: f2.b, err_slope: errS, err_const: errC, pass: errS < errC && errS < 1.5 };
  // C3
  const f3 = ols(Gs.map(c => Math.log(gpw[c])), Gs.map(c => e[c]));
  const res = Gs.map(c => e[c] - (f3.a + f3.b * Math.log(gpw[c]))), lx = Gs.map(c => Math.log(gpw[c])), mlx = mean(lx);
  const se = Math.sqrt(sum(res.map(r => r * r)) / (Gs.length - 2) / sum(lx.map(x => (x - mlx) ** 2)));
  const cdg = CD.filter(c => gpw[c] != null);
  const mp = mean(cdg.map(c => f3.a + f3.b * Math.log(gpw[c]))), ma = mean(cdg.map(c => e[c])), mab = mean(Gs.map(c => e[c]));
  const C3 = { slope: f3.b, se, economies: cdg, mean_pred: mp, mean_actual: ma, share: mp / ma, share_vs_ab_mean: (mp - mab) / (ma - mab), pass: mp / ma <= 0.25 };
  C3.verdict = C3.share >= 0.75 ? 'gap is what the slope predicts' : C3.share <= 0.25 ? 'output reading carries its own signal' : 'unresolved';
  C3.pass_flag = C3.pass;
  // C4
  const mv = Object.fromEntries(AB.map(c => [c, Math.sqrt(base.O[c] / P[c])]));
  const moves = AB.filter(c => Math.abs(Math.log(mv[c])) > Math.log(1.25));
  const p4 = Object.fromEntries(AB.map(c => [c, 100 * (P[c] * (c === 'USA' ? 1 : mv[c]) + base.A[c]) / base.Hfte[c]]));
  const C4 = { moves_over_1_25x: moves, top5_per100: [...AB].sort((x, y) => p4[y] - p4[x]).slice(0, 5), diagnostic: true };
  // C5
  const errs = AB.map(c => {
    const Rr = AB.filter(x => x !== c), PA = sum(Rr.map(x => P[x]));
    const os = PA * D.sci[c] / sum(Rr.map(x => D.sci[x])), oc = PA * D.code[c] / sum(Rr.map(x => D.code[x]));
    return Math.abs(Math.log(Math.sqrt(os * oc) / P[c]));
  });
  const C5 = { median: Math.exp(median(errs)), max: Math.exp(Math.max(...errs)), over_3x: errs.filter(x => x > Math.log(3)).length, pass: median(errs) <= Math.log(2) };
  return { C1, C2, C3, C4, C5, gdp_rows: Object.keys(gpw).length };
}

// ---------- validation V1 to V9 ----------
export function validation(D, base) {
  const X = D.X35, AB = D.AB, s = D.KEYS.s_auto, H = base.Hfte;
  const pick = (keys, f) => Object.fromEntries(keys.map(c => [c, f(c)]));
  const V = {};
  V.V1 = { value: spearman(pick(X, c => s[c]), pick(X, c => D.sci[c])), gate: 0.75 };
  V.V2 = { value: spearman(pick(AB, c => s[c]), pick(AB, c => D.sci[c])), gate: 0.6 };
  V.V3 = { value: spearman(pick(X, c => s[c]), pick(X, c => D.code[c])), gate: 0.75 };
  V.V4 = { value: spearman(pick(AB, c => s[c]), pick(AB, c => D.code[c])), gate: 0.6 };
  V.V5 = { value: spearman(pick(AB, c => s[c] / H[c]), pick(AB, c => D.sci[c] / H[c])), gate: 0.4 };
  const lr = key => { const t1 = sum(X.map(c => s[c])), t2 = sum(X.map(c => key[c])); return Math.exp(median(X.map(c => Math.abs(Math.log((s[c] / t1) / (key[c] / t2)))))); };
  V.V6 = { value: { science: lr(D.sci), code: lr(D.code) }, gate: 2.5 };
  const usShare = key => key.USA / sum(X.map(c => key[c]));
  V.V7 = { value: { s_auto: usShare(s), science: usShare(D.sci), code: usShare(D.code) }, flag_above: 2.5 };
  V.V7.ratios = { science: V.V7.value.s_auto / V.V7.value.science, code: V.V7.value.s_auto / V.V7.value.code };
  const wf = X.filter(c => D.wf[c] != null);
  V.V8 = { value: spearman(pick(wf, c => s[c] / H[c]), pick(wf, c => D.wf[c])), n: wf.length, gate: 0 };
  const p = base.p, r = p.D * p.cal / p.rho / p.S;
  const cnShare = (r + p.sCNw) / (1 + r);
  V.V9 = { value: cnShare, chip_share: D.G.cn_chip_share.value, ratio: cnShare / D.G.cn_chip_share.value, band: [0.5, 2.5] };
  for (const k of ['V1', 'V2', 'V3', 'V4', 'V5']) V[k].pass = V[k].value >= V[k].gate;
  V.V6.pass = V.V6.value.science <= 2.5 && V.V6.value.code <= 2.5;
  V.V7.flag = V.V7.ratios.science > 2.5 || V.V7.ratios.code > 2.5;
  V.V8.pass = V.V8.value > 0;
  V.V9.pass = V.V9.ratio >= 0.5 && V.V9.ratio <= 2.5;
  return V;
}

// ---------- transfer and adoption tests ----------
export function transferTest(D, base) {
  const G = D.G, tau = base.tau, Hk = base.Hfte.KOR, Pk = base.P1.KOR;
  const reg = G.korea_regular_use.value, any = G.korea_any_work_use.value, sv = G.korea_saving_prev_week_users.value;
  const pred = any * tau;
  const usFreq = G.us_prev_week_use.value / G.us_any_work_use.value;
  return {
    korea: {
      predicted_saving_all_workers: pred, observed_low: reg * sv, observed_high: any * sv,
      envelope: [reg * sv / pred, any * sv / pred], survey_bar: [Hk * sv * reg, Hk * sv * any], P_KOR: Pk,
      KOR_us_freq: usFreq * any * sv / pred, us_freq_ratio: usFreq,
      prev_week_use: G.korea_prev_week_use.value, prev_week_status: 'unresolved, the BOK primary PDF is not yet read',
      press_all_worker_saving: G.korea_saving_all_workers ? G.korea_saving_all_workers.value : null,
      press_implied_user_share: G.korea_saving_all_workers ? G.korea_saving_all_workers.value / sv : null,
      label: 'conditional envelope. Assumes regular use is a subset of previous week use',
    },
    japan: 'different outcome (subjective productivity over AI of all kinds). Left out of the comparison',
    denmark: { humlum: G.denmark_humlum_saving.value, reference: G.denmark_us_reference_saving.value, ratio: G.denmark_humlum_saving.value / G.denmark_us_reference_saving.value, flag: '11 exposed occupations, 2023 to 2024', verification: 'unverified, relayed through secondary research notes' },
    m_band: [G.m_band.low, G.m_band.high],
  };
}
export function adoptionTest(D) {
  const cal = ['DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'POL', 'BEL', 'IRL', 'NOR', 'TUR', 'USA'], held = ['CAN', 'CHE', 'KOR'];
  const act = c => (c === 'USA' ? D.G.a_us.value : D.off[c]);
  const lr = c => Math.log(act(c) / D.MS[c]);
  const b = Math.exp(mean(cal.map(lr)));
  const loo = cal.map(c => { const bl = Math.exp(mean(cal.filter(x => x !== c).map(lr))); const pr = bl * D.MS[c]; return { iso3: c, actual: act(c), predicted: pr, factor_error: Math.max(pr, act(c)) / Math.min(pr, act(c)) }; });
  const ho = held.map(c => { const pr = b * D.MS[c]; return { iso3: c, actual: act(c), predicted: pr, factor_error: Math.max(pr, act(c)) / Math.min(pr, act(c)) }; });
  const cells14 = D.C.filter(c => D.CLS[c] === 'A');
  const b14 = Math.exp(mean(cells14.map(lr)));
  return { b_geomean: b, b_geomean14: b14, b_geomean14_cells: cells14, b_frozen: D.G.b.value, b_gap_pct: 100 * (D.G.b.value / b14 - 1), leave_one_out: loo, median_factor: median(loo.map(r => r.factor_error)), held_out: ho, held_out_median: median(ho.map(r => r.factor_error)) };
}

// ---------- claims (section 8) ----------
const near = (x, t, tol) => Math.abs(x - t) <= tol;
const minOver = (R, f, skip = []) => Math.min(...Object.entries(R).filter(([k]) => !skip.includes(k)).map(([k, r]) => f(r, k)));
const others = (r, pool, ex, v = 'T') => Math.max(...pool.filter(c => !ex.includes(c)).map(c => r[v][c]));
const nth = (vals, n) => [...vals].sort((a, b) => b - a)[n - 1];
export const SCENARIO_NOTE = '34 scenarios, one assumption changed at a time.';
// Evidence classes. A claim prints only when its check passes and its evidence is supported.
// sourced: every input it rests on carries verification "verified". model: a statement about the model, printed with the basis line.
// method: a statement of what the method does. pending: evidence not established, never printed until it is.
export function claimDefs() {
  const all = (fn, margin) => ({ scope: 'all34', fn, margin });
  return {
    kept: [
      { id: 1, scope: 'sourced', inputs: ['unit_hours', 'oecd_average_hours_raw'], text: 'One AI employee is 1,736 hours of work in a year. That is the OECD average for a worker in 2025.', check: (D) => D.G.unit_hours.value === 1736 && Math.round(D.G.oecd_average_hours_raw.value) === 1736 },
      { id: 2, scope: 'sourced', inputs: ['q_us'], population_note: 'Survey covers employed US adults aged 18 to 64. Carrying it to all workers is a model assumption', text: "In the St. Louis Fed's survey, employed US adults aged 18 to 64 said generative AI saved 2.2% of their work hours in the second quarter of 2026.", check: (D) => (100 * D.G.q_us.value).toFixed(1) === '2.2' },
      { id: 3, scope: 'sourced', inputs: ['a_us'], population_note: 'Survey covers employed US adults aged 18 to 64. Carrying it to all workers is a model assumption', text: '45% of employed US adults aged 18 to 64 said they use generative AI for their job in the same survey and quarter.', check: (D) => Math.round(100 * D.G.a_us.value) === 45 },
      { id: 4, scope: 'sourced', inputs: ['korea_any_work_use', 'korea_respondents'], text: 'In Korea, 66.5% of workers use generative AI for work. The Bank of Korea asked 16,342 of them.', check: (D) => D.G.korea_any_work_use.value === 0.665 && D.G.korea_respondents.value === 16342 },
      { id: 5, scope: 'sourced', inputs: ['anthropic_agents_concurrent', 'anthropic_employees'], text: 'Anthropic ran about 43,000 agents at once in October 2026. It had about 5,300 employees that October.', check: (D) => D.G.anthropic_agents_concurrent.value === 43000 && D.G.anthropic_employees.value === 5300 },
      { id: 6, scope: 'sourced', inputs: ['openai_agent_workdays_per_human_workday'], text: "OpenAI's research teams used 3.1 agent workdays for every human workday in August 2026.", check: (D) => D.G.openai_agent_workdays_per_human_workday.value === 3.1 },
      { id: 7, scope: 'sourced', inputs: ['openrouter_us_served_share', 'openrouter_us_requester_share'], text: 'On OpenRouter, 91% of spend runs on servers in the US. 60% of it comes from requests made in the US.', check: (D) => Math.round(100 * D.G.openrouter_us_served_share.value) === 91 && Math.round(100 * D.G.openrouter_us_requester_share.value) === 60 },
      { id: 8, scope: 'sourced', evidence: 'pending', text: 'Nobody publishes how much work AI agents finish in each country. I convert what is spent on them into hours.', suggested_text: 'None of the sources I use measures how much work AI agents finish in each country. I convert what is spent on them into hours.', check: () => true },
      { id: 9, ...all((r) => r.rank24.USA === 1, (R, D) => minOver(R, r => r.T.USA / others(r, D.AB, ['USA']) - 1)), text: 'The US is first of the 24 economies I can estimate in every scenario I ran.' },
      { id: 10, scope: 'base', text: 'In the base calculation South Korea is second of the 24.', check: (D, B) => B.base.rank24.KOR === 2, margin: (D, B) => B.base.T.KOR / others(B.base, D.AB, ['USA', 'KOR']) - 1 },
      { id: 11, ...all((r) => r.place36.CHN <= 3 && r.place36.USA <= 3, (R, D) => minOver(R, r => Math.min(r.T.USA, r.T.CHN) / nth(D.C.map(c => r.T[c]), 4) - 1)), text: 'China and the US are both in the top three of the 36 in every scenario I ran.' },
      { id: 12, ...all((r) => r.place36.CHN === 1 || r.place36.USA === 1, (R, D) => minOver(R, r => Math.max(r.T.USA, r.T.CHN) / others(r, D.C, ['USA', 'CHN']) - 1)), text: 'In every scenario I ran, the largest of the 36 is China or the US.', extra: (D, B) => ({ india_sentence: `India at the top of its range (${(B.band.IND.T[2] / 1e6).toFixed(1)} million) would be above China's scenario value (${(B.base.T.CHN / 1e6).toFixed(1)} million). No named scenario reaches that case.` }) },
      { id: 13, ...all((r) => r.p100.USA > r.p100.CHN, (R) => minOver(R, r => r.p100.USA / r.p100.CHN - 1)), text: 'Per worker, the US is ahead of China in every scenario I ran.' },
      { id: 14, ...all((r, D) => { const m = median(D.AB.map(c => r.p100[c])); return D.CD.every(c => r.p100[c] < m); }, (R, D) => minOver(R, r => 1 - Math.max(...D.CD.map(c => r.p100[c])) / median(D.AB.map(c => r.p100[c])))), text: 'Per worker, each of the 12 range economies is below the median of the 24 in every scenario I ran.' },
      { id: 15, scope: 'all34', skip: ['no_A'], fn: (r, D) => D.C.filter(c => c !== 'USA' && c !== 'CHN').every(c => r.A.USA > r.A[c]), margin: (R, D) => minOver(R, r => r.A.USA / others(r, D.C, ['USA', 'CHN'], 'A') - 1, ['no_A']), text: 'Outside China, the US has the largest autonomous figure in every scenario I ran that has an agent term.' },
      { id: 16, ...all((r) => r.A24 / r.sum24 < 1 / 6, (R) => minOver(R, r => 1 / 6 - r.A24 / r.sum24)), text: 'Agents working on their own are under a sixth of the total for the 24 economies I can estimate in every scenario I ran.' },
      { id: 17, scope: 'model', text: 'In my base calculation the US has about 4.2 million AI employees, 2.4 for every 100 full time workers.', check: (D, B) => (B.base.T.USA / 1e6).toFixed(1) === '4.2' && B.base.p100.USA.toFixed(1) === '2.4' },
      { id: 18, scope: 'model', text: 'The 24 economies I can estimate add up to about 11 million AI employees.', check: (D, B) => Math.round(B.base.sum24 / 1e6) === 11 },
      { id: 19, scope: 'model', text: 'In the base calculation the US is four times the size of the next estimate, South Korea.', check: (D, B) => B.base.rank24.KOR === 2 && Math.round(B.base.T.USA / B.base.T.KOR) === 4 },
      { id: 20, scope: 'model', text: "China's range runs from 2.2 million to 16 million. The US estimate is 4.2 million.", check: (D, B) => (B.band.CHN.T[0] / 1e6).toFixed(1) === '2.2' && Math.round(B.band.CHN.T[2] / 1e6) === 16 && (B.base.T.USA / 1e6).toFixed(1) === '4.2' },
      { id: 21, scope: 'model', text: "India's range runs from 0.45 million to 8.3 million.", check: (D, B) => (B.band.IND.T[0] / 1e6).toFixed(2) === '0.45' && (B.band.IND.T[2] / 1e6).toFixed(1) === '8.3' },
      { id: 22, scope: 'model', text: 'In the base calculation Singapore, the UAE and South Korea lead per worker. They are too close to put in order.', check: (D, B) => { const t = [...D.AB].sort((x, y) => B.base.p100[y] - B.base.p100[x]).slice(0, 3); const v = t.map(c => B.base.p100[c]); return TIE_GROUP.every(c => t.includes(c)) && Math.max(...v) / Math.min(...v) < 1.1; } },
      { id: 23, scope: 'model', text: 'In the base calculation about 0.6 million of the 11 million are agents working on their own.', check: (D, B) => (B.base.A24 / 1e6).toFixed(1) === '0.6' && Math.round(B.base.sum24 / 1e6) === 11 },
      { id: 24, scope: 'method', text: 'Factory robots are not counted.', check: (D, B) => B.countries.every(c => c.K === null) },
      { id: 25, scope: 'method', text: 'The figure counts hours of work. It says nothing about jobs lost.', check: () => true },
      { id: 26, scope: 'sourced', evidence: 'pending', text: 'Savings are what workers report. Nobody audited them.', suggested_text: 'Savings are what workers report in the surveys I use. Those surveys do not audit them.', check: () => true },
      { id: 27, scope: 'sourced', evidence: 'pending', inputs: ['dec_run_rate_multiplier'], text: 'The agent figure uses calendar 2026 spend. By December the pace was about twice the yearly average.', suggested_text: 'For this calculation, I assume average spending across 2026 was about half the December run rate.', check: (D) => D.G.dec_run_rate_multiplier.value === 2 },
    ],
    retired: [
      { id: 'R1', reason: 'false over the set', text: 'Per worker, the same five lead in every run', expect: ['t_q4', 'm_double'], fn: (r, D, B) => { const top = R => new Set([...D.AB].sort((x, y) => R.p100[y] - R.p100[x]).slice(0, 5)); const b = top(B.base), t = top(r); return [...b].every(c => t.has(c)); } },
      { id: 'R2', reason: 'false over the set', text: 'The Netherlands is fourth and the US fifth in every run', expect: ['t_q4', 'm_half', 'm_double', 'loc_compute', 'loc_owner'], fn: (r) => r.rank24p.NLD === 4 && r.rank24p.USA === 5 },
      { id: 'R3', reason: 'false at the range ends', text: "China's highest value is 1.5 per 100. The lowest US value is 1.6", expect: ['range ends'], bandFn: (B) => 100 * B.band.CHN.T[2] / B.base.Hfte.CHN < 100 * B.band.USA.T[0] / B.base.Hfte.USA },
      { id: 'R4', reason: 'replaced by claim 9', text: 'The US stays first of the 24 even with the US at the bottom of its range, as an every run claim', expect: [], fn: (r, D, B) => B.band.USA.T[0] > others(r, D.AB, ['USA']), note: 'Holds over the set. Retired as a duplicate of claim 9, the 4x lead is tested separately as R4b' },
      { id: 'R4b', reason: 'false over the set', text: 'The US is four times the next of the 24 in every run', expect: ['m_double', 't_q4', 'no_A', 'A_low', 'alloc_output_key'], fn: (r, D) => r.T.USA / others(r, D.AB, ['USA']) >= 4 },
      { id: 'R5', reason: 'wording', text: 'It could place anywhere from {best} to {worst}', expect: [], wording: 'old span held other economies at mid. Replaced by the scenario span' },
      { id: 'R6', reason: 'false over the set', text: "The middle of China's range is above the US", expect: ['cd_index'], fn: (r) => r.T.CHN > r.T.USA },
      { id: 'R7', reason: 'false over the set', text: "India's middle value and the US, read as level", expect: null, fn: (r) => near(r.T.IND / r.T.USA, 1, 0.1), note: 'India is above the US in most scenarios' },
      { id: 'R8', reason: 'wording', text: 'About 3% of the total and 27 million AI employees as headlines', expect: [], wording: 'depends on the conditional 36 sum. Replaced by claims 16, 18 and 23' },
      { id: 'R9', reason: 'false over the set', text: '43% of that autonomous work sits in the US', expect: ['base'], fn: (r) => near(r.A.USA / r.A24, 0.43, 0.02), note: '43% of the 36, 60% of the 24' },
      { id: 'R10', reason: 'false over the set', text: 'In my model the US has 385,000 autonomous AI employees and China has 200,000, as a lead', expect: ['CN_rho_01', 'alloc_output_key'], fn: (r, D, B, k) => k === 'no_A' || r.A.USA > r.A.CHN },
    ],
  };
}

export function claimEvidence(c, D) {
  if (c.evidence === 'pending') return { status: 'pending', inputs: (c.inputs || []).map(k => ({ input: k, verification: D.G[k].verification.status })) };
  if (c.scope === 'all34' || c.scope === 'model' || c.scope === 'base') return { status: 'model_conditional', requires_basis_line: true };
  if (c.scope === 'method') return { status: 'method_statement' };
  const ins = (c.inputs || []).map(k => ({ input: k, verification: D.G[k].verification.status }));
  return { status: ins.length && ins.every(i => i.verification === 'verified') ? 'supported' : 'pending', inputs: ins };
}

export function claimTest(D, B) {
  const defs = claimDefs(), names = Object.keys(B.R);
  const kept = [], removed = [];
  for (const c of defs.kept) {
    let failing = [];
    if (c.scope === 'all34') failing = names.filter(k => !(c.skip || []).includes(k) && !c.fn(B.R[k], D, B, k));
    else if (!c.check(D, B)) failing = [c.scope];
    const checkPass = failing.length === 0;
    const ev = claimEvidence(c, D);
    const rec = {
      id: c.id, text: c.text, scope: c.scope,
      holds_over_full_set: c.scope === 'all34' ? checkPass : null,
      check_pass: checkPass, failing_scenarios: failing,
      scenarios_evaluated: c.scope === 'all34' ? names.length - (c.skip || []).length : null,
      margin: c.margin ? (c.scope === 'all34' ? c.margin(B.R, D) : c.margin(D, B)) : null,
      ...(c.scope === 'all34' ? { scenario_note: SCENARIO_NOTE } : {}),
      evidence: ev, print_ok: checkPass && ev.status !== 'pending',
      ...(c.suggested_text ? { suggested_text: c.suggested_text } : {}),
      ...(c.population_note ? { population_note: c.population_note } : {}),
      ...(c.extra ? c.extra(D, B) : {}),
    };
    (checkPass ? kept : removed).push(rec);
  }
  const retired = defs.retired.map(c => {
    let failing;
    if (c.wording) failing = null;
    else if (c.bandFn) failing = c.bandFn(B) ? [] : ['range ends'];
    else failing = names.filter(k => !c.fn(B.R[k], D, B, k));
    const above = c.id === 'R7' ? names.filter(k => B.R[k].T.IND > B.R[k].T.USA).length : undefined;
    return { id: c.id, text: c.text, reason: c.reason, render: 'method page only', failing_scenarios: failing, expected_failing: c.expect, fails: failing == null ? null : failing.length > 0, wording_rule: c.wording ?? null, note: c.note ?? null, ...(above != null ? { india_above_us_in: above } : {}) };
  });
  const retiredOk = retired.every(r => !r.reason.startsWith('false') || r.fails === true);
  return { claims: kept, removed, retired, pass: removed.length === 0 && retiredOk, printable: kept.filter(c => c.print_ok).map(c => c.id), pending: kept.filter(c => !c.print_ok).map(c => c.id) };
}

// ---------- the result object ----------
const r6 = x => (x == null ? null : Math.round(x * 1e6) / 1e6);
// One formatter for every displayed figure (two significant figures, sig2).
export function fmtSig(x) {
  if (x == null) return null;
  const a = Math.abs(x);
  // Round first, then choose the form, so 99.6k prints 100k and never 1.0e+2k. Keeps the trailing zero, 2.0 not 2.
  const t = v => { const r = sig2(v); return Math.abs(r) >= 100 ? String(r) : r.toPrecision(2); };
  if (a >= 1e6) return t(x / 1e6) + 'M';
  if (a >= 1e3) { const k = sig2(x / 1e3); return k >= 1000 ? t(x / 1e6) + 'M' : t(x / 1e3) + 'k'; }
  return t(x);
}
export const TIE_GROUP = ['ARE', 'KOR', 'SGP'];
export function physical() { return { K: null, K_status: 'not sized' }; }
export function robotPanel(c, D) {
  const r = D.prov[c].robots;
  return { stock_2024: r.stock_2024.value, installs_2025: r.installs_2025.value, density: r.density.value, density_year: r.density.value == null ? null : r.density.period, source_id: r.stock_2024.source_id, evidence: r.stock_2024.evidence };
}

export function build(inputs = loadInputs()) {
  const D = prepare(inputs);
  const { SC, FIX, R, RF } = runAll(D);
  const base = R.base;
  const bd = bands(D, base);
  const SP = spans(D, R);
  const Q = quadrant(D, R, bd.rows);
  const MA = massAccounting(D);
  const countries = D.C.map(c => {
    const isAB = D.AB.includes(c), b = bd.rows[c];
    const flags = [];
    if (base.hours_source[c].startsWith('missing')) flags.push('hours missing, 1,736 assumed');
    if (!isAB) flags.push('range');
    if (D.CLS[c] === 'D') flags.push('no national adoption data');
    if (c === 'CHN') flags.push('A high uncapped. Chip share cap is the named scenario CN_A_chipcap');
    if ('CD'.includes(D.CLS[c]) && c !== 'CHN') flags.push('A is a small flagged figure. The spend key carries no checked information here');
    const aBand = adoptionBand(c, D, base);
    return {
      iso3: c, name: D.name[c], class: D.CLS[c], kind: isAB ? 'estimate' : 'range',
      adoption_status: D.CLS[c] === 'D' ? 'no national adoption data' : D.CLS[c] === 'A' ? 'official' : 'modelled',
      a: { low: aBand[0], mid: aBand[1], high: aBand[2] }, hours: base.hours[c], hours_source: base.hours_source[c], Hfte: base.Hfte[c],
      P: { low: b.P[0], mid: b.P[1], high: b.P[2], at_m1: base.P1[c], O: base.O[c], S: base.S[c], factor: base.m[c] },
      A: { low: b.A[0], mid: b.A[1], high: b.A[2], market: base.Amk[c], lab: base.Alab[c], a_share: aShare(c, D), label: A_LABEL, ...(c === 'CHN' ? { high_chipcap: b.A_chipcap_high, a_share_note: 'domestic plus external coefficient on the world pool, lab output separate' } : {}) },
      K: null, K_status: 'not sized',
      eeh: { low: b.T[0], mid: b.T[1], high: b.T[2] },
      per100: { mid: base.p100[c], P: base.pP[c], A: base.pA[c], low: 100 * b.T[0] / base.Hfte[c], high: 100 * b.T[2] / base.Hfte[c] },
      rank24: isAB ? base.rank24[c] : null, rank24_span: SP[c].rank24_span, rank24_per100: isAB ? base.rank24p[c] : null, rank24_per100_span: SP[c].rank24_per100_span,
      place36_scenario_span: SP[c].place36_scenario_span,
      quadrant: Q.points[c], robots: robotPanel(c, D), provenance: D.prov[c], flags,
      per100_tie_group: TIE_GROUP.includes(c) ? TIE_GROUP : null,
      card_show_figure: D.CLS[c] !== 'D',
      display: {
        eeh_mid: fmtSig(b.T[1]), eeh_low: fmtSig(b.T[0]), eeh_high: fmtSig(b.T[2]), per100: fmtSig(base.p100[c]),
        A_mid: fmtSig(b.A[1]), A_low: fmtSig(b.A[0]), A_high: fmtSig(b.A[2]),
        per100_low: fmtSig(100 * b.T[0] / base.Hfte[c]), per100_high: fmtSig(100 * b.T[2] / base.Hfte[c]),
        P_mid: fmtSig(b.P[1]), P_low: fmtSig(b.P[0]), P_high: fmtSig(b.P[2]),
        perP100: fmtSig(base.pP[c]), perA100: fmtSig(base.pA[c]),
        adoption_pct: fmtSig(100 * base.a[c]),
      },
    };
  });
  const B = { R, RF, base, band: bd.rows, countries };
  const CT = claimTest(D, B);
  const condNames = { cd_geo: 'base', cd_m1: 'cd_m1', cd_output_only: 'cd_output_only', cd_form_sci: 'cd_form_sci', cd_form_code: 'cd_form_code', cd_form_geo: 'cd_form_geo', cd_index: 'cd_index' };
  const sum24s = Object.values(R).map(r => r.sum24);
  const scen = (defs, RR, frozen) => Object.fromEntries(Object.entries(RR).map(([k, r]) => [k, {
    changed_inputs: defs[k], frozen,
    per_country: Object.fromEntries(D.C.map(c => [c, { eeh: r.T[c], P: r.Pm[c], A: r.A[c], per100: r.p100[c], factor: r.m[c] }])),
    sum24: r.sum24, sum36: r.sum36, A36: r.A36,
  }]));
  // band-only rows
  const bandOnly = {
    CN_A_chipcap: { CHN_A_high: bd.rows.CHN.A_chipcap_high, CHN_eeh_high: bd.rows.CHN.P[2] + bd.rows.CHN.A_chipcap_high },
    band_independent: { sigma: D.band.sigma_independent, f: D.band.f_independent, pool: [base.W.A_W / D.band.f_independent, base.W.A_W, base.W.A_W * D.band.f_independent] },
    KOR_us_freq: { value: transferTest(D, base).korea.KOR_us_freq },
  };
  const out = {
    meta: {
      method: METHOD, built: new Date().toISOString().slice(0, 10), unit_hours: D.G.unit_hours.value, basis: BASIS,
      scenario_names: Object.keys(SC), fixed_m_names: Object.keys(FIX), band_only_names: Object.keys(bandOnly),
      target: 'AI employees = (human baseline hours of accepted work minus human hours still spent) / 1,736',
      formula: { EEH: 'P + A. K (physical) is not sized', P: 'Hfte x a x tau x m', A: 'world pool x share + lab internal output', unit: '1,736 hours a year, OECD average 2025' },
      labels: {
        title: 'How many AI employees does your country have?',
        subtitle: 'Work AI does with people and on its own, counted as full time workers. A model for 36 economies. 24 estimates and 12 ranges.',
        basis: 'Q2 2026 savings rate, 2025 employment, modelled 2026 agent spend.',
        unit: '1 AI employee = 1,736 work hours a year, the OECD average.',
        total: 'AI employees, software work.', sum24: '24 estimated economies', sum36: 'All 36, conditional scenario sum',
        A: 'Spend conversion scenario. Order of magnitude.', range: 'Range. The tick is a scenario value.',
        footer: 'A model. Savings are self reported. Agent work is converted from spend. Factory robots are not counted.',
        jobs_line: 'The figure counts hours of work. It says nothing about jobs lost.',
        jobs_line_rule: 'fixed. Never in an overflow or droppable block. Print beside the headline or in the footer on every card and export',
      },
      parameters: { tau: base.tau, N_US: base.N_US, Wk: D.Wk, b: D.G.b.value, P_AB: base.P_AB, hub_factor: D.KREN },
      claim_test_pass: CT.pass,
      claim_print_gate: 'A claim prints only when print_ok is true. print_ok needs check_pass and evidence that is supported, model_conditional (with the basis line) or a method statement',
      claims_printable: CT.printable, claims_pending: CT.pending,
      guards: { Pm: PM_GUARD },
      notes: { s_rec_china: D.s_rec_china_note, b: 'b = 0.9738302 is an inherited frozen calibration. The 14 registered cells give b_geomean14 (see exhibits.adoption_test)' },
    },
    order: {
      rank24: [...D.AB].sort((x, y) => base.T[y] - base.T[x]),
      range_alpha: [...D.CD].sort((x, y) => D.name[x].localeCompare(D.name[y])),
    },
    headline: {
      sum24: { low: sum(D.AB.map(c => bd.rows[c].T[0])), mid: base.sum24, high: sum(D.AB.map(c => bd.rows[c].T[2])), P: sum(D.AB.map(c => base.Pm[c])), A: base.A24, A_low: sum(D.AB.map(c => bd.rows[c].A[0])), A_high: sum(D.AB.map(c => bd.rows[c].A[2])), scenario_min: Math.min(...sum24s), scenario_max: Math.max(...sum24s) },
      sum36_conditional: Object.fromEntries(Object.entries(condNames).map(([k, n]) => [k, R[n].sum36])),
      sum12_conditional: Object.fromEntries(Object.entries(condNames).map(([k, n]) => [k, R[n].sum36 - R[n].sum24])),
      sum36_envelope: { low: sum(D.C.map(c => bd.rows[c].T[0])), high: sum(D.C.map(c => bd.rows[c].T[2])) },
      A36: { low: sum(D.C.map(c => bd.rows[c].A[0])), mid: base.A36, high: sum(D.C.map(c => bd.rows[c].A[2])) },
      world_pool: { low: bd.pool.low, mid: bd.pool.mid, high: bd.pool.high, f: D.band.f, sigma: D.band.sigma, H_A: base.W.H_A, H_B: base.W.H_B, gross: base.W.gross, gate_pass: base.W.gate_pass },
      residual_rows: MA.rows,
      display: (() => {
        const lo = sum(D.AB.map(c => bd.rows[c].T[0])), hi = sum(D.AB.map(c => bd.rows[c].T[2]));
        const cs = Object.fromEntries(Object.entries(condNames).map(([k, n]) => [k, fmtSig(R[n].sum36)]));
        return {
          sum24_mid: fmtSig(base.sum24), sum24_low: fmtSig(lo), sum24_high: fmtSig(hi),
          sum24_P: fmtSig(sum(D.AB.map(c => base.Pm[c]))), sum24_A: fmtSig(base.A24),
          sum24_A_low: fmtSig(sum(D.AB.map(c => bd.rows[c].A[0]))), sum24_A_high: fmtSig(sum(D.AB.map(c => bd.rows[c].A[2]))),
          sum24_scenario_min: fmtSig(Math.min(...sum24s)), sum24_scenario_max: fmtSig(Math.max(...sum24s)),
          sum36_conditional: cs, sum36_people_only: cs.cd_m1, sum36_output_only: cs.cd_output_only,
          sum36_envelope_low: fmtSig(sum(D.C.map(c => bd.rows[c].T[0]))), sum36_envelope_high: fmtSig(sum(D.C.map(c => bd.rows[c].T[2]))),
          world_pool_mid: fmtSig(bd.pool.mid), world_pool_low: fmtSig(bd.pool.low), world_pool_high: fmtSig(bd.pool.high),
          A36_mid: fmtSig(base.A36),
        };
      })(),
      per100_tie_group: TIE_GROUP,
      physical: { status: 'not sized', ifr_world_stock_2025: D.G.ifr_world_stock_2025.value, source_id: D.G.ifr_world_stock_2025.source_id, note: 'industrial robots operating worldwide. Side panel only, never added' },
      maths_overlay_fte: { low: D.G.maths_overlay_fte.low, mid: D.G.maths_overlay_fte.mid, high: D.G.maths_overlay_fte.high, note: 'world maths overlay, printed beside the total, never added' },
    },
    countries,
    scenarios: { ...scen(SC, R, []), ...scen(FIX, RF, ['m (class C and D factor, base values)']) },
    band_only: bandOnly,
    claims: CT.claims,
    claims_removed: CT.removed,
    claims_retired: CT.retired,
    exhibits: {
      holdout: holdout(D, base), validation: validation(D, base), transfer_test: transferTest(D, base), adoption_test: adoptionTest(D),
      mass_accounting: MA,
      dependency_table: [
        { quantity: 'S, spend', shared_with: 'both routes, the coding cross check' },
        { quantity: 'g, agentic share', shared_with: 'both routes' },
        { quantity: 'eta (runtime route)', shared_with: 'r, the lab bottom up check' },
        { quantity: 'k (runtime route)', shared_with: 'the coding cross check' },
        { quantity: 'r (cost parity route)', shared_with: 'eta' },
        { quantity: 'w (cost parity route)', shared_with: 'none of the lab data' },
      ],
      quadrant: { median_x: Q.median_x, median_y: Q.median_y, hollow_x: Q.hollow_x, hollow_y: Q.hollow_y, hollow_union: Q.hollow_union, solid: Q.solid, cornerLabels: false, hollow_x_members: Q.hollow_x_members, hollow_y_by_key: Q.hollow_y_by_key },
      us_china: Object.fromEntries(Object.entries({ ...R, ...RF }).map(([k, r]) => [k, { CHN: r.T.CHN, USA: r.T.USA, ratio: r.T.CHN / r.T.USA, CHN_factor: r.m.CHN }])),
      breakeven_china_factor: (base.T.USA - base.A.CHN) / base.P1.CHN,
      physical: { status: 'not sized', note: 'Robot stock, installs and density print in a side panel. Never added.' },
    },
    diagnostics: diagnostics(D, base),
  };
  return { out, D, R, RF, base, bands: bd, CT };
}

// Inputs found after the method froze. They feed this diagnostic only, never the base.
export function diagnostics(D, base) {
  const ov = {};
  for (const c of ['SGP', 'TWN', 'SAU', 'QAT']) {
    const cand = D.hoursCand[c]; if (!cand) continue;
    const v = cand.value; ov[c] = v.annual != null ? () => v.annual : (Wk) => v.weekly * Wk;
  }
  const filled = run({ hours_override: ov }, D);
  const gdpAll = Object.fromEntries(D.C.map(c => [c, D.gdp[c] ?? D.gdpCand[c]]));
  const ho = holdout(D, base, gdpAll), base_ho = holdout(D, base);
  return {
    hours_filled: {
      note: 'national hours candidates for SGP, TWN, SAU, QAT. Concepts differ (see inputs). Not applied in O-1.2.0',
      by_economy: Object.fromEntries(Object.keys(ov).map(c => [c, { hours: filled.hours[c], eeh_mid: filled.T[c], per100: filled.p100[c], base_per100: base.p100[c], rank24p: filled.rank24p[c], base_rank24p: base.rank24p[c] }])),
      sum24: filled.sum24,
      top5_per100: [...D.AB].sort((x, y) => filled.p100[y] - filled.p100[x]).slice(0, 5),
    },
    holdout_with_gdp_candidates: { C2: ho.C2, C3: { ...ho.C3, verdict: ho.C3.pass === base_ho.C3.pass ? 'verdict unchanged' : 'verdict changes' }, gdp_rows: ho.gdp_rows },
  };
}

// ---------- writers ----------
const BANNED = ['\u2014', ', and', 'during 2026', 'in 2026 ai did', 'hours saved in 2026', 'every run', 'could place anywhere', 'transfer tested', 'validated', 'unbiased', 'independent routes', 'the one measured number', "the fed's 3.6m", 'readings agree', 'jobs replaced', 'workers displaced', 'middle estimate'];
export function allStrings(o, acc = [], keyPath = '') {
  if (typeof o === 'string') acc.push([keyPath, o]);
  else if (Array.isArray(o)) o.forEach((v, i) => allStrings(v, acc, `${keyPath}[${i}]`));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { acc.push([keyPath + '.' + k + '#key', k]); allStrings(v, acc, keyPath + '.' + k); }
  return acc;
}
export function textSweep(obj) {
  const hits = [];
  for (const [kp, s] of allStrings(obj)) {
    const l = s.toLowerCase();
    // Retired claims are quoted to record why they were cut. They are excluded from the sweep by design.
    if (kp.startsWith('.claims_retired')) continue;
    for (const b of BANNED) if (l.includes(b)) hits.push({ path: kp, banned: b, text: s.slice(0, 120) });
    if (/\b(every scenario|always)\b/.test(l)) {
      const m = kp.match(/^\.claims\[(\d+)\]\.text$/);
      const id = m ? obj.claims[Number(m[1])].id : null;
      if (!(id >= 9 && id <= 16)) hits.push({ path: kp, banned: 'every scenario outside claims 9 to 16', text: s.slice(0, 120) });
    }
  }
  return hits;
}

const fmt = x => (x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e4 ? (x / 1e3).toFixed(0) + 'k' : (x / 1e3).toFixed(1) + 'k');
export function write(res) {
  const { out, D, R } = res;
  const json = JSON.stringify(out, null, 1);
  fs.writeFileSync(path.join(DIR, 'data/countries-eeh.json'), json);
  fs.writeFileSync(path.join(DIR, 'data/countries-eeh.js'), 'window.EEH = ' + JSON.stringify(out) + ';\n');
  fs.writeFileSync(path.join(DIR, 'data/sensitivity.json'), JSON.stringify({ method: METHOD, scenarios: out.scenarios, us_china: out.exhibits.us_china, band_only: out.band_only }, null, 1));
  // sensitivity.md
  const L = ['# Sensitivity, method O-1.2.0 (30 Dec 2026)', '', `Basis. ${BASIS}. Every row is a full recomputation. Rows ending fixed_m freeze the class C and D factor at base.`, '',
    '| Scenario | US | China | India | China / US | Sum of 24 | Sum of 36 (conditional) | A over 36 | US per 100 |', '|---|---|---|---|---|---|---|---|---|'];
  for (const [k, r] of Object.entries({ ...R, ...res.RF })) L.push(`| ${k} | ${fmt(r.T.USA)} | ${fmt(r.T.CHN)} | ${fmt(r.T.IND)} | ${(r.T.CHN / r.T.USA).toFixed(2)} | ${fmt(r.sum24)} | ${fmt(r.sum36)} | ${fmt(r.A36)} | ${r.p100.USA.toFixed(2)} |`);
  fs.writeFileSync(path.join(DIR, 'data/sensitivity.md'), L.join('\n') + '\n');
  // transfer-test.md
  const T = out.exhibits.transfer_test, AT = out.exhibits.adoption_test;
  fs.writeFileSync(path.join(DIR, 'data/transfer-test.md'), [
    '# Transfer checks, method O-1.2.0', '',
    '## Korea (savings transfer, conditional)', '',
    `- Model saving over all Korean workers: ${(100 * T.korea.predicted_saving_all_workers).toFixed(2)}%.`,
    `- Bank of Korea saving of previous week users 9.2%. Regular use 30.6%. Any work use 66.5%.`,
    `- Envelope of observed over predicted: ${T.korea.envelope[0].toFixed(3)} to ${T.korea.envelope[1].toFixed(3)}. Survey bar ${Math.round(T.korea.survey_bar[0]).toLocaleString('en-US')} to ${Math.round(T.korea.survey_bar[1]).toLocaleString('en-US')} against the model's ${Math.round(T.korea.P_KOR).toLocaleString('en-US')}.`,
    `- KOR_us_freq imputation (US previous week over any use, ${T.korea.us_freq_ratio.toFixed(3)}): ${T.korea.KOR_us_freq.toFixed(3)}. It says nothing about Korea.`,
    `- Previous week use rate: ${T.korea.prev_week_status}. Press figures (4.8% over all workers) imply a user group of ${(100 * T.korea.press_implied_user_share).toFixed(1)}% of workers. That is an inference.`,
    '', '## Japan and Denmark', '', `- Japan. ${T.japan}.`, `- Denmark. Ratio 0.52, flag "${T.denmark.flag}".`,
    '', '## Adoption transfer (leave one out over 11 official cells)', '',
    `- b as geometric mean: ${AT.b_geomean.toFixed(6)}. Median factor error ${AT.median_factor.toFixed(3)}. Held out (CAN, CHE, KOR) median ${AT.held_out_median.toFixed(3)}.`,
    '', '| Economy | Official | Predicted | Factor error |', '|---|---|---|---|',
    ...[...AT.leave_one_out, ...AT.held_out].map(r => `| ${r.iso3} | ${(100 * r.actual).toFixed(1)}% | ${(100 * r.predicted).toFixed(1)}% | ${r.factor_error.toFixed(3)} |`), '',
  ].join('\n'));
  // holdout.md
  const H = out.exhibits.holdout, HX = out.diagnostics.holdout_with_gdp_candidates;
  fs.writeFileSync(path.join(DIR, 'data/holdout.md'), [
    '# Holdout, method O-1.2.0', '', 'Gates were written to prereg.md before the first run. The order of events cannot be checked from outside.', '',
    '| Test | Result | Verdict |', '|---|---|---|',
    `| C1 form | India / US ${['sci', 'code', 'geo'].map(f => H.C1.by_economy.IND.ratio_to_us[f].toFixed(2)).join(', ')}. China / US ${['sci', 'code', 'geo'].map(f => H.C1.by_economy.CHN.ratio_to_us[f].toFixed(2)).join(', ')}. Spread above 1.5x for ${H.C1.over_1_5x.join(', ')} | ${H.C1.pass ? 'Pass' : 'Fail'} |`,
    `| C2 slope inside A and B | Held out ${H.C2.held_out.join(', ')}. Slope ${H.C2.slope.toFixed(3)}. Error ${H.C2.err_slope.toFixed(2)}x with slope, ${H.C2.err_const.toFixed(2)}x with constant | ${H.C2.pass ? 'Pass' : 'Fail'} |`,
    `| C3 slope vs class C gap | Slope ${H.C3.slope.toFixed(3)} (se ${H.C3.se.toFixed(3)}). Predicted mean ${H.C3.mean_pred.toFixed(3)}. Actual ${H.C3.mean_actual.toFixed(3)}. Share ${H.C3.share.toFixed(2)}. ${H.C3.economies.length} economies | ${H.C3.pass ? 'Pass' : 'Fail'} |`,
    `| C4 same rule inside A and B | ${H.C4.moves_over_1_25x.length} move more than 1.25x. Top five per 100 would be ${H.C4.top5_per100.join(', ')} | Diagnostic |`,
    `| C5 leave one out | Median ${H.C5.median.toFixed(3)}x. Largest ${H.C5.max.toFixed(2)}x | ${H.C5.pass ? 'Pass' : 'Fail'} |`,
    '', '## With the GDP rows found after the method froze (diagnostic)', '',
    `- C2. ${HX.C2.n_ab_with_gdp} economies. Held out ${HX.C2.held_out.join(', ')}. Slope ${HX.C2.slope.toFixed(3)}. Errors ${HX.C2.err_slope.toFixed(2)}x and ${HX.C2.err_const.toFixed(2)}x. ${HX.C2.pass ? 'Pass' : 'Fail'}.`,
    `- C3. Slope ${HX.C3.slope.toFixed(3)} (se ${HX.C3.se.toFixed(3)}). ${HX.C3.economies.length} economies. Share ${HX.C3.share.toFixed(2)}. ${HX.C3.pass ? "Pass" : "Fail"}, ${HX.C3.verdict}.`, '',
  ].join('\n'));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const res = build();
  const out = write(res);
  const hits = textSweep(out);
  const h = out.headline;
  console.log(JSON.stringify({ method: out.meta.method, sum24: [h.sum24.low, h.sum24.mid, h.sum24.high].map(fmt), sum36_cd_geo: fmt(h.sum36_conditional.cd_geo), claim_test_pass: out.meta.claim_test_pass, removed: res.CT.removed.map(c => c.id), sweep_hits: hits.length }, null, 1));
  if (hits.length) console.log(hits.slice(0, 10));
}
