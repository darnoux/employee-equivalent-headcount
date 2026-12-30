// Employee Equivalent Headcount (EEH) core, by David Arnoux · heyarnoux.com
// Pure functions. No Node imports, so the same file runs in Node, the browser and the GitHub Action.
// Method: docs/METHOD.md. Interfaces: docs/INTERFACES.md.

export const DEPARTMENTS = ['product_eng', 'marketing', 'sales', 'ops_finance', 'people', 'unclassified'];
export const DEPARTMENT_LABELS = {
  product_eng: 'Product and Engineering',
  marketing: 'Marketing',
  sales: 'Sales',
  ops_finance: 'Ops and Finance',
  people: 'People',
  unclassified: 'Unclassified'
};
export const EVIDENCE = ['measured', 'inferred', 'self_reported'];
export const CONFIDENCE = ['high', 'medium', 'low', 'none'];
export const GENERATOR = { name: 'Employee Equivalent Headcount', by: 'David Arnoux', url: 'https://heyarnoux.com' };

const RANK = { high: 3, medium: 2, low: 1, none: 0 };
/** Highest confidence label version 1 can give. "high" needs a check against tracked human time and reviewed output first. */
export const CONFIDENCE_CAP = 'medium';
export const AGREEMENT = ['close', 'within_threshold', 'disagree', 'single', 'none'];
const num = x => (typeof x === 'number' && isFinite(x) && x > 0 ? x : 0);

/** Hours in one full-time employee year for this profile (country override when known). */
export function fteHoursYear(profile, params) {
  const c = profile && profile.fte_country;
  const map = params.fte_hours_by_country && params.fte_hours_by_country.values;
  if (c && map && num(map[c])) return map[c];
  return params.fte_hours_year.value;
}

/** Share of a full-time year spent on task work. Task-basis hours divide by fteHours x this share. 1 when params carry none. */
export function productiveShare(params) {
  const p = params.productive_share && params.productive_share.value;
  return num(p) && p <= 1 ? p : 1;
}

/** Basis of an output unit: 'gross' (output per paid working day or year) or 'task' (hours on the task). Task is the default. */
export function basisOf(cat) {
  return cat && cat.basis === 'gross' ? 'gross' : 'task';
}

/** Round to 2 significant figures. Returns a number. */
export function sig2(x) {
  if (!isFinite(x) || x === 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1);
  return Math.round(x / p) * p;
}

/** Display helper: 2 significant figures as text, thousands grouped, no trailing float noise. */
export function fmt(x) {
  const v = sig2(x);
  if (v === 0) return '0';
  const abs = Math.abs(v);
  const decimals = abs >= 10 ? 0 : Math.max(0, 1 - Math.floor(Math.log10(abs)));
  return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
}

/** "14" plus "9 to 22" style band text. */
export function fmtBand(b) {
  return { mid: fmt(b.mid), band: fmt(b.low) + ' to ' + fmt(b.high) };
}

function evidenceOf(dept, key) {
  const e = dept && dept.evidence && dept.evidence[key];
  return EVIDENCE.includes(e) ? e : 'inferred';
}

function artifactHours(key, count, artifacts, params) {
  const cat = params.artifacts[key];
  const h = cat.hours;
  let units = count;
  if (cat.decay) {
    const pg = params.programmatic;
    const templates = Math.max(1, Math.round(num(artifacts.programmatic_templates)));
    const full = Math.min(count, templates * pg.full_rate_pages_per_template);
    const rest = count - full;
    units = Math.min(full + rest * pg.decay_rate, templates * pg.cap_page_equivalents_per_template);
  }
  return { units, low: units * h.low, mid: units * h.mid, high: units * h.high };
}

