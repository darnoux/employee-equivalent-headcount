// Employee Equivalent Headcount
// The two drawings both views share: a flat iso bar on a log axis with a low to high whisker plus the "for every 100"
// picture, a floor of 100 people with the AI employees stacked on it.
// Pure functions that return SVG strings. Bar positions are percentages, so a bar fits any width with no measuring.
// No inline style attributes: the page runs under a strict Content Security Policy.

import { COL, PAL, f, cube } from './iso.js';
import { towerCubes } from './examples.js';

/** Pen navy cubes for the countries view, the same three faces as the country charts. */
export const NAVY = { t: '#9AABE0', l: '#1F3A93', r: '#14276A' };
export const PALS = { pink: PAL.agent, navy: NAVY };

/** A log axis that holds every value: starts on the decade under the smallest, ends just past the largest. */
export function logAxis(values) {
  const v = values.filter(x => x > 0);
  const lo = Math.pow(10, Math.floor(Math.log10(Math.min(...v)) + 1e-9)), hi = Math.max(...v) * 1.12;
  const span = Math.log10(hi) - Math.log10(lo);
  const pos = x => Math.min(100, Math.max(0, (Math.log10(Math.max(x, lo)) - Math.log10(lo)) / span * 100));
  const ticks = [];
  for (let t = lo; t <= hi * 1.0001; t *= 10) ticks.push(+t.toPrecision(6));
  return { lo, hi, pos, ticks };
}

// an assumed figure: hatched in a light tint of the same colour
const HATCH = {
  pink: { bg: COL.accTint, line: COL.acc, side: '#F3D3E2', st: COL.accText },
  navy: { bg: '#EEF1FA', line: '#7F92CF', side: '#D3DAF0', st: '#1F3A93' }
};
const pc = x => (Math.round(x * 100) / 100) + '%';
let uid = 0;

/** One bar. b = { low, mid, high }, ax = logAxis(). o.pal = 'pink' | 'navy', o.hatch for an assumed figure, o.h = bar height. */
export function barSvg(b, ax, o = {}) {
  const pal = PALS[o.pal || 'pink'], hat = HATCH[o.pal || 'pink'], bh = o.h || 18, d = Math.round(bh * 0.4), H = bh + d + 14, y0 = 6 + d;
  const w = pc(ax.pos(b.mid)), xl = pc(ax.pos(b.low)), xh = pc(ax.pos(b.high)), cy = y0 + bh / 2;
  const id = 'bh' + (++uid), ink = COL.ink;
  const front = o.hatch ? `url(#${id})` : pal.l, top = o.hatch ? hat.bg : pal.t, side = o.hatch ? hat.side : pal.r, st = o.hatch ? hat.st : ink;
  const grid = ax.ticks.map(t => `<line x1="${pc(ax.pos(t))}" x2="${pc(ax.pos(t))}" y1="0" y2="${H}" stroke="${COL.line}" stroke-width="1"/>`).join('');
  const cap = y => `<line x1="0" x2="0" y1="${f(y - 5)}" y2="${f(y + 5)}"/>`;
  const whisk = (sw, c) => `<g stroke="${c}" stroke-width="${sw}" stroke-linecap="round"><line x1="${xl}" x2="${xh}" y1="${f(cy)}" y2="${f(cy)}"/><svg x="${xl}" overflow="visible">${cap(cy)}</svg><svg x="${xh}" overflow="visible">${cap(cy)}</svg></g>`;
  return `<svg class="eeh-bar" width="100%" height="${H}" aria-hidden="true" focusable="false">` +
    (o.hatch ? `<defs><pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${hat.bg}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${hat.line}" stroke-width="3"/></pattern></defs>` : '') +
    grid +
    `<g stroke="${st}" stroke-width="1.3" stroke-linejoin="round">` +
    `<g transform="translate(${d} ${y0 - d}) skewX(-45)"><rect x="0" y="0" width="${w}" height="${d}" fill="${top}"/></g>` +
    `<rect x="0" y="${y0}" width="${w}" height="${bh}" fill="${front}"/>` +
    `<svg x="${w}" overflow="visible"><polygon points="0,${y0} ${d},${y0 - d} ${d},${y0 + bh - d} 0,${y0 + bh}" fill="${side}"/></svg></g>` +
    whisk(5, COL.sheet) + whisk(2.2, ink) + '</svg>';
}

