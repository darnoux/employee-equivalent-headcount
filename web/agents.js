// Employee Equivalent Headcount
// The company chart: AI employees at well-known companies, from public statements (web/data/agents.json).
// A switch sorts it by total or by AI employees per 100 staff. Total comes first.
// One row per company. The row is a <details>, so a tap or click opens the statement, the sum and the sources.
// All companies sit in one list, largest first. Rows with `ranked: true` are numbered in that order. The rest keep their
// place, hatched, with an asterisk and no number.
// Every figure on screen comes from the data file. No count and no company name is typed here.
// Pure functions that return markup, so Node tests can read them. No inline style attributes (CSP).

import { esc } from './iso.js';
import { COPY } from './copy.js';
import { PATHS } from './paths.js';
import { logAxis, barSvg, axisSvg, per100Svg, sig2 } from './bars.js';

COPY.agents = {
  figure: 'FIGURE 1',
  title: 'Which company has the most AI employees?',
  lede: 'From public statements about their agent programs, 2025 and 2026. We scanned none of these companies.',
  hint: 'Open a company to see what it said, the sum and the source.',
  by: 'Show',
  total: 'Total',
  per100: 'Per 100 staff',
  axisTotal: 'AI employees, log scale. Each line is ten times the one before.',
  axisPer100: 'AI employees per 100 staff, log scale. Each line is ten times the one before.',
  legendBar: 'Estimate',
  legendBand: 'Low to high',
  legendHatch: 'Rests on an assumption',
  band: (lo, hi) => (lo === hi ? lo : lo + ' to ' + hi),
  sum: (people, agents, eeh) => [people, 'people', agents, 'AI employees', eeh, 'EEH'],
  picture: v => 'For every 100 staff, ' + v + (+v === 1 ? ' AI employee' : ' AI employees'),
  unit: { total: 'AI employees', per100: 'AI employees per 100 staff' },
  label: (name, v, unit, lo, hi) => name + ', ' + v + ' ' + unit + ', low ' + lo + ', high ' + hi + '.',
  rankLabel: n => 'Rank ' + n + '. ',
  rankDt: 'Rank',
  rankDd: (t, p, n) => t + ' of ' + n + ' by total, ' + p + ' of ' + n + ' per 100 staff',
  noRank: 'No rank. ',
  said: 'What they said',
  program: 'What it covers',
  counted: 'How we count it',
  note: 'Note',
  headcount: 'Staff',
  reason: 'Why it has no rank',
  range: (v, lo, hi) => v + ', range ' + lo + ' to ' + hi,
  sources: 'Sources',
  logos: 'Logos belong to their owners. No affiliation.',
  dropped: 'Left out',
  rules: 'Rules for these figures',
  method: 'Read the method for these figures'
};
const A = COPY.agents;

/** AI employees per 100 staff, low mid high. */
export function per100(c) {
  const k = 100 / c.humans;
  return { low: c.agent_fte.low * k, mid: c.agent_fte.mid * k, high: c.agent_fte.high * k };
}

export const MODES = ['total', 'per100'];
const val = (r, mode) => (mode === 'total' ? r.c.agent_fte : r.p);

/** Every company in one list, largest first in the active figure. Only rows with `ranked` count for the rank numbers. */
export function agentRows(data, mode = MODES[0]) {
  const all = data.companies.map(c => ({ c, p: per100(c), eeh: c.humans + c.agent_fte.mid, rank: {} }));
  for (const m of MODES) {
    let n = 0;
    all.sort((a, b) => val(b, m).mid - val(a, m).mid).forEach(r => { r.rank[m] = r.c.ranked ? ++n : 0; });
  }
  return all.sort((a, b) => val(b, mode).mid - val(a, mode).mid);
}

