// EEH plausibility checks for the leaderboard, by David Arnoux · heyarnoux.com
// Pure ESM, no Node imports. Used by the GitHub Action (scripts/ingest-entry.mjs, scripts/build-leaderboard.mjs)
// and by the web app (web/leaderboard.js) so both sides apply the same rules.
//
// check(profile, result) -> { ok, held, flags }
//   result must come from compute(profile, params, baselines, { measuredOnly: true }).
//   ok = false means the entry is refused. held = true means it waits for a manual review label.
//   Every flag has { code, severity: 'reject' | 'hold' | 'info', message }.

export const LIMITS = Object.freeze({
  min_window_days: 30,        // shorter windows are refused (they are never annualised either)
  peak_parallel_max: 64,      // more agents running at once than this is refused
  leverage_hold: 100,         // EEH per human above this waits for a manual review
  window_slack_days: 1        // from/to may differ from days by one (inclusive or exclusive counting)
});

/** Team size brackets for the leverage tab. Order matters. */
export const BRACKETS = Object.freeze([
  { key: 'solo', label: 'Solo', min: 1, max: 1 },
  { key: '2-5', label: '2 to 5 people', min: 2, max: 5 },
  { key: '6-20', label: '6 to 20 people', min: 6, max: 20 },
  { key: '21+', label: '21 people or more', min: 21, max: Infinity }
]);

/** Percentile stays hidden until a bracket has this many entries. */
export const PERCENTILE_MIN_ENTRIES = 30;

export function bracketOf(humans) {
  const h = Math.max(1, Math.floor(Number(humans) || 1));
  return BRACKETS.find(b => h >= b.min && h <= b.max).key;
}

const n = x => (typeof x === 'number' && isFinite(x) && x > 0 ? x : 0);
const DAY = 86400000;

function dateMs(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const t = Date.parse(s + 'T00:00:00Z');
  return isFinite(t) ? t : null;
}

export function check(profile, result) {
  const flags = [];
  const add = (code, severity, message) => flags.push({ code, severity, message });
  const p = profile || {};
  const days = Math.floor(n(p.window && p.window.days));
  const agents = p.agents || {};
  const peak = n(agents.peak_parallel);

  if (days < LIMITS.min_window_days) {
    add('window_too_short', 'reject', 'The window is ' + days + ' days. The leaderboard needs at least ' + LIMITS.min_window_days + '.');
  }

  const from = dateMs(p.window && p.window.from), to = dateMs(p.window && p.window.to);
  if (from !== null && to !== null) {
    const span = Math.round((to - from) / DAY);
    if (to < from) add('window_dates_reversed', 'reject', 'The window ends before it starts.');
    else if (Math.abs(span - days) > LIMITS.window_slack_days) add('window_dates_mismatch', 'reject', 'The window dates cover ' + span + ' days but the profile says ' + days + '.');
  }

  if (peak > LIMITS.peak_parallel_max) {
    add('peak_parallel_over_ceiling', 'reject', 'Peak parallel agents is ' + peak + '. The ceiling is ' + LIMITS.peak_parallel_max + '.');
  }

  // Agent time cannot exceed the hours in the window times the agents running at once.
  const hoursCap = Math.max(days, 1) * 24 * Math.max(1, Math.min(peak, LIMITS.peak_parallel_max));
  const total = n(agents.active_hours);
  if (total > hoursCap) {
    add('active_hours_over_cap', 'reject', 'Agent active hours (' + Math.round(total) + ') are more than days x 24 x peak parallel (' + hoursCap + ').');
  }
  let deptSum = 0;
  for (const d of Object.values(p.departments || {})) deptSum += n(d && d.active_hours);
  if (deptSum > hoursCap) {
    add('department_hours_over_cap', 'reject', 'Department active hours add up to ' + Math.round(deptSum) + ', more than days x 24 x peak parallel (' + hoursCap + ').');
  }

  if (result) {
    if (result.measured_only !== true) {
      add('not_measured_only', 'reject', 'Ranking needs the measured only result.');
    }
    const lev = result.leverage && n(result.leverage.mid);
    if (lev > LIMITS.leverage_hold) {
      add('leverage_held', 'hold', 'Leverage is ' + Math.round(lev) + 'x per person, above ' + LIMITS.leverage_hold + 'x. A person checks it before it shows.');
    }
    if (!(result.agent_ee && n(result.agent_ee.mid) > 0)) {
      add('no_measured_work', 'info', 'No measured agent work. The entry shows EEH equal to the number of humans.');
    }
  }

  const ok = !flags.some(f => f.severity === 'reject');
  const held = ok && flags.some(f => f.severity === 'hold');
  return { ok, held, flags };
}

// ---- Display name and company rules (shared by the Action and the web form) ----

const NAME_MAX = 40;
const NAME_CHARS = /^[\p{L}\p{N} .'&_-]+$/u;
const LOOKS_LIKE_URL = /(https?|ftp|mailto|javascript|data)\s*:|www\.|[\p{L}\p{N}-]\.(com|net|org|io|ai|co|dev|app|xyz|me|info|biz|ly|gg|so|sh|to|tv|us|uk|fr|de|nl|be|es|it|pt)\b/iu;

/**
 * cleanLabel(raw) -> { value: string | null, reason: string | null }
 * Empty input gives { value: null, reason: null }. A refused label gives value null and a reason.
 */
export function cleanLabel(raw) {
  if (raw === undefined || raw === null) return { value: null, reason: null };
  let s = String(raw).normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (s === '' || s === '_No response_') return { value: null, reason: null };
  if (s.length > NAME_MAX) return { value: null, reason: 'longer than ' + NAME_MAX + ' characters' };
  if (!NAME_CHARS.test(s)) return { value: null, reason: 'only letters, digits, spaces and . \' & _ - are allowed' };
  if (LOOKS_LIKE_URL.test(s)) return { value: null, reason: 'links are not allowed' };
  return { value: s, reason: null };
}

export default { check, cleanLabel, bracketOf, BRACKETS, LIMITS, PERCENTILE_MIN_ENTRIES };
