// Employee Equivalent Headcount
// The company chart: AI employees per 100 staff at well-known companies, from public statements (web/data/agents.json).
// One row per company. The row is a <details>, so a tap or click opens the statement, the sum and the sources.
// Rows with `ranked: true` get a rank. The rest sit in their own block under it, hatched, with an asterisk and no rank.
// Every figure on screen comes from the data file. No count and no company name is typed here.
// Pure functions that return markup, so Node tests can read them. No inline style attributes (CSP).

import { esc } from './iso.js';
import { COPY } from './copy.js';
import { PATHS } from './paths.js';
import { logAxis, barSvg, axisSvg, per100Svg, sig2 } from './bars.js';

COPY.agents = {
  figure: 'FIGURE 1',
  title: 'Which company has the most AI employees per 100 staff?',
  lede: 'From public statements about their agent programs, 2025 and 2026. We scanned none of these companies.',
  hint: 'Open a company to see what it said, the sum and the source.',
  axis: 'AI employees per 100 staff, log scale. Each line is ten times the one before.',
  legendBar: 'Estimate',
  legendBand: 'Low to high',
  legendHatch: 'Rests on an assumption',
  unranked: 'Unranked, the public statement needs an assumption (A to Z)',
  colValue: 'Per 100 staff',
  band: (lo, hi) => (lo === hi ? lo : lo + ' to ' + hi),
  sum: (people, agents, eeh) => [people, 'people', agents, 'AI employees', eeh, 'EEH'],
  picture: v => 'For every 100 staff, ' + v + (+v === 1 ? ' AI employee' : ' AI employees'),
  label: (name, v, lo, hi) => name + ', ' + v + ' AI employees per 100 staff, low ' + lo + ', high ' + hi + '.',
  rankLabel: n => 'Rank ' + n + '. ',
  noRank: 'No rank. ',
  said: 'What they said',
  program: 'What it covers',
  counted: 'How we count it',
  note: 'Note',
  headcount: 'Staff',
  reason: 'Why it has no rank',
  bandDt: 'Low to high',
  bandDd: (lo, hi) => lo + ' to ' + hi + ' AI employees',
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

/** Ranked rows (most AI employees per 100 staff first) and the unranked rows (A to Z). Split on the `ranked` field only. */
export function agentRows(data) {
  const all = data.companies.map(c => ({ c, p: per100(c), eeh: c.humans + c.agent_fte.mid }));
  return {
    ranked: all.filter(r => r.c.ranked).sort((a, b) => b.p.mid - a.p.mid),
    unranked: all.filter(r => !r.c.ranked).sort((a, b) => a.c.name.localeCompare(b.c.name, 'en'))
  };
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

function row(r, rank, ax) {
  const { c, p } = r, f = c.agent_fte, un = !rank, v = sig2(p.mid), note = noteOf(c);
  const pic = per100Svg(p.mid, { hatch: un, u: 11 });
  const [pn, pt, an, at, en, et] = A.sum(big(c.humans), big(f.mid), big(r.eeh));
  const srcs = c.src.filter(safe);
  const dd = (dt, text) => (text ? `<div><dt>${esc(dt)}</dt><dd>${esc(text)}</dd></div>` : '');
  return `<li class="co${un ? ' co-un' : ''}${note ? ' noted' : ''}" data-id="${esc(c.id)}"><details name="company"><summary>
      <span class="sr">${esc((rank ? A.rankLabel(rank) : A.noRank) + A.label(c.name, v, sig2(p.low), sig2(p.high)))}</span>
      <span class="co-rank" aria-hidden="true">${rank || ''}</span>
      <span class="co-name" aria-hidden="true">${logoHtml(c)}<span>${esc(c.name)}${un ? '*' : ''}</span></span>
      <span class="co-bar" aria-hidden="true">${barSvg(p, ax, { hatch: un })}</span>
      <span class="co-val" aria-hidden="true"><b>${esc(v)}</b><small>${esc(A.band(sig2(p.low), sig2(p.high)))}</small></span>
      <svg class="chev" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>
      ${note ? `<span class="co-note">${esc(note)}</span>` : ''}
    </summary>
    <div class="co-body">
      <figure class="co-pic">${pic.svg}<figcaption>${esc(A.picture(v))}</figcaption></figure>
      <div class="co-txt">
        <p class="sum"><span><b>${pn}</b> ${pt}</span> <i aria-label="plus">+</i> <span class="ai"><b>${an}</b> ${at}</span> <i aria-label="equals">=</i> <span><b>${en}</b> ${et}</span></p>
        <dl>
          ${dd(A.program, c.program)}
          ${dd(A.said, c.statement)}
          ${dd(A.counted, c.how)}
          ${dd(A.bandDt, A.bandDd(big(f.low), big(f.high)))}
          ${dd(A.headcount, c.humans_note)}
          ${dd(A.note, c.flag && c.flag.text)}
          ${un ? dd(A.reason, c.unranked_reason) : ''}
          <div><dt>${esc(A.sources)}</dt><dd class="srcs">${srcs.map(link).join('')}</dd></div>
        </dl>
      </div>
    </div></details></li>`;
}

/** The whole company chart as HTML. */
export function agentsHtml(data) {
  const { ranked, unranked } = agentRows(data), m = data.meta || {};
  const ax = logAxis([...ranked, ...unranked].flatMap(r => [r.p.low, r.p.mid, r.p.high]));
  const axis = `<div class="co-axis" aria-hidden="true">${axisSvg(ax, t => t.toLocaleString('en-US'))}</div>`;
  const key = { low: ax.lo * 3, mid: ax.hi / 6, high: ax.hi / 2 };
  return `<div class="fig-h"><span class="n">${esc(A.figure)}</span></div>
    <h2>${esc(A.title)}</h2>
    <p class="fig-lede">${esc(A.lede)}</p>
    <p class="hand">${esc(A.hint)}</p>
    <ol class="cos">${ranked.map((r, i) => row(r, i + 1, ax)).join('')}</ol>
    ${axis}
    ${unranked.length ? `<h3 class="co-sub">* ${esc(A.unranked)}</h3>
    <ul class="cos">${unranked.map(r => row(r, 0, ax)).join('')}</ul>
    ${axis}` : ''}
    <div class="key"><span><span class="key-bar">${barSvg(key, { ...ax, ticks: [] }, { h: 12 })}</span>${esc(A.legendBar)}</span><span><svg width="40" height="14" aria-hidden="true"><g stroke="#141210" stroke-width="2.2" stroke-linecap="round"><path d="M2 7H38M2 2V12M38 2V12"/></g></svg>${esc(A.legendBand)}</span><span>${esc(A.axis)}</span></div>
    ${(m.rules || []).length ? `<details class="rules"><summary>${esc(A.rules)}</summary><ul>${m.rules.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${(m.dropped || []).length ? `<p><strong>${esc(A.dropped)}.</strong> ${esc(m.dropped.join('. '))}.</p>` : ''}<p><a class="more-a" href="${esc(PATHS.methodChart)}">${esc(A.method)}</a></p><p>${esc(A.logos)}</p></details>` : `<p class="small">${esc(A.logos)}</p>`}`;
}

/** The data file. app.js loads it once and also prints meta.floors in the definition. */
export async function load() {
  const r = await fetch(new URL('./data/agents.json', import.meta.url));
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}

/** mount(el) draws the chart from the data file. */
export async function mount(el, opts = {}) { el.innerHTML = agentsHtml(opts.data || await load()); }

export default { agentsHtml, agentRows, per100, logoHtml, load, mount };
