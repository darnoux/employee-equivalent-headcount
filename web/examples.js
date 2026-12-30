// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// The first screen examples: a few team cubes bottom left, the Employee Equivalent Headcount as a tall stepped cube tower
// on the right with the number above it. The tower stacks the team in cream at the base and the agent part in pink above it.
// Same cube size on every card, so the towers compare at a glance. Only examples with hero !== false show here.
// Pure functions that return markup, so Node tests can count the cubes without a browser.
// No inline style attributes: the page runs under a strict Content Security Policy.

import { COL, PAL, f, esc, cube } from './iso.js';
import { COPY } from './copy.js';

const C = 0.866;
const UNITS = [1, 10, 100, 1000, 10000, 100000];
const MAX_TOWER = 120, MAX_TEAM = 16, TEAM_ROW = 8;

/** One cube stands for 1, 10, 100 people: the smallest unit that keeps the tower and the team small enough to draw. */
export function exampleUnit(humans, eeh) {
  for (const u of UNITS) if (Math.round(eeh / u) <= MAX_TOWER && Math.round(humans / u) <= MAX_TEAM) return u;
  return UNITS[UNITS.length - 1];
}

/** Cubes for a value at a unit. Anything above zero shows at least one cube. */
export const cubesAt = (v, u) => (v > 0 ? Math.max(1, Math.round(v / u)) : 0);

/**
 * Stack n cubes into a stepped tower: tallest at the peak cell, one step down per cell away from it.
 * The first `people` cubes fill the base (lowest layer first, outer cells first) and stay cream.
 * Every cube above them is an agent cube and draws pink, so the agent part reads at a glance.
 * Returns [{ i, j, z, d, agent }] with exactly n cubes, in painter's order.
 */
export function towerCubes(n, people = 0) {
  if (!(n > 0)) return [];
  // Narrow footprint so the tower reads as a tall skyline: 32 cubes stand 9 high on 2 x 2 cells.
  const s = Math.max(1, Math.round(Math.cbrt(n / 4)));
  const p = Math.floor((s - 1) / 2);
  const cells = [];
  for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) cells.push({ i, j, d: Math.abs(i - p) + Math.abs(j - p), h: 0 });
  for (let k = 0; k < n; k++) {
    let best = cells[0];
    for (const c of cells) if (c.h + c.d < best.h + best.d || (c.h + c.d === best.h + best.d && c.d < best.d)) best = c;
    best.h++;
  }
  const out = [];
  for (const c of cells) for (let z = 0; z < c.h; z++) out.push({ i: c.i, j: c.j, z, d: c.d, agent: true });
  // people take each layer from the outside in (front first on a tie), so the agents keep the peak column and stay in view
  const np = Math.min(n, Math.max(0, Math.round(people)));
  [...out].sort((a, b) => a.z - b.z || b.d - a.d || (b.i + b.j) - (a.i + a.j) || a.i - b.i).forEach((c, k) => { c.agent = k >= np; });
  // painter's order: back to front, bottom to top
  return out.sort((a, b) => (a.i + a.j + a.z) - (b.i + b.j + b.z) || a.z - b.z);
}

const svgWrap = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" focusable="false">${inner}</svg>`;

/** One cube wrapped in a group tagged c-p (person) or c-a (agent), so tests count what is drawn. */
const tagged = (x, y, u, agent, o) => `<g class="${agent ? 'c-a' : 'c-p'}">${cube(x, y, u, agent ? PAL.agent : PAL.beige, { sw: Math.max(0.8, u / 16), ink: COL.ink, hatch: agent && o.hatch })}</g>`;

/**
 * The tower as SVG. n = all cubes, o.people = cream cubes at the base, the rest pink agent cubes.
 * o.hatch draws the agent cubes hatched (agent FTE from an assumed engineering share). u = cube edge in px.
 * Returns { svg, w, h, n, people, agents }.
 */