/** Estimator A (output based) for one department. Overlapping keys share a group, only the top priority key in a group counts. */
function estimatorA(dept, params, fteWin, opts) {
  const p = productiveShare(params);
  const arts = (dept && dept.artifacts) || {};
  const groups = {};
  for (const key of Object.keys(arts)) {
    const cat = params.artifacts[key];
    if (!cat || cat.modifier) continue;
    const count = num(arts[key]);
    if (!count) continue;
    const ev = evidenceOf(dept, key);
    if (opts.measuredOnly && ev === 'self_reported') continue;
    (groups[cat.group] = groups[cat.group] || []).push({ key, count, ev, priority: cat.priority });
  }
  const drivers = [];
  const corroborating = [];
  // low, mid, high = human hours. fLow, fMid, fHigh = the same hours scaled to a full-time year: task-basis hours divide by p.
  let low = 0, mid = 0, high = 0, fLow = 0, fMid = 0, fHigh = 0, measuredMid = 0;
  for (const g of Object.keys(groups).sort()) {
    const list = groups[g].sort((a, b) => a.priority - b.priority || a.key.localeCompare(b.key));
    const used = list[0];
    const hrs = artifactHours(used.key, used.count, arts, params);
    const basis = basisOf(params.artifacts[used.key]);
    const k = basis === 'task' ? 1 / p : 1;
    low += hrs.low; mid += hrs.mid; high += hrs.high;
    fLow += hrs.low * k; fMid += hrs.mid * k; fHigh += hrs.high * k;
    if (used.ev === 'measured') measuredMid += hrs.mid * k;
    drivers.push({ key: used.key, count: used.count, units: hrs.units, hours_mid: hrs.mid, basis, fte_hours_mid: hrs.mid * k, evidence: used.ev, share: 0, source: params.artifacts[used.key].source });
    for (const other of list.slice(1)) corroborating.push({ key: other.key, count: other.count, evidence: other.ev });
  }
  for (const d of drivers) d.share = fMid > 0 ? d.fte_hours_mid / fMid : 0;
  drivers.sort((a, b) => b.fte_hours_mid - a.fte_hours_mid || a.key.localeCompare(b.key));
  return {
    available: mid > 0,
    hours: { low, mid, high },
    low: fLow / fteWin, mid: fMid / fteWin, high: fHigh / fteWin,
    measured_share: fMid > 0 ? measuredMid / fMid : 0,
    drivers, corroborating
  };
}

/** Estimator B (time based): agent active hours x speedup x survival / (FTE hours in the window x productive share). B is task basis. */
function estimatorB(dept, params, fteWin, opts) {
  fteWin = fteWin * productiveShare(params);
  let hours = num(dept && dept.active_hours);
  const ev = evidenceOf(dept, 'active_hours');
  if (opts.measuredOnly && ev === 'self_reported') hours = 0;
  const f = params.speedup_factor, s = params.survival;
  return {
    available: hours > 0,
    active_hours: hours,
    evidence: ev,
    low: hours * f.low * s.low / fteWin,
    mid: hours * f.mid * s.mid / fteWin,
    high: hours * f.high * s.high / fteWin
  };
}

/** Estimator agreement, reported next to confidence. close = within the old high cut (2x), within_threshold = within 5x, disagree = above 5x. */
function agreementOf(A, B, ratio, params) {
  if (A.available && B.available) {
    const label = ratio <= params.confidence.high_max_ratio ? 'close' : ratio <= params.blend.disagreement_ratio ? 'within_threshold' : 'disagree';
    return { label, ratio };
  }
  return { label: A.available || B.available ? 'single' : 'none', ratio: null };
}

