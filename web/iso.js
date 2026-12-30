// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Isometric drawing kit in the GTM OS book look: cream paper, dark ink, navy pen, book pink for agents.
// Ported from the book card kit (cube, robot, pen ring, hand wobble, hatch) plus the iso floor plates.
// Every function returns an SVG string. No DOM access, so it also runs in Node tests.
// No inline style attributes anywhere: the page runs under a strict Content Security Policy.

export const COL = {
  paper: '#FBF8F2', panel: '#F4EFE6', sheet: '#FFFDF9', desk: '#EFE8DC',
  ink: '#141210', ink2: '#4A453D', ink3: '#5E584F', line: '#CFC6B6',
  pen: '#1C2B6B', acc: '#F0287F', accText: '#B8125E', accTint: '#FBEAF1'
};
export const PAL = {
  beige: { t: '#FBF8F2', l: '#E6DECF', r: '#C9BFAE' },
  agent: { t: '#F7A6C8', l: '#F0287F', r: '#B8125E' },
  paper: { t: '#FFFDF9', l: '#F4EFE6', r: '#E6DECF' },
  plate: { t: '#F4EFE6', l: '#E6DECF', r: '#D6CCBA' }
};
export const FONTS = { serif: 'Young Serif', sans: 'Space Grotesk', mono: 'Geist Mono', hand: 'Architects Daughter' };

export const f = v => (Math.round(+v * 10) / 10).toString();
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---- text helpers (book: T, SER, MONO, HAND)
export function T(x, y, s, o = {}) {
  const a = [`x="${f(x)}"`, `y="${f(y)}"`, `font-family="${o.font || FONTS.sans}"`, `font-weight="${o.w || 500}"`, `font-size="${o.size || 28}"`, `fill="${o.fill || COL.ink}"`, `text-anchor="${o.anchor || 'start'}"`];
  if (o.ls != null) a.push(`letter-spacing="${o.ls}"`);
  if (o.op != null) a.push(`opacity="${f(o.op)}"`);
  if (o.rot != null) a.push(`transform="rotate(${o.rot} ${f(x)} ${f(y)})"`);
  return `<text ${a.join(' ')}>${esc(s)}</text>`;
}
export const SER = (x, y, s, o = {}) => T(x, y, s, { ...o, font: FONTS.serif, w: 400 });
export const MONO = (x, y, s, o = {}) => T(x, y, s, { ...o, font: FONTS.mono, w: o.w || 500, ls: o.ls != null ? o.ls : 2 });
export const HAND = (x, y, s, o = {}) => T(x, y, s, { ...o, font: FONTS.hand, w: 400, fill: o.fill || COL.pen, rot: o.rot != null ? o.rot : -3 });

