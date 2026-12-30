// Raise your number. Employee Equivalent Headcount by David Arnoux · heyarnoux.com
// Tools and practices GenAI Circle members share (web/data/recs.json), shown two ways:
//   1. under each empty or thin desk, up to 3 that move that desk's own counted output (recsForRole, recBlockHtml)
//   2. the "Raise your number" list: scan coverage fixes first, then recs ranked by the empty desks they fill (rankRecs, raiseHtml)
// A recommendation raises the number only when it ships more finished work the scanner counts. Agent hours, sessions and
// subagent runs are never a target. The copy says so and never names a gain.
// Pure functions that return markup, so Node tests can render them. No inline style attributes (CSP), every string escaped.

import { COPY, BRAND } from './copy.js';

export const EFFORTS = ['an hour', 'a day', 'a week'];
export const MAX_PER_DESK = 3, TOP_N = 5;

COPY.recs = {
  figure: 'GENAI CIRCLE',
  figureSub: 'tools and habits members share',
  title: 'Raise your number',
  lead: 'Your number counts the finished work the scanner can see in your logs. Start by making sure it sees all of it. The tools and habits below come from what GenAI Circle members share, ranked by the empty desks they fill in this scan. Each one counts only when it ships more of that work, so we put no figure on it. Check the work before you count on it.',
  firstKicker: 'Start here',
  firstTitle: 'Scan every machine your agents run on and merge the scans.',
  firstBody: 'Each laptop, server or second account keeps its own logs. The scanner reads only the machine it runs on. Scan each one with -\u2060-\u2060ledger over the same days. Copy the profiles with their ledger files to one machine and merge them.',
  mergeFiles: ' laptop.json server.json',
  topTitle: 'What to try next',
  coverageTag: 'Scan coverage',
  moves: label => 'Moves ' + label + '.',
  fills: titles => 'Fills ' + titles.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.',
  effort: e => 'Takes ' + e,
  deskHead: 'From GenAI Circle',
  none: 'No GenAI Circle tool fits the empty desks in this scan yet.',
  source: 'Source',
  now: {
    zero: 'None in this scan.',
    perMonth: (n, label) => 'About ' + n + ' ' + label + ' a month now.',
    codexYes: 'Codex logs are already in this scan.',
    codexNo: 'No Codex logs in this scan.'
  }
};
const R = COPY.recs;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = v => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
const safe = u => /^https:\/\/[^\s"<>]+$/.test(u);
const round = x => (x >= 10 ? Math.round(x).toLocaleString('en-US') : String(+x.toFixed(1)));
const DEPTS = ['product_eng', 'marketing', 'sales', 'ops_finance', 'people', 'unclassified'];

/** The merge command for the first coverage fix. Public: the npx form. Private repo: the local form the README uses. */
export function mergeCommand(brand = BRAND) {
  return brand.cliPublic ? 'npx eeh merge' : 'node cli/index.js merge';
}

/** Counter key and per month reference for every artifact key that is a desk counter in the reference org. */
function artifactRefs(ref) {
  const out = {};
  for (const r of (ref && ref.roles) || []) out[r.counter] = { per_month: r.assumed_volume.per_month, label: r.assumed_volume.unit };
  return out;
}

/** The counter a desk is judged on: gaps carry it as suggestion.raises, the reference org as counter. */
const counterOf = role => (role && ((role.suggestion && role.suggestion.raises) || role.counter)) || null;

/** true when the rec moves this desk's own counted output. The only way a rec may claim a desk. */
export const movesDesk = (rec, role) => { const c = counterOf(role); return !!c && rec.roles.includes(role.id) && rec.moves.includes('artifacts.' + c); };

/** Where one scanned input sits now. Artifact counters and the Codex coverage flag only. ratio 0 = nothing in the scan. */
export function signalOf(key, profile, days, data, ref) {
  const d = Math.max(1, num(days) || num(profile && profile.window && profile.window.days) || 1);
  if (key === 'sources.codex.used') {
    const used = !!(profile && profile.sources && profile.sources.codex && profile.sources.codex.used);
    return { key, ratio: used ? 1 : 0, label: 'Codex logs', now: used ? R.now.codexYes : R.now.codexNo };
  }
  if (key.startsWith('artifacts.')) {
    const k = key.slice(10);
    let v = 0;
    for (const dep of DEPTS) v += num(profile && profile.departments && profile.departments[dep] && profile.departments[dep].artifacts && profile.departments[dep].artifacts[k]);
    const a = artifactRefs(ref)[k];
    const pm = v * 30 / d;
    const label = a ? a.label : k.replace(/_/g, ' ');
    return { key, ratio: a ? pm / a.per_month : 1, label, now: v ? R.now.perMonth(round(pm), label) : R.now.zero };
  }
  return { key, ratio: 1, label: key, now: '' };
}

/** Up to `max` recommendations for one desk (a role from findGaps): only the ones that move its counter. Quicker first, then file order. */
export function recsForRole(role, data, max = MAX_PER_DESK) {
  const list = ((data && data.recs) || []).map((rec, i) => ({ rec, i })).filter(x => movesDesk(x.rec, role));
  list.sort((a, b) => EFFORTS.indexOf(a.rec.effort) - EFFORTS.indexOf(b.rec.effort) || a.i - b.i);
  return list.slice(0, max).map(x => x.rec);
}

/** Coverage fixes this profile needs after the merge: an item with `when` shows only while that source is missing. */
export function coverageFor(profile, data) {
  return ((data && data.coverage) || []).filter(c => !c.always && c.when).filter(c => {
    const [, src] = c.when.split('.');
    return !(profile && profile.sources && profile.sources[src] && profile.sources[src].used);
  });
}

/**
 * The ranked list. Coverage fixes come first. Then every rec that fills at least one open desk (empty, thin or not
 * visible) by moving that desk's counter, ranked by the relevance of the desks it fills, then how many, then effort,
 * then file order. Returns [{ kind, rec, signal, moved, fills }] with at most `n` recs after the coverage fixes.
 */
export function rankRecs(profile, gaps, data, ref, n = TOP_N) {
  const days = (gaps && gaps.days) || (profile && profile.window && profile.window.days) || 1;
  const weights = (ref && ref.relevance_weights) || { core: 3, useful: 1.5, optional: 0.3 };
  const open = [...((gaps && gaps.gaps) || []), ...((gaps && gaps.not_visible) || [])];
  const cover = coverageFor(profile, data).map(c => ({ kind: 'coverage', rec: c, signal: signalOf(c.when, profile, days, data, ref), moved: null, fills: [] }));
  const rows = ((data && data.recs) || []).map((rec, i) => {
    const filled = open.filter(r => movesDesk(rec, r));
    const fit = filled.reduce((s, r) => s + (weights[r.relevance] || 0), 0);
    const first = filled[0];
    const signal = first ? signalOf('artifacts.' + counterOf(first), profile, days, data, ref) : null;
    return { kind: 'rec', rec, i, signal, moved: signal ? signal.label : null, fills: filled.map(r => r.title), fit, count: filled.length };
  }).filter(r => r.count > 0);
  rows.sort((a, b) => b.fit - a.fit || b.count - a.count || EFFORTS.indexOf(a.rec.effort) - EFFORTS.indexOf(b.rec.effort) || a.i - b.i);
  return [...cover, ...rows.slice(0, n).map(({ kind, rec, signal, moved, fills }) => ({ kind, rec, signal, moved, fills }))];
}

const linkTitle = rec => (rec.link && safe(rec.link)
  ? `<a class="rc-a" href="${esc(rec.link)}" rel="noopener noreferrer" target="_blank">${esc(rec.title)}</a>`
  : `<span class="rc-a">${esc(rec.title)}</span>`);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'link'; } };