function blend(A, B, params, shortWindow) {
  const c = params.confidence, bl = params.blend;
  let mid = 0, low = 0, high = 0, rule = 'none', confidence = 'none', ratio = null, unchecked = null;
  if (A.available && B.available) {
    ratio = Math.max(A.mid, B.mid) / Math.min(A.mid, B.mid);
    const lower = A.mid <= B.mid ? A : B;
    const cap = Math.sqrt(bl.disagreement_ratio);
    if (ratio > bl.disagreement_ratio) {
      // Capped geometric mean: never more than sqrt(threshold) above the lower estimator.
      // Continuous with the plain geometric mean at the threshold. It never falls when either estimator rises.
      mid = lower.mid * cap;
      low = lower.low;
      high = lower.high * cap;
      rule = 'capped_geometric_mean';
      confidence = 'low';
    } else {
      mid = Math.sqrt(A.mid * B.mid);
      low = Math.min(A.low, B.low);
      high = Math.max(A.high, B.high);
      rule = 'geometric_mean';
      // Version 1 caps confidence at medium. A and B describe the same work, so their agreement is reported separately and never lifts the label.
      confidence = 'medium';
    }
  } else if (A.available) {
    // Method 1.2.0. Output enters EEH only where agent time was scanned for it. This is the limit of the capped rule
    // as B falls to 0, so the blend stays continuous at B = 0 and removing agent time can only lower an EEH.
    // The output estimate is reported as an unchecked reading, outside the headline and the rankings.
    unchecked = { low: A.low, mid: A.mid, high: A.high };
    rule = 'output_only';
    confidence = 'low';
  } else if (B.available) {
    ({ low, mid, high } = B);
    rule = 'time_only';
    confidence = B.evidence === 'measured' ? 'medium' : 'low';
  }
  if (shortWindow && RANK[confidence] > RANK.low) confidence = 'low';
  if (RANK[confidence] > RANK[CONFIDENCE_CAP]) confidence = CONFIDENCE_CAP;
  // Invariant: A and B are alternatives, so the blend sits between the two and their sum plays no part.
  return { low, mid, high, rule, confidence, ratio, unchecked, agreement: agreementOf(A, B, ratio, params) };
}

function explain(key, A, B, bl, params) {
  const parts = [];
  if (A.available) {
    const top = A.drivers.slice(0, 3).map(d => fmt(d.count) + ' ' + d.key.replace(/_/g, ' ') + ' (' + Math.round(d.share * 100) + '%)').join('; ');
    parts.push('Output estimate ' + fmt(A.mid) + ' from ' + top + '.');
  } else parts.push('No output counted.');
  if (B.available) parts.push('Time estimate ' + fmt(B.mid) + ' from ' + fmt(B.active_hours) + ' agent active hours.');
  else parts.push('No agent active time counted.');
  if (bl.rule === 'geometric_mean') parts.push('The two agree within ' + fmt(bl.ratio) + 'x so EEH uses their geometric mean.');
  if (bl.rule === 'capped_geometric_mean') parts.push('The two differ by ' + fmt(bl.ratio) + 'x which is more than ' + params.blend.disagreement_ratio + 'x so EEH stays within ' + fmt(Math.sqrt(params.blend.disagreement_ratio)) + 'x of the lower one.');
  if (bl.rule === 'output_only') parts.push('No agent time was scanned here, so the output estimate stays an unchecked reading outside EEH.');
  if (bl.rule === 'time_only') parts.push('EEH uses the time estimate alone.');
  return parts.join(' ');
}

/**
 * compute(profile, params, baselines, options) -> result
 * options.measuredOnly: drop self_reported inputs (used for ranking).
 */
