// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Isometric org chart. One floor plate per department, a humans plate at the top, pen lines between them.
// Humans = beige cubes inside a pen ring. Agent work = book pink robot cubes. Self reported = hatched cubes.
// Empty desks (from the gap finder) = dashed ghost cubes. Above 60 cubes one cube stands for 10, 100 or 1,000 people.
// Pure function of (result, opts). Returns SVG markup, so the share card and the page draw the same picture.

import { COL, PAL, f, T, SER, MONO, HAND, wline, ring, arrow, cube, robot, makeIso, resetIds } from './iso.js';
import { COPY } from './copy.js';

const MAIN = ['product_eng', 'marketing', 'sales', 'ops_finance', 'people', 'unclassified'];
const UNITS = [1, 10, 100, 1000, 10000, 100000];
const MAX_TOTAL = 60, MAX_PLATE = 36, MAX_GHOSTS = 3;

function fmtNum(x) {
  if (!isFinite(x) || x === 0) return '0';
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1), v = Math.round(x / p) * p, a = Math.abs(v);
  const dec = a >= 10 ? 0 : Math.max(0, 1 - Math.floor(Math.log10(a)));
  return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dec });
}

/** Cubes for a value at a unit. A value under one unit still shows one small cube (frac < 1). */
export function cubesFor(v, u) {
  if (!(v > 0) || v / u < 0.05) return { n: 0, frac: 1 };
  const n = Math.round(v / u);
  if (n >= 1) return { n, frac: 1 };
  return { n: 1, frac: Math.max(0.2, v / u) };
}

/** Pick the smallest unit that keeps the whole chart at 60 cubes or fewer and every plate at 36 or fewer. */
export function pickUnit(values) {
  for (const u of UNITS) {
    const counts = values.map(v => cubesFor(v, u).n);
    const total = counts.reduce((a, b) => a + b, 0);
    if (total <= MAX_TOTAL && Math.max(0, ...counts) <= MAX_PLATE) return u;
  }
  return UNITS[UNITS.length - 1];
}

/**
 * Build the plan: which plates, how many cubes of each kind, at which unit.
 * opts.measured: compute(..., { measuredOnly: true }) result, used to split counted from self reported cubes.
 * opts.humansByDept: { product_eng: 2, ... } when the user typed humans per department. Otherwise humans sit on the top plate.
 * opts.gaps: { marketing: 2, ... } empty desk counts per department from the gap finder.
 */
export function plan(result, opts = {}) {
  const deps = MAIN.filter(k => k !== 'unclassified' || (result.departments[k] && result.departments[k].ee.mid > 0));
  const hbd = opts.humansByDept || null;
  const humansTop = hbd ? 0 : Math.max(0, Math.round(result.humans || 0));
  const plates = deps.map(k => {
    const d = result.departments[k];
    const m = opts.measured && opts.measured.departments[k];
    const mid = d ? d.ee.mid : 0;
    const counted = m ? Math.min(mid, m.ee.mid) : mid;
    return { key: k, label: d ? d.label : k, mid, counted, self: Math.max(0, mid - counted), humans: hbd ? Math.max(0, Math.round(hbd[k] || 0)) : 0, ghosts: Math.min(MAX_GHOSTS, Math.max(0, Math.round((opts.gaps && opts.gaps[k]) || 0))), display: d ? d.display : { mid: '0', band: '0 to 0' } };
  });
  const values = [humansTop, ...plates.map(p => p.mid + p.humans)];
  const unit = pickUnit(values);
  for (const p of plates) {
    const all = cubesFor(p.mid, unit);
    let selfN = p.self > 0 ? Math.round(p.self / unit) : 0;
    if (p.self > 0 && selfN === 0 && p.counted / unit < 0.5) selfN = all.n; // everything is self reported
    selfN = Math.min(selfN, all.n);
    p.agentCubes = all.n - selfN;
    p.selfCubes = selfN;
    p.frac = all.frac;
    p.humanCubes = cubesFor(p.humans, unit).n;
  }
  return { unit, plates, humansTop, humanTopCubes: cubesFor(humansTop, unit).n };
}

