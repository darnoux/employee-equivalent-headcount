// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// The primary company chart: our guesses of agent FTE at well-known companies, from public statements.
// Each card carries the company logo (monochrome Simple Icons SVG, CC0, saved under web/img/logos/) or a plain wordmark.
// One isometric card per company, drawn like the first screen cards. The tower stacks the people in cream
// at the base and the agent FTE in pink on top, at a scale stated under each card. The big number is EEH.
// Rows that rest on a share of code times an assumed engineering headcount draw hatched pink and stay unranked.
// Pure functions that return markup, so Node tests can count the cubes. No inline style attributes (CSP).
// Each card has three parts (head, picture, rest). book.css lines them up across a row with a subgrid, so the header,
// the big number and the tower base sit at the same height on every card in the row.

import { esc } from './iso.js';
import { COPY } from './copy.js';
import { towerSvg, legendHtml } from './examples.js';

COPY.agents = {
  kicker: 'BENCHMARKS · OUR GUESSES FROM PUBLIC STATEMENTS',
  title: 'Our guesses of Employee Equivalent Headcount at well-known companies',
  lede: 'These are guesses. Each card turns one public statement about one agent program into full-time equivalents with the EEH rules. The tower stacks the people in cream and the agent FTE in pink, at the scale written under each card. The big number is people plus agent FTE.',
  floors: 'Company figures are floors from public statements about one program each. A scan reads every agent log.',
  unchecked: 'No logs were scanned, so by our own rules these are unchecked readings.',
  logos: 'Logos belong to their owners. No affiliation.',
  guess: 'Guess from public statements',
  hatched: 'Assumed engineering share',
  flags: { walked_back: 'Partly walked back' },
  team: 'Team',
  agents: 'Agents',
  eehK: 'Employee equivalent',
  people: n => n.toLocaleString('en-US') + ' people',
  agentV: n => '+' + n.toLocaleString('en-US') + ' FTE',
  per100: n => n + ' agent FTE per 100 people',
  band: (lo, hi) => 'band ' + lo + ' to ' + hi,
  scale: u => '1 cube = ' + u.toLocaleString('en-US') + (u === 1 ? ' person' : ' people') + ' or agent FTE',
  legendAgents: 'agent FTE',
  legendHatched: 'agent FTE, assumed share',
  thin: (pct, u, z) => 'Agents are ' + pct + ' percent of this tower, too thin to draw at 1 cube = ' + u.toLocaleString('en-US') + ' people. The pink stack beside it is magnified, 1 pink cube = ' + z.toLocaleString('en-US') + ' agent FTE.',
  zoom: z => 'magnified ' + z + 'x',
  label: (name, people, agents, eeh, u) => name + '. Our guess. ' + people + ' people plus ' + agents + ' agent FTE, Employee Equivalent Headcount ' + eeh + '. 1 cube = ' + u + ' people.',
  unranked: 'Unranked. These cards rest on a share of code times an assumed engineering headcount, so the pink cubes are hatched.',
  how: 'How this card is counted',
  said: 'What they said',
  counted: 'How EEH counts it',
  headcount: 'Headcount',
  source: 'Source',
  sources: 'Sources',
  dropped: 'Left out',
  rules: 'Rules',
  rank: n => '#' + n
};
const A = COPY.agents;

/** Cube scales: the smallest one that keeps the tower at MAX_CUBES or fewer, so the pink part draws as large as it honestly can. */
export const SCALES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
export const MAX_CUBES = 100, MAX_ZOOM = 6, CO_CUBE = 14, ZOOM_CUBE = 10;

/** Agent FTE per 100 employees, low mid high. */
export function per100(c) {
  const k = 100 / c.humans;
  return { low: c.agent_fte.low * k, mid: c.agent_fte.mid * k, high: c.agent_fte.high * k };
}

/**
 * The drawing plan for one company. People and agent FTE use the same scale, each rounded on its own.
 * When the agent FTE is under one cube at that scale, no pink cube is drawn on the tower (drawing one would
 * exaggerate it). The card says so and shows the agent part magnified at a second stated scale instead.
 */
export function companyPlan(c) {
  const people = c.humans, agents = c.agent_fte.mid;
  const unit = SCALES.find(u => Math.round(people / u) + Math.round(agents / u) <= MAX_CUBES) || SCALES[SCALES.length - 1];
  const thin = agents > 0 && agents / unit < 1;
  const peopleCubes = Math.max(1, Math.round(people / unit)), agentCubes = thin ? 0 : Math.round(agents / unit);
  let zoom = null;
  if (thin) {
    const z = SCALES.find(u => Math.round(agents / u) <= MAX_ZOOM);
    zoom = { unit: z, cubes: Math.max(1, Math.round(agents / z)) };
  }
  return { unit, peopleCubes, agentCubes, thin, share: agents / (people + agents), zoom, eeh: people + agents };
}

/** Ranked rows (sorted by agent FTE per 100 employees, high to low) and the hatched unranked rows. */
export function agentRows(data) {
  const all = data.companies.map(c => ({ c, p: per100(c), eeh: c.humans + c.agent_fte.mid, plan: companyPlan(c) }));
  const by = (a, b) => b.p.mid - a.p.mid;
  return { ranked: all.filter(r => r.c.ranked).sort(by), unranked: all.filter(r => !r.c.ranked).sort(by) };
}