// ---- hand wobble: deterministic jitter so every box reads drawn, never ruled
export const rn = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function wline(x1, y1, x2, y2, seed, amp = 1.6) {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1, n = Math.max(2, Math.round(L / 60)), nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
  let d = `M${f(x1)} ${f(y1)}`;
  for (let i = 1; i <= n; i++) {
    const u = i / n, j = i < n ? (rn(seed + i) - .5) * 2 * amp : 0, px = x1 + (x2 - x1) * u + nx * j, py = y1 + (y2 - y1) * u + ny * j;
    const um = (i - .5) / n, jm = (rn(seed + i + .5) - .5) * 2 * amp;
    d += ` Q${f(x1 + (x2 - x1) * um + nx * jm)} ${f(y1 + (y2 - y1) * um + ny * jm)} ${f(px)} ${f(py)}`;
  }
  return d;
}
export function wrect(x, y, w, h, seed, o = {}) {
  const e = o.e || 4, a = o.amp || 1.6;
  const d = [wline(x - e, y + rn(seed) * 2, x + w + e * .5, y - rn(seed + 1) * 2, seed + 3, a), wline(x + w + rn(seed + 2) * 2, y - e, x + w - rn(seed + 4) * 2, y + h + e * .6, seed + 7, a),
    wline(x + w + e * .4, y + h + rn(seed + 5) * 2, x - e * .7, y + h - rn(seed + 6), seed + 11, a), wline(x + rn(seed + 8), y + h + e, x - rn(seed + 9) * 2, y - e * .6, seed + 13, a)].join(' ');
  return (o.fill ? `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${o.fill}"/>` : '') +
    `<path d="${d}" fill="none" stroke="${o.c || COL.pen}" stroke-width="${o.sw || 2.6}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---- pen layer: the ring paths from the book
const RINGS = ['M21.4 12.4 C24.6 11.6 34.1 8.7 40.5 7.5 C46.9 6.3 53.8 4.1 59.9 5.2 C66.0 6.4 71.6 10.9 76.9 14.4 C82.3 18.0 89.0 21.5 92.1 26.7 C95.1 31.9 94.5 39.2 95.2 45.4 C95.8 51.7 97.5 58.4 95.9 64.3 C94.3 70.1 89.8 75.8 85.4 80.5 C81.0 85.1 75.5 89.4 69.6 92.1 C63.7 94.8 56.4 96.9 50.0 96.6 C43.6 96.3 37.0 93.2 31.2 90.4 C25.5 87.6 19.9 84.1 15.5 79.8 C11.0 75.4 6.6 69.8 4.6 64.1 C2.7 58.4 3.1 51.4 4.0 45.4 C4.9 39.3 6.8 33.1 10.0 27.9 C13.1 22.7 17.9 18.1 22.9 14.3 C27.9 10.4 37.1 6.4 40.0 4.9',
  'M22.7 14.0 C25.6 12.7 34.0 7.6 40.2 6.0 C46.4 4.4 53.8 3.3 60.1 4.6 C66.3 5.8 72.7 9.4 77.8 13.3 C83.0 17.1 87.4 22.1 90.7 27.5 C94.0 32.8 97.2 39.2 97.6 45.2 C98.0 51.2 95.4 57.7 93.1 63.4 C90.9 69.1 88.4 75.1 84.3 79.6 C80.3 84.1 74.5 87.6 68.7 90.3 C63.0 92.9 56.3 95.3 50.0 95.3 C43.7 95.4 37.0 93.2 31.1 90.8 C25.1 88.4 18.7 85.3 14.2 80.8 C9.8 76.4 6.0 70.2 4.2 64.2 C2.5 58.3 3.0 51.5 3.8 45.4 C4.7 39.2 6.3 32.8 9.5 27.6 C12.7 22.4 17.7 17.7 22.9 14.3 C28.1 11.0 37.6 8.6 40.6 7.5',
  'M22.4 13.7 C25.3 12.1 33.7 5.6 39.9 4.5 C46.0 3.5 53.0 6.1 59.4 7.4 C65.8 8.8 73.2 9.2 78.4 12.6 C83.5 16.0 87.2 22.4 90.1 27.8 C93.0 33.3 95.0 39.4 95.8 45.4 C96.6 51.4 96.6 58.1 94.8 63.9 C93.0 69.7 89.3 75.5 85.2 80.3 C81.0 85.0 75.6 90.1 69.7 92.4 C63.9 94.7 56.4 94.6 50.0 94.3 C43.6 93.9 37.1 92.7 31.2 90.3 C25.4 88.0 19.2 84.8 14.7 80.4 C10.2 76.1 6.5 70.1 4.3 64.2 C2.2 58.3 1.0 51.3 1.8 45.1 C2.6 39.0 6.1 33.0 9.4 27.6 C12.7 22.1 16.4 15.9 21.6 12.6 C26.8 9.2 37.4 8.3 40.6 7.5'];
export function ring(x, y, w, h, k = 0, o = {}) {
  return `<svg x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible"><path d="${RINGS[k % 3]}" fill="none" stroke="${o.c || COL.pen}" stroke-width="${o.sw || 3}" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
export function arrow(x1, y1, cx, cy, x2, y2, o = {}) {
  const a = Math.atan2(y2 - cy, x2 - cx), s = o.s || 1.9, arm = (l, da) => [x2 - l * Math.cos(a - da), y2 - l * Math.sin(a - da)];
  const [ax, ay] = arm(15 * s / 1.9, .5), [bx, by] = arm(13 * s / 1.9, -.56);
  const st = `fill="none" stroke="${o.c || COL.pen}" stroke-width="${o.sw || 2.6}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<path d="M${f(x1)} ${f(y1)} Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}" ${st}/><path d="M${f(ax)} ${f(ay)} L${f(x2)} ${f(y2)} L${f(bx)} ${f(by)}" ${st}/>`;
}

// ---- hatching. hatch(): a screen rectangle. hatchTop(): the top and left faces of a cube.
let uid = 0;
export const resetIds = () => { uid = 0; };
export function hatch(x, y, w, h, c = COL.acc, gap = 11, sw = 2) {
  const id = 'eh' + (++uid);
  let s = `<clipPath id="${id}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/></clipPath><g clip-path="url(#${id})" stroke="${c}" stroke-width="${sw}" stroke-linecap="round">`;
  for (let d = -h; d < w; d += gap) s += `<path d="${wline(x + d, y + h, x + d + h, y, d * 3 + x, 0.8)}" fill="none"/>`;
  return s + '</g>';
}
export function hatchTop(x, y, s, c = COL.acc, sw = 1.6, gap = 5) {
  const k = .866 * s, id = 'et' + (++uid);
  let o = `<clipPath id="${id}"><polygon points="${f(x)},${f(y - s / 2)} ${f(x + k)},${f(y)} ${f(x)},${f(y + s / 2)} ${f(x - k)},${f(y)}"/><polygon points="${f(x - k)},${f(y)} ${f(x)},${f(y + s / 2)} ${f(x)},${f(y + s * 1.5)} ${f(x - k)},${f(y + s)}"/></clipPath><g clip-path="url(#${id})" stroke="${c}" stroke-width="${sw}" stroke-linecap="round">`;
  for (let d = -2 * s; d < 2 * s; d += gap) o += `<path d="M${f(x - k + d)} ${f(y + s * 1.6)} l${f(s * 1.6)} ${f(-s * 2.2)}" fill="none"/>`;
  return o + '</g>';
}

// ---- book cube: ink outline, flat faces. (x, y) = centre of the top face, s = edge in px.
// o.ghost = dashed outline on paper (empty desk), o.sketch = paper faces with pen outline, o.hatch = self reported.
export function cube(x, y, s, pal = PAL.beige, o = {}) {
  const k = .866 * s, hh = s / 2, ink = o.ink || COL.ink, sw = o.sw || 1.4;
  const st = o.ghost ? `stroke="${ink}" stroke-width="${sw}" stroke-dasharray="4 4" stroke-linejoin="round"` : `stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"`;
  const P = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
  const fl = c => `fill="${o.ghost || o.sketch ? (o.ghostFill || COL.paper) : c}"${o.ghost ? ' fill-opacity=".6"' : ''}`;
  const left = `<polygon points="${P([[x - k, y], [x, y + hh], [x, y + hh + s], [x - k, y + s]])}" ${fl(pal.l)} ${st}/>`;
  const right = `<polygon points="${P([[x, y + hh], [x + k, y], [x + k, y + s], [x, y + hh + s]])}" ${fl(pal.r)} ${st}/>`;
  const top = `<polygon points="${P([[x, y - hh], [x + k, y], [x, y + hh], [x - k, y]])}" ${fl(pal.t)} ${st}/>`;
  if (o.hatch) {
    const base = cube(x, y, s, { t: COL.accTint, l: COL.accTint, r: '#F3D3E2' }, { ink: COL.accText, sw });
    return base + hatchTop(x, y, s, COL.acc, Math.max(1, s / 14), Math.max(3.5, s / 3.2)) +
      `<polygon points="${P([[x - k, y], [x, y + hh], [x, y + hh + s], [x - k, y + s]])}" fill="none" stroke="${COL.accText}" stroke-width="${sw}" stroke-linejoin="round"/>` +
      `<polygon points="${P([[x, y - hh], [x + k, y], [x, y + hh], [x - k, y]])}" fill="none" stroke="${COL.accText}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  }
  return left + right + top;
}

// ---- the book's pointing cube robot, in book pink. (x, y) = centre of the top face, q = scale (edge = 12 * q px).
export function robot(x, y, q, o = {}) {
  const K = .866, s = 12, P = (i, j, z) => [(i - j) * K * s, (i + j) * .5 * s - z * s + 6], n = v => (Math.round(v * 10) / 10).toString(), p = ([a, b]) => `${n(a)} ${n(b)}`;
  const pal = o.pal || PAL.agent, ink = COL.ink, swb = o.swb || 0.8;
  const poly = (pts, fill) => `<polygon points="${pts.map(p).join(' ')}" fill="${fill}" stroke="${ink}" stroke-width="${swb}" stroke-linejoin="round"/>`;
  const l = [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)], r = [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)], tp = [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)];
  const body = poly(l, pal.l) + poly(r, pal.r) + poly(tp, pal.t);
  const F = (u, v) => P(u, 1, v), G = (u, v) => P(1, 1 - u, v);
  const face = o.face === false ? '' : (() => {
    const eyes = [[F(.3, .64), .95], [F(.67, .61), .9]].map(([[a, b], rr]) => `<circle cx="${n(a)}" cy="${n(b)}" r="${rr}" fill="${COL.paper}"/>`).join('');
    const smile = `<path d="M${p(F(.24, .4))} Q${p(F(.46, .12))} ${p(F(.74, .37))}"/>`;
    let limb = '';
    if (o.point) {
      const a0 = G(.55, .55), el = [a0[0] + 9, a0[1] + 1.2], hd = [el[0] + 10.5, el[1] - 7.8];
      limb = `<path d="M${p(a0)} Q${p([a0[0] + 4.5, a0[1] + 2.2])} ${p(el)} Q${p([el[0] + 4.6, el[1] - 2.6])} ${p(hd)}"/>` +
        `<path d="M${p([hd[0] - 1.4, hd[1] + 1.6])} q-0.6 -3 1.9 -3.4 q2.4 0.1 2.1 2.6 q-0.5 1.9 -2.6 1.5"/><path d="M${p([hd[0] + 1.4, hd[1] - 1.7])} l5.4 -4.1"/>`;
    }
    return `<g fill="none" stroke="${COL.paper}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${smile}</g>` +
      (limb ? `<g fill="none" stroke="${COL.pen}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${limb}</g>` : '') + eyes;
  })();
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${q})"${o.op != null ? ` opacity="${f(o.op)}"` : ''}>${body}${face}</g>`;
}

