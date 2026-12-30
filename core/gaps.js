// Empty desks finder for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Pure ESM, no Node imports. Runs in Node 18+, browsers and GitHub Actions.
//
// findGaps(profile, result, ref, options) -> Gaps
//   profile  eeh.profile/1
//   result   compute() output for that profile (used for the window and department EE)
//   ref      core/reference-org.json
//   options  { archetype, params, volumes: { roleId: perMonth }, marks: { roleId: 'human' | 'not_needed' }, top: 3 }
//
// Every gap is a hypothesis. We only see local data, so "no signal" means we saw nothing in the logs. Somebody may still do it.
// A role whose only proof comes through a named tool (a helpdesk, an ATS, a prospecting tool) gets "not_visible" when we saw
// nothing: the scanner cannot see that work without the tool, so it stays out of the ranking and the uplift total.

import { DEPARTMENTS, fmt, fmtBand } from './ee.js';

export const STATUSES = ['covered', 'thin', 'no_signal', 'not_visible'];
export const MARKS = ['human', 'not_needed'];
export const DEFAULT_ARCHETYPE = 'solo_builder';

const num = v => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
const fill = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));

/** Sum one artifact key across every department (users may move work between departments). */
function countKey(profile, key) {
  let count = 0;
  const where = [];
  const deps = (profile && profile.departments) || {};
  for (const d of DEPARTMENTS) {
    const dep = deps[d];
    const c = num(dep && dep.artifacts && dep.artifacts[key]);
    if (!c) continue;
    const ev = dep.evidence && dep.evidence[key];
    count += c;
    where.push({ department: d, count: c, evidence: ev === 'measured' || ev === 'self_reported' ? ev : 'inferred' });
  }
  return { count, where };
}

/** Units a human would need for `count` of `key`, same decay rule as compute(). */
function unitsFor(key, count, templates, params) {
  const cat = params.artifacts[key];
  if (!cat || !cat.decay) return count;
  const pg = params.programmatic;
  const t = Math.max(1, Math.round(templates || 1));
  const full = Math.min(count, t * pg.full_rate_pages_per_template);
  return Math.min(full + (count - full) * pg.decay_rate, t * pg.cap_page_equivalents_per_template);
}

function fteWindow(result, profile, params) {
  if (result && result.window && result.window.fte_hours_window > 0) return result.window.fte_hours_window;
  const days = Math.max(1, num(profile && profile.window && profile.window.days) || 1);
  const year = (params && params.fte_hours_year && params.fte_hours_year.value) || 1736;
  return year * days / 365;
}

/**
 * EEH uplift if this desk ran at `perMonth` over the same window, output view.
 * For a thin role, only the volume above what is already there counts.
 */
function upliftFor(role, perMonth, current, days, fteWin, params, profile) {
  if (!params || !params.artifacts || !params.artifacts[role.counter]) return null;
  const h = params.artifacts[role.counter].hours;
  const target = perMonth * days / 30;
  const templates = role.assumed_volume.templates || countKey(profile, 'programmatic_templates').count || 1;
  const extraUnits = Math.max(0, unitsFor(role.counter, target, templates, params) - unitsFor(role.counter, current, templates, params));
  const low = extraUnits * h.low / fteWin, mid = extraUnits * h.mid / fteWin, high = extraUnits * h.high / fteWin;
  return { low, mid, high, display: fmtBand({ low, mid, high }), per_month: perMonth, unit: role.assumed_volume.unit, basis: 'output_only' };
}

/**
 * findGaps(profile, result, ref, options) -> {
 *   archetype, archetype_label, days, roles[], gaps[], top[], counts, mix[], uplift_total, notes
 * }
 * roles[] has every role in ref order. gaps[] = roles not covered, not marked, relevance above optional, ranked.
 */