export function towerSvg(n, u = 16, o = {}) {
  const cubes = towerCubes(n, o.people || 0), pad = 3;
  const pos = cubes.map(c => ({ c, x: (c.i - c.j) * C * u, y: ((c.i + c.j + 1) * 0.5 - (c.z + 1)) * u }));
  if (!pos.length) return { svg: svgWrap(1, 1, ''), w: 1, h: 1, n: 0, people: 0, agents: 0 };
  const x0 = Math.min(...pos.map(p => p.x)) - C * u - pad, y0 = Math.min(...pos.map(p => p.y)) - u / 2 - pad;
  const w = Math.ceil(Math.max(...pos.map(p => p.x)) + C * u + pad - x0), h = Math.ceil(Math.max(...pos.map(p => p.y)) + 1.5 * u + pad - y0);
  const inner = pos.map(p => tagged(p.x - x0, p.y - y0, u, p.c.agent, o)).join('');
  const agents = cubes.filter(c => c.agent).length;
  return { svg: svgWrap(w, h, inner), w, h, n: cubes.length, people: cubes.length - agents, agents };
}

/** A one cube swatch for the legend. kind = 'people' | 'agents' | 'hatched'. */
export function swatch(kind, u = 10) {
  const w = Math.ceil(2 * C * u + 4), h = Math.ceil(2 * u + 4);
  return svgWrap(w, h, tagged(w / 2, u / 2 + 2, u, kind !== 'people', { hatch: kind === 'hatched' }));
}

/** The tiny legend: cream = people, pink = agents (hatched pink instead when o.hatched names it). */
export function legendHtml(o = {}) {
  const L = COPY.examples;
  const item = (k, t) => `<span class="lg">${swatch(k)}<span>${esc(t)}</span></span>`;
  return `<span class="lgs">${item('people', L.legendPeople)}${o.hatched ? item('hatched', o.hatched) : item('agents', o.agents || L.legendAgents)}</span>`;
}

/** The team as a row of cream cubes (wraps after 8). Returns { svg, w, h, n }. */
export function teamSvg(n, u = 16) {
  if (!(n > 0)) return { svg: svgWrap(1, 1, ''), w: 1, h: 1, n: 0 };
  const pad = 3, gap = 0.35 * u, step = 2 * C * u + gap, rows = Math.ceil(n / TEAM_ROW), cols = Math.min(n, TEAM_ROW);
  const w = Math.ceil(cols * step - gap + 2 * pad), h = Math.ceil(rows * 2.2 * u - 0.2 * u + 2 * pad);
  let inner = '';
  for (let k = 0; k < n; k++) {
    const r = Math.floor(k / TEAM_ROW), c = k % TEAM_ROW;
    inner += cube(pad + C * u + c * step, pad + u / 2 + r * 2.2 * u, u, PAL.beige, { sw: Math.max(0.8, u / 16), ink: COL.ink });
  }
  return { svg: svgWrap(w, h, inner), w, h, n };
}

/** Plan one card from a computed result: unit, team cubes, tower cubes. Every number comes from the result. */
export function cardPlan(result) {
  const humans = Math.max(0, Math.round(result.humans || 0));
  const unit = exampleUnit(humans, result.eeh.mid);
  const teamCubes = cubesAt(humans, unit), tower = cubesAt(result.eeh.mid, unit);
  return { unit, humans, eeh: result.display.eeh, teamCubes, towerCubes: tower, peopleCubes: Math.min(teamCubes, tower), agentCubes: Math.max(0, tower - teamCubes) };
}

/** Cube edge in px on the first screen. One size for every card, so the towers compare. */
export const HERO_CUBE = 22;

