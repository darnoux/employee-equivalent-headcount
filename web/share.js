// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// PNG export in the GTM OS book look. Fonts and the headshot are inlined as data URIs.
// With BRAND.showAuthor the house footer (headshot, "David Arnoux", "heyarnoux.com") is baked in.
// Without it the footer keeps only the method name and "save and repost".
//
// exportCard(svgInner, opts) -> Promise<{ blob, url, svg, width, height }>
//   svgInner     SVG markup (no outer <svg>) drawn in a viewBox of opts.innerW x opts.innerH
//   opts.size    'tall' (1200 x 1500, LinkedIn) or 'wide' (1200 x 630, X and link previews)
//   opts.innerW, opts.innerH   size of the inner drawing
//   opts.kicker, opts.headline, opts.sub, opts.figure, opts.note   text, all optional
//   opts.big, opts.bigSub      wide card only: the big number and the line under it
//   opts.bigLabel              wide card only: the plain label right under the big number (default the mark)
//   opts.bigSize               wide card only: font size of the big text (default 168), smaller for words such as "No EEH"
//   opts.width, opts.height    aliases for innerW and innerH. A 1200 x 1500 drawing with no size set is a
//                              full page: drawn edge to edge, footer baked over its bottom 130 px.
//   opts.title                 alias for headline. opts.filename: also saves the PNG under that name.
// Other modules (gaps, bench) call the same function with their own drawing.

import { COL, f, esc, T, SER, MONO } from './iso.js';
import { COPY, BRAND } from './copy.js';

const SIZES = { tall: [1200, 1500], wide: [1200, 630] };
const FONT_FILES = [
  ['Young Serif', 'young-serif.woff2', 400],
  ['Space Grotesk', 'space-grotesk.woff2', '300 700'],
  ['Architects Daughter', 'architects-daughter.woff2', 400],
  ['Geist Mono', 'geist-mono.woff2', '100 900']
];
let ASSETS = null;

async function toDataURL(url, type) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('asset ' + url);
  const buf = new Uint8Array(await r.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return 'data:' + type + ';base64,' + btoa(bin);
}

/** Load fonts and the headshot once, as data URIs. */
export async function loadAssets() {
  if (ASSETS) return ASSETS;
  const base = new URL('./', import.meta.url);
  const fonts = await Promise.all(FONT_FILES.map(async ([fam, file, w]) => `@font-face{font-family:"${fam}";src:url(${await toDataURL(new URL('fonts/' + file, base), 'font/woff2')}) format("woff2");font-weight:${w}}`));
  // the headshot is only drawn with BRAND.showAuthor, so the page never fetches it otherwise
  const headshot = BRAND.showAuthor ? await toDataURL(new URL('img/david-arnoux.png', base), 'image/png') : '';
  ASSETS = { css: fonts.join(''), headshot };
  return ASSETS;
}