export function findGaps(profile, result, ref, options = {}) {
  const archetype = (options.archetype && ref.archetypes[options.archetype]) ? options.archetype
    : (profile && profile.archetype && ref.archetypes[profile.archetype]) ? profile.archetype : DEFAULT_ARCHETYPE;
  const arch = ref.archetypes[archetype];
  const params = options.params || null;
  const volumes = options.volumes || {};
  const marks = options.marks || {};
  const topN = options.top == null ? 3 : options.top;
  const days = Math.max(1, num(result && result.window && result.window.days) || num(profile && profile.window && profile.window.days) || 1);
  const fteWin = fteWindow(result, profile, params);
  const thinShare = ref.thresholds.thin_below_share;
  const weights = ref.relevance_weights;
  const copy = ref.copy || {};
  const hidden = new Set(Object.keys(ref.tool_only_keys || {}));
  const skills = {};
  for (const d of DEPARTMENTS) skills[d] = num(profile && profile.departments && profile.departments[d] && profile.departments[d].skills_count);

  const roles = ref.roles.map(role => {
    const inputs = role.proves.map(key => ({ key, ...countKey(profile, key) }));
    const current = inputs.find(i => i.key === role.counter).count;
    const total = inputs.reduce((s, i) => s + i.count, 0);
    const assumed = num(volumes[role.id]) || role.assumed_volume.per_month;
    const perMonthNow = current * 30 / days;
    // covered: the counter key runs at a quarter of the assumed volume or more.
    // thin: some proving key shows up, under that bar. no_signal: nothing at all.
    // not_visible: no signal and every proving key only shows up through a named tool the scanner may not have.
    const toolOnly = role.proves.every(k => hidden.has(k));
    const status = total === 0 ? (toolOnly ? 'not_visible' : 'no_signal') : perMonthNow >= thinShare * assumed ? 'covered' : 'thin';
    const relevance = (arch.relevance && arch.relevance[role.id]) || 'useful';
    const mark = MARKS.includes(marks[role.id]) ? marks[role.id] : null;
    const uplift = status === 'covered' || status === 'not_visible' ? null : upliftFor(role, assumed, current, days, fteWin, params, profile);
    const unit = role.assumed_volume.unit;
    const noun = /^[A-Z][A-Z]/.test(role.title) ? role.title : role.title.charAt(0).toLowerCase() + role.title.slice(1);
    const unitNow = current === 1 && params && params.artifacts[role.counter] ? params.artifacts[role.counter].unit : unit;
    const vars = { title: noun, days, count: fmt(current), unit: unitNow, assumed: fmt(assumed), rate: fmt(perMonthNow) };
    if (toolOnly) vars.tools = ref.tool_only_keys[role.counter] || 'a named tool';
    const reason = status === 'not_visible' ? fill(copy.not_visible || 'The scanner only sees {title} work through {tools}. We found none of those in {days} days.', vars)
      : status === 'no_signal' ? fill(copy.no_signal || 'No {title} work found in the {days} days scanned.', vars)
      : status === 'thin' ? fill(copy.thin || 'We saw {count} {unit} in {days} days, about {rate} a month.', vars)
      : fill(copy.covered || 'Covered by {count} {unit} in {days} days.', vars);
    const statusWeight = status === 'not_visible' ? 0 : status === 'no_signal' ? 1 : status === 'thin' ? 0.6 : 0;
    const score = statusWeight * (weights[relevance] || 1) * (1 + (uplift ? Math.min(uplift.mid, 5) : 0) / 5);
    return {
      id: role.id,
      title: role.title,
      department: role.department,
      status,
      relevance,
      mark,
      reason,
      hypothesis: true,
      inputs: inputs.map(i => ({ key: i.key, count: i.count, where: i.where })),
      department_skills: skills[role.department],
      per_month_now: perMonthNow,
      assumed_volume: { per_month: assumed, unit, default: role.assumed_volume.per_month, edited: assumed !== role.assumed_volume.per_month },
      uplift,
      suggestion: { ...role.suggestion, raises: role.counter },
      score
    };
  });

  const gaps = roles
    .filter(r => r.status !== 'covered' && r.status !== 'not_visible' && !r.mark && r.relevance !== 'optional')
    .sort((a, b) => b.score - a.score || (b.uplift ? b.uplift.mid : 0) - (a.uplift ? a.uplift.mid : 0) || a.id.localeCompare(b.id));
  gaps.forEach((g, i) => { g.rank = i + 1; });

  const counts = { covered: 0, thin: 0, no_signal: 0, not_visible: 0, marked: 0, optional_hidden: 0 };
  for (const r of roles) {
    counts[r.status] += 1;
    if (r.mark) counts.marked += 1;
    else if (r.status !== 'covered' && r.status !== 'not_visible' && r.relevance === 'optional') counts.optional_hidden += 1;
  }

  // Department mix: share of agent EE per department vs the archetype reference (an opinion).
  const deps = (result && result.departments) || {};
  const placed = DEPARTMENTS.filter(d => d !== 'unclassified').reduce((s, d) => s + num(deps[d] && deps[d].ee && deps[d].ee.mid), 0);
  const mix = DEPARTMENTS.filter(d => d !== 'unclassified').map(d => {
    const mid = num(deps[d] && deps[d].ee && deps[d].ee.mid);
    return { department: d, yours: placed > 0 ? mid / placed : 0, reference: arch.mix[d] || 0, basis: arch.mix_basis };
  });

  const top = gaps.slice(0, topN);
  const sum = k => top.reduce((s, g) => s + (g.uplift ? g.uplift[k] : 0), 0);
  const uplift_total = params ? { low: sum('low'), mid: sum('mid'), high: sum('high') } : null;
  if (uplift_total) uplift_total.display = fmtBand(uplift_total);

  return {
    reference_version: ref.reference_version,
    archetype,
    archetype_label: arch.label,
    mix_note: arch.mix_note,
    days,
    roles,
    gaps,
    not_visible: roles.filter(r => r.status === 'not_visible' && !r.mark),
    top,
    counts,
    mix,
    uplift_total,
    notes: [
      'Gaps are hypotheses from local data only.',
      'Uplift is the output view. EEH blends output with agent time so the real change is usually smaller.'
    ]
  };
}

/** Banned copy for anything the gap finder shows. Used by tests and the web sweep. */
export const BANNED = [
  /\u2014/, /\u2013/, /, and\b/i, /\bhire (an? )?(agent|tool|software)\b/i, /\bseats?\b/i, /\bunlock/i, /\bseamless/i,
  /\bdelve/i, /\bleverage\b/i, /\bgame[- ]chang/i, /\bharness/i, /\bsupercharg/i, /\bunleash/i, /\blandscape\b/i,
  /\bnot just\b/i, /\bisn't\b[^.]*,\s*it's\b/i, /\bnot (an?|the) \w+,? (but|it's)\b/i, /\bshift\b/i
];

export function sweepCopy(obj) {
  const hits = [];
  const walk = (v, path) => {
    if (typeof v === 'string') { for (const re of BANNED) if (re.test(v)) hits.push(path + ' ' + re); }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, path + '[' + i + ']'));
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], path + '.' + k);
  };
  walk(obj, '$');
  return hits;
}

export default { findGaps, sweepCopy, STATUSES, MARKS, BANNED, DEFAULT_ARCHETYPE };