const big = x => Math.round(x).toLocaleString('en-US');
const safe = u => /^https:\/\/[^\s"<>]+$/.test(u);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'link'; } };
const link = u => `<a href="${esc(u)}" rel="noopener noreferrer" target="_blank">${esc(host(u))}</a>`;

// a logo file that only spells the name is unreadable at 24 px, so the name stands alone
const WORDMARKS = ['img/logos/coinbase.svg'];
/** The company mark: a local monochrome SVG when the data names one, otherwise nothing and the name stands alone. */
export function logoHtml(c) {
  const ok = typeof c.logo === 'string' && !WORDMARKS.includes(c.logo) && /^img\/logos\/[a-z0-9-]+\.svg$/.test(c.logo);
  return ok ? `<img class="co-logo" src="${esc(c.logo)}" width="24" height="24" alt="">` : '';
}

/** The one note line under a row: the short chart note, or for an unranked row the reason it has no rank. */
export const noteOf = c => [c.chart_note || c.note || '', c.ranked ? '' : c.unranked_reason || ''].filter(Boolean).join('. ');

const FMT = { total: big, per100: sig2 };

function row(r, mode, ax, n) {
  const { c, p } = r, f = c.agent_fte, rank = r.rank[mode], un = !rank, note = noteOf(c);
  const x = val(r, mode), [lo, v, hi] = [x.low, x.mid, x.high].map(FMT[mode]);
  const range = (b, fmt) => A.range(fmt(b.mid), fmt(b.low), fmt(b.high));
  const pic = per100Svg(p.mid, { hatch: un, u: 11 });
  const [pn, pt, an, at, en, et] = A.sum(big(c.humans), big(f.mid), big(r.eeh));
  const srcs = c.src.filter(safe);
  const dd = (dt, text) => (text ? `<div><dt>${esc(dt)}</dt><dd>${esc(text)}</dd></div>` : '');
  return `<li class="co${un ? ' co-un' : ''}${note ? ' noted' : ''}" data-id="${esc(c.id)}"><details name="company"><summary>
      <span class="sr">${esc((rank ? A.rankLabel(rank) : A.noRank) + A.label(c.name, v, A.unit[mode], lo, hi))}</span>
      <span class="co-rank" aria-hidden="true">${rank || ''}</span>
      <span class="co-name" aria-hidden="true">${logoHtml(c)}<span>${esc(c.name)}${un ? '*' : ''}</span></span>
      <span class="co-bar" aria-hidden="true">${barSvg(x, ax, { hatch: un })}</span>
      <span class="co-val" aria-hidden="true"><b>${esc(v)}</b><small>${esc(A.band(lo, hi))}</small></span>
      <svg class="chev" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>
      ${note ? `<span class="co-note">${esc(note)}</span>` : ''}
    </summary>
    <div class="co-body">
      <figure class="co-pic">${pic.svg}<figcaption>${esc(A.picture(sig2(p.mid)))}</figcaption></figure>
      <div class="co-txt">
        <p class="sum"><span><b>${pn}</b> ${pt}</span> <i aria-label="plus">+</i> <span class="ai"><b>${an}</b> ${at}</span> <i aria-label="equals">=</i> <span><b>${en}</b> ${et}</span></p>
        <dl>
          ${dd(A.program, c.program)}
          ${dd(A.said, c.statement)}
          ${dd(A.counted, c.how)}
          ${dd(A.unit.total, range(f, big))}
          ${dd(A.per100, range(p, sig2))}
          ${un ? '' : dd(A.rankDt, A.rankDd(r.rank.total, r.rank.per100, n))}
          ${dd(A.headcount, c.humans_note)}
          ${dd(A.note, c.flag && c.flag.text)}
          ${un ? dd(A.reason, c.unranked_reason) : ''}
          <div><dt>${esc(A.sources)}</dt><dd class="srcs">${srcs.map(link).join('')}</dd></div>
        </dl>
      </div>
    </div></details></li>`;
}

const axOf = (rows, mode) => logAxis(rows.flatMap(r => [val(r, mode).low, val(r, mode).mid, val(r, mode).high]));

/** The list and its axis for one switch position. */
export function listHtml(data, mode = MODES[0]) {
  const rows = agentRows(data, mode), ax = axOf(rows, mode), n = rows.filter(r => r.c.ranked).length;
  return `<ol class="cos">${rows.map(r => row(r, mode, ax, n)).join('')}</ol>
    <div class="co-axis" aria-hidden="true">${axisSvg(ax, t => t.toLocaleString('en-US'))}</div>`;
}
const axisNote = mode => (mode === 'total' ? A.axisTotal : A.axisPer100);

/** The whole company chart as HTML. */
export function agentsHtml(data, mode = MODES[0]) {
  const m = data.meta || {}, scale = logAxis([1, 100]);
  const key = hatch => `<span class="key-bar">${barSvg({ low: 6, mid: 20, high: 60 }, { ...scale, ticks: [] }, { h: 12, hatch })}</span>`;
  return `<div class="fig-h"><span class="n">${esc(A.figure)}</span></div>
    <h2>${esc(A.title)}</h2>
    <p class="fig-lede">${esc(A.lede)}</p>
    <div class="ct-bar-top"><div class="seg" role="group" aria-label="${esc(A.by)}">${MODES.map(x => `<button type="button" data-order="${x}" aria-pressed="${x === mode}">${esc(A[x])}</button>`).join('')}</div>
    <p class="hand">${esc(A.hint)}</p></div>
    ${m.unranked_note ? `<p class="co-star">${esc(m.unranked_note)}</p>` : ''}
    <div id="co-list">${listHtml(data, mode)}</div>
    <div class="key"><span>${key(false)}${esc(A.legendBar)}</span><span>${key(true)}${esc(A.legendHatch)}</span><span><svg width="40" height="14" aria-hidden="true"><g stroke="#141210" stroke-width="2.2" stroke-linecap="round"><path d="M2 7H38M2 2V12M38 2V12"/></g></svg>${esc(A.legendBand)}</span><span id="co-axis-note">${esc(axisNote(mode))}</span></div>
    ${(m.rules || []).length ? `<details class="rules"><summary>${esc(A.rules)}</summary><ul>${m.rules.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${(m.dropped || []).length ? `<p><strong>${esc(A.dropped)}.</strong> ${esc(m.dropped.join('. '))}.</p>` : ''}<p><a class="more-a" href="${esc(PATHS.methodChart)}">${esc(A.method)}</a></p><p>${esc(A.logos)}</p></details>` : `<p class="small">${esc(A.logos)}</p>`}`;
}

/** The data file. app.js loads it once and also prints meta.floors in the definition. */
export async function load() {
  const r = await fetch(new URL('./data/agents.json', import.meta.url));
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}

/** The switch position in an address. Anything unknown is the total. */
export const orderOf = search => (new URLSearchParams(search || '').get('by') === 'staff' ? 'per100' : 'total');

/** Draw the chart from the data file and wire the switch. The position lives in the address and an open row stays open. */
export async function mount(el, opts = {}) {
  const data = opts.data || await load();
  el.innerHTML = agentsHtml(data, orderOf(location.search));
  el.querySelectorAll('[data-order]').forEach(b => b.addEventListener('click', () => {
    const mode = b.dataset.order, list = el.querySelector('#co-list'), open = list.querySelector('details[open]');
    const id = open && open.closest('.co').dataset.id;
    el.querySelectorAll('[data-order]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    list.innerHTML = listHtml(data, mode);
    if (id) list.querySelector('[data-id="' + id + '"] details').open = true;
    el.querySelector('#co-axis-note').textContent = axisNote(mode);
    const q = new URLSearchParams(location.search);
    if (mode === 'per100') q.set('by', 'staff'); else q.delete('by');
    history.replaceState(null, '', location.pathname + (String(q) ? '?' + q : '') + location.hash);
  }));
}

export default { agentsHtml, listHtml, agentRows, orderOf, per100, logoHtml, load, mount, MODES };