/** One example card as HTML. ex = { title, tag: 'real' | 'illustrative' }, result = compute(profile). i = index in the full examples list. */
export function exampleCard(ex, result, i, o = {}) {
  const pl = cardPlan(result), u = o.u || HERO_CUBE;
  const team = teamSvg(pl.teamCubes, u), tower = towerSvg(pl.towerCubes, u, { people: pl.peopleCubes });
  const E = COPY.examples, humansTxt = E.humans(pl.humans);
  // Method 1.2.0: a scan with output and no agent time has no EEH, so the big number gives way to words.
  const none = !!(result.display && result.display.status === 'output_only');
  const bigTxt = none ? E.noEeh : pl.eeh;
  return `<a class="ex" href="#org" data-ex="${i}" data-team="${team.n}" data-tower="${tower.n}" data-people="${tower.people}" data-agents="${tower.agents}">
    <span class="ex-head">
      <span class="ex-tag ex-${ex.tag === 'real' ? 'real' : 'ill'}">${esc(ex.tag === 'real' ? E.real : E.illustrative)}</span>
      <h3 class="ex-t">${esc(ex.title)}</h3>
    </span>
    <span class="sr">${esc(none ? humansTxt + '. ' + E.noEeh + '. ' + E.unchecked(result.display.unchecked_reading) : E.line(humansTxt, pl.eeh))}</span>
    <span class="ex-pic" aria-hidden="true">
      <span class="ex-team"><span class="ex-k">${esc(E.team)}</span><span class="ex-v">${esc(humansTxt)}</span>${team.svg}</span>
      <span class="ex-eeh"><span class="ex-k">${esc(E.eeh)}</span><span class="ex-n${none ? ' ex-none' : ''}">${esc(bigTxt)}</span>${tower.svg}</span>
    </span>
    <span class="ex-unit"><span>${esc(E.unit(pl.unit))}</span>${legendHtml()}</span>${none ? `
    <span class="ex-unit"><span>${esc(E.unchecked(result.display.unchecked_reading))}</span></span>` : ''}
  </a>`;
}

/** A dashed tower of n ghost cubes, the empty slot on the ghost card. */
export function ghostTowerSvg(n, u = HERO_CUBE) {
  const cubes = towerCubes(n, 0), pad = 3;
  const pos = cubes.map(c => ({ x: (c.i - c.j) * C * u, y: ((c.i + c.j + 1) * 0.5 - (c.z + 1)) * u }));
  const x0 = Math.min(...pos.map(p => p.x)) - C * u - pad, y0 = Math.min(...pos.map(p => p.y)) - u / 2 - pad;
  const w = Math.ceil(Math.max(...pos.map(p => p.x)) + C * u + pad - x0), h = Math.ceil(Math.max(...pos.map(p => p.y)) + 1.5 * u + pad - y0);
  return svgWrap(w, h, pos.map(p => cube(p.x - x0, p.y - y0, u, PAL.beige, { ghost: true, sw: 1.4, ink: COL.ink3 })).join(''));
}

/**
 * The card next to a single example: an empty slot that says where your own scan lands. Links to Measure yours.
 * o.pub follows BRAND.cliPublic (run the scan, or type rough numbers in).
 */
export function ghostCard(o = {}) {
  const E = COPY.examples;
  return `<a class="ex ex-ghost" href="#diy">
    <span class="ex-head">
      <span class="ex-tag">${esc(E.ghostTag)}</span>
      <h3 class="ex-t">${esc(E.ghostTitle)}</h3>
    </span>
    <span class="ex-ghost-pic" aria-hidden="true">${ghostTowerSvg(9, o.u || HERO_CUBE)}</span>
    <span class="ex-ghost-body">${esc(E.ghostBody(!!o.pub))}</span>
    <span class="ex-unit ex-ghost-cta">${esc(E.ghostCta)} &rarr;</span>
  </a>`;
}

/**
 * The examples row. items = [{ ex, result }]. Examples with hero: false stay in the data and off the first screen.
 * With one example left, a ghost card sits next to it, so the row reads as "an example, then yours".
 */
export function examplesHtml(items, o = {}) {
  const shown = items.map((it, i) => ({ it, i })).filter(({ it }) => it.ex.hero !== false);
  if (!shown.length) return '';
  const cards = shown.map(({ it, i }) => exampleCard(it.ex, it.result, i, o));
  if (shown.length === 1) cards.push(ghostCard(o));
  return `<h2 class="sr">${esc(COPY.examples.title)}</h2>
    <div class="exs exs-${cards.length}${shown.length === 1 ? ' exs-one' : ''}">${cards.join('')}</div>`;
}

export default { exampleUnit, cubesAt, towerCubes, towerSvg, ghostTowerSvg, teamSvg, swatch, legendHtml, cardPlan, exampleCard, ghostCard, examplesHtml };