let MC = null;
function measure(text, font) {
  if (typeof document === 'undefined') return text.length * 0.55 * parseFloat(font.match(/(\d+)px/)[1]);
  MC = MC || document.createElement('canvas').getContext('2d');
  MC.font = font;
  // never trust a narrower width than the font would plausibly need, in case the face is still loading
  return Math.max(MC.measureText(text).width, text.length * (/Serif/.test(font) ? 0.58 : 0.5) * parseFloat(font.match(/(\d+)px/)[1]));
}
function wrap(text, font, maxW, maxLines = 2) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (measure(t, font) > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

/** The house footer: headshot, name, brand line, a mono note, "save and repost". Without BRAND.showAuthor only "save and repost". */
export function footer(W, H, headshot, note) {
  const y = H - 22 - 80, cy = y + 40;
  let s = `<line x1="48" y1="${y - 10}" x2="${W - 48}" y2="${y - 10}" stroke="${COL.line}" stroke-width="1.5"/>`;
  if (!BRAND.showAuthor) {
    s += T(W - 48, cy - 6, COPY.share.saveRepost, { size: 30, w: 650, anchor: 'end' });
    s += T(W - 48, cy + 28, COPY.share.helpNetwork, { size: 27, fill: COL.ink2, anchor: 'end' });
    return s;
  }
  s += `<clipPath id="hs"><circle cx="${48 + 32}" cy="${cy}" r="32"/></clipPath>`;
  s += `<circle cx="80" cy="${cy}" r="36.5" fill="${COL.line}"/><circle cx="80" cy="${cy}" r="35" fill="${COL.paper}"/>`;
  s += `<image href="${headshot}" x="48" y="${cy - 32}" width="64" height="64" clip-path="url(#hs)" preserveAspectRatio="xMidYMid slice"/>`;
  s += T(128, cy - 6, BRAND.by, { size: 30, w: 650, ls: -0.3 });
  s += T(128, cy + 28, BRAND.site, { size: 27, fill: COL.ink2 });
  if (note) s += MONO(W / 2 + 20, cy + 8, note, { size: 19, fill: COL.ink3, ls: 1, anchor: 'middle' });
  s += T(W - 48, cy - 6, COPY.share.saveRepost, { size: 30, w: 650, anchor: 'end' });
  s += T(W - 48, cy + 28, COPY.share.helpNetwork, { size: 27, fill: COL.ink2, anchor: 'end' });
  return s;
}

function kickerLine(x, y, size) {
  return `<text x="${x}" y="${y}" font-family="Space Grotesk" font-size="${size}" fill="${COL.ink}"><tspan font-weight="700" fill="${COL.accText}">EEH</tspan><tspan font-weight="500" dx="10">= ${esc(BRAND.name.toLowerCase())}</tspan></text>`;
}

/** Build the card SVG as a string (no rendering). Exposed for tests. */
export function cardSVG(svgInner, opts, assets) {
  opts = { ...opts, innerW: opts.innerW || opts.width, innerH: opts.innerH || opts.height, headline: opts.headline || opts.title };
  const full = !opts.size && opts.innerW === 1200 && opts.innerH === 1500;
  const size = opts.size === 'wide' ? 'wide' : 'tall';
  const [W, H] = SIZES[size];
  const iw = opts.innerW || 1040, ih = opts.innerH || 900;
  let s = `<rect width="${W}" height="${H}" fill="${COL.paper}"/>`;
  if (full) {
    s += `<svg x="0" y="0" width="1200" height="1500" viewBox="0 0 1200 1500" overflow="hidden">${svgInner}</svg>`;
    s += `<rect x="0" y="${1500 - 22 - 80 - 28}" width="1200" height="${22 + 80 + 28}" fill="${COL.paper}"/>`;
  } else if (size === 'tall') {
    s += kickerLine(56, 74, 30);
    const hl = wrap(opts.headline || '', '400 62px "Young Serif"', W - 120, 2);
    let y = 160;
    hl.forEach((l, i) => { s += SER(52, y + i * 72, l, { size: 62, ls: -0.5 }); });
    y += (hl.length - 1) * 72;
    if (opts.sub) {
      // the subtitle wraps to at most 3 lines so it never runs off the card. The pen stroke underlines the last line.
      const sf = '600 32px "Space Grotesk"', sl = wrap(opts.sub, sf, W - 112, 3);
      sl.forEach((l, i) => { s += T(54, y + 64 + i * 42, l, { size: 32, w: 600, ls: -0.3 }); });
      y += Math.max(0, sl.length - 1) * 42;
      const sw = Math.min(W - 112, measure(sl[sl.length - 1] || '', sf));
      s += `<path d="M54 ${y + 80} C ${54 + sw * .3} ${y + 75}, ${54 + sw * .65} ${y + 85}, ${54 + sw + 6} ${y + 77}" fill="none" stroke="${COL.pen}" stroke-width="4.5" stroke-linecap="round"/>`;
      y += 80;
    }
    const fy = y + 40, fh = H - 22 - 80 - 34 - fy, fx = 48, fw = W - 96;
    s += `<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="${COL.sheet}" stroke="${COL.line}" stroke-width="1.5"/>`;
    s += MONO(fx + 32, fy + 46, 'FIGURE 1', { size: 21, fill: COL.accText, ls: 3 }) + MONO(fx + 170, fy + 46, (opts.figure || COPY.org.title).toUpperCase(), { size: 21, fill: COL.ink3, ls: 2 });
    s += MONO(fx + fw - 28, fy + 46, BRAND.mark, { size: 17, fill: COL.ink3, ls: 1, anchor: 'end' });
    const bx = fx + 16, by = fy + 64, bw = fw - 32, bh = fh - 76;
    s += `<svg x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" viewBox="0 0 ${iw} ${ih}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${svgInner}</svg>`;
  } else {
    s += kickerLine(48, 62, 24);
    if (opts.big != null) {
      s += SER(44, 236, String(opts.big), { size: opts.bigSize || 168, ls: -3 });
      s += opts.bigLabel ? T(52, 290, opts.bigLabel, { size: 26, w: 600 }) : MONO(52, 290, BRAND.mark, { size: 16, fill: COL.accText, ls: 1.5 });
      let y = 350;
      // headline up to 3 lines at 30 px so it never loses its last words. The sub line gets what is left above the footer.
      let hlN = 0;
      if (opts.headline) {
        const hl = wrap(opts.headline, '400 30px "Young Serif"', 470, 3);
        hl.forEach((l, i) => { s += SER(52, y + i * 38, l, { size: 30 }); });
        y += hl.length * 38 + 8;
        hlN = hl.length;
      }
      const lines = wrap(opts.bigSub || '', '500 24px "Space Grotesk"', 470, hlN >= 3 ? 2 : 3);
      lines.forEach((l, i) => { s += T(52, y + i * 32, l, { size: 24, fill: COL.ink2 }); });
    } else {
      const hl = wrap(opts.headline || '', '400 48px "Young Serif"', 480, 3);
      hl.forEach((l, i) => { s += SER(48, 150 + i * 58, l, { size: 48 }); });
    }
    const fx = 560, fy = 34, fw = 600, fh = 630 - 22 - 80 - 30 - fy;
    s += `<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="${COL.sheet}" stroke="${COL.line}" stroke-width="1.5"/>`;
    s += `<svg x="${fx + 10}" y="${fy + 10}" width="${fw - 20}" height="${fh - 20}" viewBox="0 0 ${iw} ${ih}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${svgInner}</svg>`;
  }
  s += footer(W, H, assets.headshot, opts.note != null ? opts.note : (BRAND.showAuthor ? COPY.share.cardMid : ''));
  return { W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><style>${assets.css}</style></defs>${s}</svg>` };
}

/** Render to a PNG blob in the browser. */
export async function exportCard(svgInner, opts = {}) {
  const assets = await loadAssets();
  if (document.fonts && document.fonts.load) {
    try { await Promise.all(['400 34px "Young Serif"', '500 24px "Space Grotesk"', '600 24px "Space Grotesk"', '400 24px "Architects Daughter"', '500 16px "Geist Mono"'].map(x => document.fonts.load(x))); } catch { /* measure falls back to an estimate */ }
  }
  const { W, H, svg } = cardSVG(svgInner, opts, assets);
  const src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.width = W; img.height = H;
    img.src = src;
    await img.decode();
    // give embedded fonts one frame to settle before rasterising
    await new Promise(r => setTimeout(r, 120));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);
    const blob = await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('png'))), 'image/png'));
    if (opts.filename) download(blob, /\.png$/.test(opts.filename) ? opts.filename : opts.filename + '.png');
    return { blob, url: URL.createObjectURL(blob), svg, width: W, height: H };
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Save a blob with a file name. */
export function download(blob, name) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default { exportCard, cardSVG, loadAssets, footer, download };