export function compute(profile, params, baselines, options = {}) {
  const opts = { measuredOnly: !!options.measuredOnly };
  const days = Math.max(1, num(profile.window && profile.window.days) || 1);
  const humans = Math.max(0, num(profile.humans));
  const fteYear = fteHoursYear(profile, params);
  const fteWin = fteYear * days / 365;
  const shortWindow = days < params.min_window_days.value;
  const flags = [];
  if (shortWindow) flags.push({ code: 'short_window', message: 'Window is ' + days + ' days, under ' + params.min_window_days.value + '. Results are not annualised and confidence is low.' });

  const departments = {};
  const agent = { low: 0, mid: 0, high: 0 };
  const unchecked = { low: 0, mid: 0, high: 0 };
  let ceiling = 0, timeOnly = 0;
  const sourceIds = new Set(['hours.oecd_avg']);
  if (productiveShare(params) < 1) (params.productive_share.source || []).forEach(s => sourceIds.add(s));
  if (profile.fte_country) sourceIds.add('hours.oecd_by_country');
  for (const key of DEPARTMENTS) {
    const dept = (profile.departments && profile.departments[key]) || {};
    const A = estimatorA(dept, params, fteWin, opts);
    const B = estimatorB(dept, params, fteWin, opts);
    const bl = blend(A, B, params, shortWindow);
    if (A.available) A.drivers.forEach(d => d.source.forEach(s => sourceIds.add(s)));
    if (B.available) { params.speedup_factor.source.forEach(s => sourceIds.add(s)); params.survival.source.forEach(s => sourceIds.add(s)); }
    if (bl.rule === 'output_only') flags.push({ code: 'output_unchecked', department: key, message: DEPARTMENT_LABELS[key] + ' has output but no scanned agent time. Its output reading of ' + fmt(A.mid) + ' is shown unchecked and stays out of EEH.' });
    if (bl.rule === 'capped_geometric_mean') flags.push({ code: 'estimators_disagree', department: key, message: DEPARTMENT_LABELS[key] + ' output and time estimates differ by ' + fmt(bl.ratio) + 'x.' });
    departments[key] = {
      label: DEPARTMENT_LABELS[key],
      ee: { low: bl.low, mid: bl.mid, high: bl.high },
      unchecked: bl.unchecked,
      display: fmtBand(bl),
      A: { available: A.available, low: A.low, mid: A.mid, high: A.high, hours: A.hours, measured_share: A.measured_share, drivers: A.drivers, corroborating: A.corroborating },
      B: { available: B.available, low: B.low, mid: B.mid, high: B.high, active_hours: B.active_hours, evidence: B.evidence },
      ratio: bl.ratio,
      agreement: bl.agreement,
      ceiling: Math.max(A.available ? A.mid : 0, B.available ? B.mid : 0),
      blend: bl.rule,
      confidence: bl.confidence,
      skills_count: num(dept.skills_count),
      explanation: explain(key, A, B, bl, params)
    };
    agent.low += bl.low; agent.mid += bl.mid; agent.high += bl.high;
    if (bl.unchecked) { unchecked.low += bl.unchecked.low; unchecked.mid += bl.unchecked.mid; unchecked.high += bl.unchecked.high; }
    ceiling += departments[key].ceiling;
    if (B.available) timeOnly += B.mid;
  }

  const eeh = { low: humans + agent.low, mid: humans + agent.mid, high: humans + agent.high };
  const leverage = humans > 0 ? { low: eeh.low / humans, mid: eeh.mid / humans, high: eeh.high / humans } : null;

  // Overall confidence: weakest label among departments carrying 20%+ of agent EE.
  let overall = 'none';
  let agreement = { label: 'none', ratio: null };
  if (agent.mid > 0) {
    overall = CONFIDENCE_CAP;
    const order = { none: 0, single: 1, close: 2, within_threshold: 3, disagree: 4 };
    for (const k of DEPARTMENTS) {
      const d = departments[k];
      if (d.ee.mid / agent.mid < 0.2) continue;
      if (RANK[d.confidence] < RANK[overall]) overall = d.confidence;
      // Overall agreement: the widest gap among departments carrying 20%+ of agent EE.
      if (order[d.agreement.label] > order[agreement.label] || (d.agreement.ratio || 0) > (agreement.ratio || 0) && order[d.agreement.label] === order[agreement.label]) agreement = d.agreement;
    }
  }
  if (agent.mid === 0) flags.push({ code: 'no_agent_work', message: unchecked.mid > 0 ? 'No agent time was scanned, so EEH equals the number of humans. Run a scan that includes agent logs.' : 'No agent work counted. EEH equals the number of humans.' });

  const selfReported = DEPARTMENTS.some(k => {
    const ev = (profile.departments && profile.departments[k] && profile.departments[k].evidence) || {};
    return Object.values(ev).includes('self_reported');
  });
  if (selfReported) flags.push({ code: 'self_reported_inputs', message: 'Some inputs are self reported. They are shown hatched and left out of rankings.' });

  const tokens = (profile.agents && num(profile.agents.output_tokens)) || 0;
  const known = new Set((baselines && baselines.claims || []).map(c => c.id));
  const sources = [...sourceIds].sort().filter(id => !known.size || known.has(id));

  return {
    generator: GENERATOR,
    method_version: params.method_version,
    params_version: params.params_version,
    measured_only: opts.measuredOnly,
    window: { days, from: profile.window && profile.window.from || null, to: profile.window && profile.window.to || null, fte_hours_year: fteYear, fte_hours_window: fteWin, productive_share: productiveShare(params), task_hours_year: fteYear * productiveShare(params), short_window: shortWindow, annualised: false },
    humans,
    agent_ee: agent,
    eeh,
    leverage,
    output_unchecked: { low: unchecked.low, mid: unchecked.mid, high: unchecked.high, reading: { low: humans + unchecked.low, mid: humans + unchecked.mid, high: humans + unchecked.high }, note: 'Output with no scanned agent time. Shown as a reading, unchecked, outside EEH and the rankings.' },
    ceiling: { eeh: humans + ceiling, note: 'Output alone. Humans plus the higher estimator in every department, shown as an upper reference only.' },
    time_only: { eeh: humans + timeOnly, note: 'Agent time alone. Humans plus the time estimate (B mid) in every department that has one.' },
    display: {
      eeh: fmt(eeh.mid),
      band: fmt(eeh.low) + ' to ' + fmt(eeh.high),
      leverage: leverage ? fmt(leverage.mid) + 'x' : 'n/a',
      // No agent EE but unchecked output: the headline shows no EEH, only the output-only reading.
      status: agent.mid > 0 ? 'eeh' : unchecked.mid > 0 ? 'output_only' : 'none',
      headline: agent.mid === 0 && unchecked.mid > 0
        ? 'No EEH yet. Output-only reading ' + fmt(humans + unchecked.mid) + ', range ' + fmt(humans + unchecked.low) + ' to ' + fmt(humans + unchecked.high)
        : 'EEH ' + fmt(eeh.mid) + ', range ' + fmt(eeh.low) + ' to ' + fmt(eeh.high),
      // Agent side output-only reading (no humans), for the secondary line when some departments carry it.
      unchecked: unchecked.mid > 0 ? fmt(unchecked.mid) : null,
      unchecked_band: unchecked.mid > 0 ? fmt(unchecked.low) + ' to ' + fmt(unchecked.high) : null,
      // Humans plus the reading, for the headline when agent EE is 0.
      unchecked_reading: unchecked.mid > 0 ? fmt(humans + unchecked.mid) : null,
      unchecked_reading_band: unchecked.mid > 0 ? fmt(humans + unchecked.low) + ' to ' + fmt(humans + unchecked.high) : null,
      ceiling: fmt(humans + ceiling),
      time_only: fmt(humans + timeOnly)
    },
    confidence: overall,
    agreement,
    departments,
    tokens: { output_tokens: tokens, converted: false, note: 'Tokens are reported for context and stay out of the count.' },
    agents: profile.agents || null,
    flags,
    sources
  };
}

export default { compute, fteHoursYear, productiveShare, basisOf, sig2, fmt, fmtBand, DEPARTMENTS, DEPARTMENT_LABELS, EVIDENCE, CONFIDENCE, CONFIDENCE_CAP, AGREEMENT, GENERATOR };