const sourceHtml = rec => (rec.source && safe(rec.source) && rec.source !== rec.link
  ? `<span>${esc(R.source)} <a href="${esc(rec.source)}" rel="noopener noreferrer" target="_blank">${esc(host(rec.source))}</a></span>` : '');

/** The block under one desk card: up to 3 recommendations. Empty string when none fit. */
export function recBlockHtml(list) {
  if (!list || !list.length) return '';
  const items = list.slice(0, MAX_PER_DESK).map(rec => `<li class="rc-item">${linkTitle(rec)}<p>${esc(rec.how)}</p><p class="rc-meta"><span class="rc-eff">${esc(R.effort(rec.effort))}</span>${sourceHtml(rec)}</p></li>`);
  return `<div class="rc-desk"><p class="rc-h">${esc(R.deskHead)}</p><ul class="rc-list">${items.join('')}</ul></div>`;
}

/** The "Raise your number" section body. */
export function raiseHtml(ranked, data, o = {}) {
  const cmd = o.cmd || mergeCommand();
  // the always-on coverage fix (merge every machine) leads the section, its words from recs.json when present
  const lead = ((data && data.coverage) || []).find(c => c.always) || { title: R.firstTitle, how: R.firstBody };
  const items = (ranked || []).map((r, i) => {
    const meta = r.kind === 'coverage'
      ? `<span class="rc-eff">${esc(R.coverageTag)}</span><span>${esc(r.signal.now)}</span>`
      : `<span class="rc-eff">${esc(R.effort(r.rec.effort))}</span><span>${esc(R.moves(r.moved))} ${esc(r.signal.now)}</span>${r.fills.length ? `<span>${esc(R.fills(r.fills))}</span>` : ''}`;
    return `<li class="rc-top-item${r.kind === 'coverage' ? ' rc-cov' : ''}"><span class="rc-n">${i + 1}</span><div class="rc-body">${linkTitle(r.rec)}<p>${esc(r.rec.how)}</p><p class="rc-meta">${meta}${sourceHtml(r.rec)}</p></div></li>`;
  });
  return `<div class="fig-h"><span class="n">${esc(R.figure)}</span><span class="t">${esc(R.figureSub)}</span></div>
<h2 class="rc-title">${esc(R.title)}</h2>
<p class="rc-lead">${esc(R.lead)}</p>
<div class="rc-first"><p class="rc-k">${esc(R.firstKicker)}</p><h3>${esc(lead.title)}</h3><p>${esc(lead.how)}</p><pre class="rc-cmd"><code>${esc(cmd + R.mergeFiles)}</code></pre></div>
<h3 class="rc-sub">${esc(R.topTitle)}</h3>
${items.length ? `<ol class="rc-top">${items.join('')}</ol>` : `<p>${esc(R.none)}</p>`}`;
}

export default { recsForRole, rankRecs, coverageFor, movesDesk, recBlockHtml, raiseHtml, signalOf, mergeCommand, EFFORTS, MAX_PER_DESK, TOP_N };