/** The axis labels under a set of bars. fmt turns a tick value into text. */
export function axisSvg(ax, fmt, size = 16) {
  return `<svg class="eeh-axis" width="100%" height="24" aria-hidden="true" focusable="false">` + ax.ticks.map((t, i) =>
    `<text x="${pc(ax.pos(t))}" y="17" font-family="Geist Mono" font-weight="500" font-size="${size}" fill="${COL.ink3}" text-anchor="${i ? 'middle' : 'start'}">${fmt(t)}</text>`).join('') + '</svg>';
}

const C = 0.866;
/**
 * "For every 100": a 10 x 10 floor of people cubes with v AI employee cubes stacked in the middle.
 * Whole cubes are drawn one for one. The rest is one smaller cube whose volume is the fraction.
 * Returns { svg, w, h, people, whole, part }.
 */
export function per100Svg(v, o = {}) {
  const u = o.u || 11, pal = PALS[o.pal || 'pink'], pad = 3, sw = Math.max(0.7, u / 15);
  let whole = Math.floor(v + 1e-9), part = v - whole;
  if (part < 0.02) part = 0; else if (part > 0.98) { whole++; part = 0; }
  const at = (i, j, z) => [(i - j) * C * u, (i + j) * 0.5 * u - z * u];
  const items = [];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) items.push([...at(i, j, 0), u, 'c-p', PAL.beige, {}]);
  const n = whole + (part ? 1 : 0), cells = towerCubes(n, 0), side = Math.max(1, ...cells.map(c => c.i + 1)), off = Math.floor((10 - side) / 2);
  // the part cube takes the cell the last cube would add: whatever n cubes hold that n - 1 do not
  const less = part ? new Set(towerCubes(whole, 0).map(c => [c.i, c.j, c.z].join())) : null;
  const same = less && Math.max(1, ...towerCubes(whole, 0).map(c => c.i + 1)) === side;
  let small = null;
  if (part) small = (same || !whole ? cells.find(c => !less.has([c.i, c.j, c.z].join())) : null) || cells[cells.length - 1];
  for (const c of cells) {
    const [x, y] = at(c.i + off, c.j + off, c.z + 1), opt = { hatch: !!o.hatch };
    if (c === small) { const s = u * Math.max(0.3, Math.cbrt(part)); items.push([x, y + (u - s), s, 'c-f', pal, opt]); }
    else items.push([x, y, u, 'c-a', pal, opt]);
  }
  const xs = items.map(i => i[0]), x0 = Math.min(...xs) - C * u - pad, x1 = Math.max(...xs) + C * u + pad;
  const y0 = Math.min(...items.map(i => i[1] - i[2] / 2)) - pad, y1 = Math.max(...items.map(i => i[1] + 1.5 * i[2])) + pad;
  const w = Math.ceil(x1 - x0), h = Math.ceil(y1 - y0);
  // hatched cubes carry clip paths. Their ids get a prefix of their own, so they never meet the ones in the org chart.
  const own = 'q' + (++uid) + '-';
  const inner = items.map(([x, y, s, cls, p, op]) => `<g class="${cls}">${cube(x - x0, y - y0, s, p, { sw, ink: COL.ink, ...op })}</g>`).join('').replace(/(id="|url\(#)(et\d+)/g, '$1' + own + '$2');
  return { svg: `<svg class="p100" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" focusable="false">${inner}</svg>`, w, h, people: 100, whole, part };
}

/** Two significant figures, the display rule of scripts/build-agents.mjs: 30, 7.7, 6.0, 0.17. */
export function sig2(x) {
  if (!(x > 0)) return '0';
  if (x >= 100) return Math.round(x).toLocaleString('en-US');
  return x.toPrecision(2);
}

export default { logAxis, barSvg, axisSvg, per100Svg, sig2, NAVY, PALS };