/** Draw the org chart. Returns { svg, inner, w, h, unit }. */
export function orgChart(result, opts = {}) {
  resetIds();
  const pl = plan(result, opts);
  const W = opts.width || 1040;
  const items = pl.plates.map(p => p.humanCubes + p.agentCubes + p.selfCubes + p.ghosts);
  const side = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(Math.max(1, ...items)))));
  const perRow = opts.perRow || 3, ts = opts.textScale || 1;
  // opts.minFont: smallest text size in viewBox units. The page sets it so no label renders under 16 px on a phone.
  const minF = opts.minFont || 0;
  const fit = o => (o && o.size < minF ? { ...o, size: minF } : o);
  const tT = (x, y, s, o) => T(x, y, s, fit(o)), tS = (x, y, s, o) => SER(x, y, s, fit(o));
  const tM = (x, y, s, o) => MONO(x, y, s, fit(o)), tH = (x, y, s, o) => HAND(x, y, s, fit(o));
  const u = Math.min(30, (W - 80) / (perRow * 1.732 * (side + 1.3)));
  const I = makeIso({ x: 0, y: 0 }, u);
  const toWorld = (sx, sy) => { const a = sx / (0.866 * u), b = 2 * sy / u; return [(a + b) / 2, (b - a) / 2]; };
  const edge = 0.68, cubePx = edge * u;
  const rootSide = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(Math.max(1, pl.humanTopCubes)))));

  const top = 16;
  const rootCy = top + rootSide * u * 0.5 + 40;
  const row1 = rootCy + rootSide * u * 0.5 + side * u * 0.5 + 120;
  const rowStep = side * u + 160 + 60 * ts;
  const stepX = 1.732 * (side + 1.3) * u;
  let out = '';
  const labels = [];

  // root plate (humans)
  const rootCx = W / 2;
  const centres = pl.plates.map((p, i) => {
    const r = Math.floor(i / perRow), inRow = Math.min(perRow, pl.plates.length - r * perRow), c = i % perRow;
    return [W / 2 + (c - (inRow - 1) / 2) * stepX, row1 + r * rowStep];
  });

  // pen lines from the root to every plate, drawn first so plates and labels sit on top.
  // Row one hangs off the top bus. Later rows hang off their own bus, fed by one spine down the right side.
  const rootBottom = rootCy + rootSide * u * 0.5;
  const halfW = 0.866 * side * u, gut = halfW + (stepX - 2 * halfW) / 2;
  const busY = rootBottom + (row1 - side * u * 0.5 - rootBottom) * 0.45;
  const rows = [...new Set(centres.map(c => c[1]))];
  const spineX = Math.max(...centres.map(c => c[0])) + halfW + 36;
  const pen = d => `<path d="${d}" fill="none" stroke="${COL.pen}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" opacity=".75"/>`;
  out += pen(wline(rootCx, rootBottom + 8, rootCx, busY, 3, 0.8));
  rows.forEach((ry, r) => {
    const inRow = centres.filter(c => c[1] === ry);
    const by = r === 0 ? busY : ry - side * u * 0.5 - 40;
    const xs = inRow.map(c => c[0]).concat(r === 0 ? [rootCx] : []).concat(rows.length > 1 ? [spineX] : []);
    out += pen(wline(Math.min(...xs), by, Math.max(...xs), by, 5 + r * 17, 1.2));
    inRow.forEach(([cx], i) => { out += pen(wline(cx, by, cx, ry - side * u * 0.5 - 8, 31 + r * 7 + i, 0.8)); });
  });
  if (rows.length > 1) out += pen(wline(spineX, busY, spineX, rows[rows.length - 1] - side * u * 0.5 - 40, 77, 1));

  // one plate with its cubes. kinds in fill order: humans, counted agents, self reported, ghosts
  const drawPlate = (cx, cy, n, kinds, seed) => {
    const [wx, wy] = toWorld(cx, cy);
    const x0 = wx - n / 2, y0 = wy - n / 2;
    let s = I.plate(x0, y0, n, n);
    const slots = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) slots.push([i, j]);
    // fill from the back corner so a half full plate reads as a team standing together
    slots.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[0] - b[0]);
    const placed = [];
    let k = 0;
    for (const kd of kinds) for (let m = 0; m < kd.n && k < slots.length; m++, k++) placed.push({ slot: slots[k], kind: kd.kind, frac: kd.frac || 1 });
    placed.sort((a, b) => (a.slot[0] + a.slot[1]) - (b.slot[0] + b.slot[1]) || a.slot[0] - b.slot[0]);
    const hum = [];
    for (const c of placed) {
      const e = edge * (c.frac < 1 ? Math.max(0.45, Math.sqrt(c.frac)) : 1);
      const [sx, sy] = I.P(x0 + c.slot[0] + 0.5, y0 + c.slot[1] + 0.5, e);
      const px = e * u;
      if (c.kind === 'human') { s += cube(sx, sy, px, PAL.beige, { sw: 1.3 }); hum.push([sx, sy]); }
      else if (c.kind === 'agent') s += robot(sx, sy, px / 12, { swb: 0.9 / (px / 12) });
      else if (c.kind === 'self') s += cube(sx, sy, px, PAL.agent, { hatch: true, sw: 1.2 });
      else s += cube(sx, sy, px, PAL.paper, { ghost: true, ink: COL.pen, sw: 1.3 });
    }
    if (hum.length) {
      const xs = hum.map(h => h[0]), ys = hum.map(h => h[1]);
      const pad = cubePx * 1.1, x1 = Math.min(...xs) - pad, x2 = Math.max(...xs) + pad, y1 = Math.min(...ys) - pad, y2 = Math.max(...ys) + cubePx * 1.6 + pad * 0.4;
      s += ring(x1, y1, x2 - x1, y2 - y1, seed % 3, { sw: 2.6 });
    }
    return s;
  };

  // root
  out += drawPlate(rootCx, rootCy, rootSide, [{ kind: 'human', n: pl.humanTopCubes }], 1);
  const rootLabelX = rootCx + rootSide * 0.866 * u + 28;
  out += tT(rootLabelX, rootCy - 6, COPY.org.humansPlate, { size: 22 * ts, w: 600 });
  out += tM(rootLabelX, rootCy + 22, pl.humansTop ? COPY.org.people(pl.humansTop) : COPY.org.acrossDepts(result.humans), { size: 16 * ts, fill: COL.ink3, ls: 1 });

  // department plates
  pl.plates.forEach((p, i) => {
    const [cx, cy] = centres[i];
    out += drawPlate(cx, cy, side, [
      { kind: 'human', n: p.humanCubes },
      { kind: 'agent', n: p.agentCubes, frac: p.agentCubes === 1 && p.selfCubes === 0 ? p.frac : 1 },
      { kind: 'self', n: p.selfCubes, frac: p.selfCubes === 1 && p.agentCubes === 0 ? p.frac : 1 },
      { kind: 'ghost', n: p.ghosts }
    ], i + 2);
    const ly = cy + side * u * 0.5 + 40 * ts;
    labels.push({ cx, ly, p });
  });
  for (const { cx, ly, p } of labels) {
    const room = perRow === 1 ? W - 40 : stepX - 20;
    const lsz = Math.max(minF, Math.min(20 * ts, room / (p.label.length * 0.56)));
    const lw = Math.min(room + 12, Math.max(p.label.length * 0.58 * lsz, p.display.band.length * 0.62 * Math.max(14 * ts, minF) + 60 * ts) + 16 * ts);
    out += `<rect x="${f(cx - lw / 2)}" y="${f(ly - 24 * ts)}" width="${f(lw)}" height="${f(96 * ts)}" fill="${opts.bg || COL.sheet}"/>`;
    out += tT(cx, ly, p.label, { size: lsz, w: 600, anchor: 'middle' });
    out += tS(cx, ly + 40 * ts, p.display.mid, { size: 34 * ts, anchor: 'middle' });
    out += tM(cx, ly + 64 * ts, COPY.org.range(p.display.band), { size: 14 * ts, fill: COL.ink3, ls: 1, anchor: 'middle' });
  }

  // one hand note, on the busiest plate
  const big = pl.plates.reduce((a, p, i) => (p.mid > (a.p ? a.p.mid : -1) ? { p, i } : a), {});
  if (big.p && big.p.mid > 0) {
    const [cx, cy] = centres[big.i];
    const tx = Math.max(16, cx - halfW - 150), ty = cy - side * u * 0.5 + 10;
    out += tH(tx, ty, COPY.org.handNote, { size: 24, rot: -6 });
    out += arrow(tx + 70, ty + 12, tx + 90, ty + 50, cx - halfW * 0.6, cy - side * u * 0.12, { sw: 2.2, s: 1.6 });
  }
  const gapIdx = pl.plates.findIndex(p => p.ghosts > 0);
  if (gapIdx >= 0 && gapIdx !== big.i) {
    const [cx, cy] = centres[gapIdx];
    // Beside the plate when the gutter is wide enough, else above its right corner so it never lands on the next plate.
    const gsz = Math.max(22, minF), gw = String(COPY.org.gapNote).length * gsz * 0.5;
    const lastInRow = gapIdx % perRow === perRow - 1 || gapIdx === pl.plates.length - 1;
    const fits = lastInRow ? cx + halfW + 6 + gw < W - 8 : stepX - 2 * halfW - 12 > gw;
    if (fits) out += tH(cx + halfW + 6, cy + side * u * 0.2, COPY.org.gapNote, { size: 22, rot: -3 });
    else out += tH(Math.min(cx + halfW * 0.35, W - gw - 8), cy - side * u * 0.5 - 12, COPY.org.gapNote, { size: 22, rot: -3 });
  }

  // legend
  const lastRow = Math.floor((pl.plates.length - 1) / perRow);
  const ly = row1 + lastRow * rowStep + side * u * 0.5 + Math.max(110 + 60 * ts, 40 + 130 * ts);
  const lg = [['human', COPY.org.legendHuman], ['agent', COPY.org.legendAgent], ['self', COPY.org.legendSelf], ['ghost', COPY.org.legendGap]];
  let lx = 40;
  const ls = 16;
  let ly0 = ly;
  for (const [kind, label] of lg) {
    const iw = 36 + label.length * 0.54 * Math.max(17 * ts, minF) + 34;
    if (lx > 40 && lx + iw - 34 > W - 20) { lx = 40; ly0 += 40 * ts; }
    const ly = ly0, cy = ly - 10;
    if (kind === 'human') out += cube(lx + 14, cy, ls, PAL.beige, { sw: 1.2 });
    else if (kind === 'agent') out += robot(lx + 14, cy, ls / 12, { swb: 0.9 / (ls / 12) });
    else if (kind === 'self') out += cube(lx + 14, cy, ls, PAL.agent, { hatch: true, sw: 1.1 });
    else out += cube(lx + 14, cy, ls, PAL.paper, { ghost: true, ink: COL.pen, sw: 1.2 });
    out += tT(lx + 36, ly + 12, label, { size: 17 * ts, fill: COL.ink2 });
    lx += iw;
  }
  // the unit line wraps when it would run past the right edge (narrow charts)
  const usz = Math.max(15 * ts, minF), per = Math.max(10, Math.floor((W - 60) / (usz * 0.62)));
  const uLines = [];
  for (const w of String(COPY.org.unit(pl.unit)).split(' ')) {
    const last = uLines[uLines.length - 1];
    if (last && (last + ' ' + w).length <= per) uLines[uLines.length - 1] = last + ' ' + w; else uLines.push(w);
  }
  uLines.forEach((l, i) => { out += tM(40, ly0 + 50 * ts + i * usz * 1.3, l, { size: usz, fill: COL.ink3, ls: 1 }); });
  const H = Math.ceil(ly0 + 70 * ts + (uLines.length - 1) * usz * 1.3);
  const inner = out;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${COPY.org.aria(result.display.eeh, result.display.band).replace(/"/g, '')}">${inner}</svg>`;
  return { svg, inner, w: W, h: H, unit: pl.unit, plan: pl };
}

export default { orgChart, plan, pickUnit, cubesFor };