// ---- iso world projection and floor plates (from the v3 kit). I.P maps world (x, y, z) to screen.
export function makeIso(origin = { x: 0, y: 0 }, unit = 20) {
  const C = Math.cos(Math.PI / 6), S = 0.5;
  const I = { O: { x: origin.x, y: origin.y }, u: unit };
  I.P = (x, y, z = 0) => [I.O.x + (x - y) * C * I.u, I.O.y + ((x + y) * S - z) * I.u];
  I.pts = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
  I.poly = (a, fill, stroke, extra = '') => `<polygon points="${I.pts(a)}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"` : ''} ${extra}/>`;
  // a world box: x, y, z = back corner; w, d, h sizes; pal = {t, l, r}
  I.box = (x, y, z, w, d, h, pal = PAL.plate, o = {}) => {
    const P = I.P, st = o.stroke === false ? null : (o.stroke || COL.ink);
    return I.poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], pal.l, st) +
      I.poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], pal.r, st) +
      I.poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], pal.t, st);
  };
  // text lying on the floor (z = Z), reading along +x
  I.tZ = (Z, x, y, txt, size, fill, wt = 500, fam = FONTS.mono, anchor = 'start') => {
    const [ox, oy] = I.P(x, y, Z), k = I.u / 20;
    return `<text transform="matrix(${f(C * k * 100) / 100},${f(S * k * 100) / 100},${f(-C * k * 100) / 100},${f(S * k * 100) / 100},${f(ox)},${f(oy)})" font-family="${fam}" font-size="${size}" font-weight="${wt}" fill="${fill}" text-anchor="${anchor}">${esc(txt)}</text>`;
  };
  // a floor plate: thin paper slab with a hand drawn pen edge on its top face
  I.plate = (x, y, w, d, o = {}) => {
    const h = o.h || 0.35, P = I.P;
    let s = I.box(x, y, -h, w, d, h, o.pal || PAL.plate, { stroke: COL.ink });
    if (o.pen !== false) {
      const c = [P(x, y, 0), P(x + w, y, 0), P(x + w, y + d, 0), P(x, y + d, 0)];
      const seed = Math.round(x * 7 + y * 13);
      s += `<path d="${[0, 1, 2, 3].map(i => wline(c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], seed + i * 5, 1.1)).join(' ')}" fill="none" stroke="${COL.pen}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`;
    }
    return s;
  };
  return I;
}

export default { COL, PAL, FONTS, f, esc, clamp, T, SER, MONO, HAND, rn, wline, wrect, ring, arrow, hatch, hatchTop, cube, robot, makeIso, resetIds };