const n2 = x => {
  if (x >= 100) return Math.round(x).toLocaleString('en-US');
  if (x >= 10) return String(Math.round(x));
  return String(+x.toPrecision(2));
};
const big = x => Math.round(x).toLocaleString('en-US');
const pctTxt = x => String(+(x * 100).toPrecision(2));
const safe = u => /^https:\/\/[^\s"<>]+$/.test(u);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'link'; } };
const link = u => `<a href="${esc(u)}" rel="noopener noreferrer" target="_blank">${esc(host(u))}</a>`;

/** The company mark and name: a local monochrome SVG next to the name when the data names one, otherwise the name set as a plain wordmark in the card font. */
export function logoHtml(c) {
  const ok = typeof c.logo === 'string' && /^img\/logos\/[a-z0-9-]+\.svg$/.test(c.logo);
  return ok
    ? `<img class="ag-logo" src="${esc(c.logo)}" width="28" height="28" alt=""><span class="ag-name">${esc(c.name)}</span>`
    : `<span class="ag-name ag-word">${esc(c.name)}</span>`;
}

function card(r, rank) {
  const c = r.c, f = c.agent_fte, pl = r.plan, hatched = !c.ranked;
  const tower = towerSvg(pl.peopleCubes + pl.agentCubes, CO_CUBE, { people: pl.peopleCubes, hatch: hatched });
  const zoom = pl.zoom ? towerSvg(pl.zoom.cubes, ZOOM_CUBE, { people: 0, hatch: hatched }) : null;
  const tags = [`<span class="ag-tag ag-guess">${esc(A.guess)}</span>`];
  if (hatched) tags.push(`<span class="ag-tag ag-hatch">${esc(A.hatched)}</span>`);
  if (c.flag) tags.push(`<span class="ag-tag ag-flag">${esc(A.flags[c.flag.code] || c.flag.text)}</span>`);
  const srcs = c.src.filter(safe);
  return `<li class="ag-card${hatched ? ' ag-unranked' : ''}" data-id="${esc(c.id)}" data-unit="${pl.unit}" data-people="${tower.people}" data-agents="${tower.agents}" data-zoom="${pl.zoom ? pl.zoom.unit : 0}" data-zoom-agents="${zoom ? zoom.agents : 0}">
    <div class="ag-head">
      <div class="ag-tags">${tags.join('')}</div>
      <h3>${rank ? `<span class="ag-rank">${esc(A.rank(rank))}</span>` : ''}${logoHtml(c)}</h3>
    </div>
    <span class="sr">${esc(A.label(c.name, big(c.humans), big(f.mid), big(r.eeh), big(pl.unit)))}</span>
    <div class="ag-pic" aria-hidden="true">
      <div class="ag-team">
        <span class="ex-k">${esc(A.team)}</span><span class="ag-v">${esc(A.people(c.humans))}</span>
        <span class="ex-k">${esc(A.agents)}</span><span class="ag-v ag-va">${esc(A.agentV(f.mid))}</span>
      </div>
      <div class="ag-eeh"><span class="ex-k">${esc(A.eehK)}</span><span class="ag-n">${esc(big(r.eeh))}</span>
        <span class="ag-towers">${zoom ? `<span class="ag-zoom">${zoom.svg}<span class="ag-zk">${esc(A.zoom(pl.unit / pl.zoom.unit))}</span></span>` : ''}${tower.svg}</span>
      </div>
    </div>
    <div class="ag-rest">
    <p class="ag-scale"><span>${esc(A.scale(pl.unit))}</span>${legendHtml(hatched ? { hatched: A.legendHatched } : { agents: A.legendAgents })}</p>
    ${pl.thin ? `<p class="ag-thin">${esc(A.thin(pctTxt(pl.share), pl.unit, pl.zoom.unit))}</p>` : ''}
    <p class="ag-per">${esc(A.per100(n2(r.p.mid)))} · ${esc(A.band(big(f.low), big(f.high)))}</p>
    ${c.flag ? `<p class="ag-flagtxt">${esc(c.flag.text)}</p>` : ''}
    <p class="ag-src"><span>${esc(A.source)}</span>${srcs.length ? link(srcs[0]) : ''}</p>
    <details class="ag-how"><summary>${esc(A.how)}</summary>
      <dl><dt>${esc(A.said)}</dt><dd>${esc(c.statement)}</dd><dt>${esc(A.counted)}</dt><dd>${esc(c.how)}</dd><dt>${esc(A.headcount)}</dt><dd>${esc(c.humans_note)}</dd></dl>
      <p class="ag-src"><span>${esc(A.sources)}</span>${srcs.map(link).join('')}</p>
    </details>
    </div>
  </li>`;
}

/** The whole company chart as HTML. */
export function agentsHtml(data) {
  const { ranked, unranked } = agentRows(data);
  const m = data.meta;
  return `<div class="ag">
    <p class="bn-kick">${esc(A.kicker)}</p>
    <h2>${esc(A.title)}</h2>
    <p>${esc(A.lede)}</p>
    <p class="bn-warn">${esc(A.floors)} ${esc(A.unchecked)}</p>
    <p class="ag-logos-note">${esc(A.logos)}</p>
    <ol class="ag-grid">${ranked.map((r, i) => card(r, i + 1)).join('')}</ol>
    <p class="ag-sub">${esc(A.unranked)}</p>
    <ul class="ag-grid">${unranked.map(r => card(r, 0)).join('')}</ul>
    <details class="ag-how ag-rules"><summary>${esc(A.rules)}</summary><ul>${m.rules.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p><strong>${esc(A.dropped)}.</strong> ${esc(m.dropped.join('. '))}.</p></details>
  </div>`;
}

export default { agentsHtml, agentRows, companyPlan, per100, logoHtml, SCALES, MAX_CUBES };
