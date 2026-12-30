// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Company benchmarks. First the primary chart, agent FTE from public statements (agents.js, web/data/agents.json).
// Then the second view, method C, the revenue efficiency multiple. Revenue per employee / the private B2B SaaS median.
// Pure SVG strings plus a small DOM mount. No requests outside this site, no inline style attributes.
//
// mount(el, result, profile) -> { update(result, profile) }
// The user's own scan sits on its own chart. The page shows it once as a separate note. The company PNG leaves it out.

import { COPY, BRAND } from './copy.js';
import { COL, FONTS, f, esc, T, SER, MONO, HAND, ring, arrow, cube, wline } from './iso.js';
import { agentsHtml } from './agents.js';

COPY.bench = {
  kicker: 'SECOND VIEW · METHOD C · REVENUE EFFICIENCY MULTIPLE',
  title: 'Revenue per employee against the SaaS median',
  lede: m => 'The revenue efficiency multiple is a company’s revenue per employee divided by ' + usd(m.benchmark.value) + ', the median revenue per employee of private B2B SaaS companies (SaaS Capital 2026). The dashed tower draws the same ratio in people, for scale.',
  pricing: 'Revenue per employee also reflects sector, pricing power, capital and compute spend. A high multiple says the revenue is large for the team. Agents are one possible reason among several. Companies outside B2B SaaS carry a sector note.',
  team: 'team',
  implied: 'SaaS median',
  scale: 'Log scale. One cube = ten times more people.',
  legendTeam: 'Real team',
  legendImplied: 'Revenue / SaaS median revenue per employee, drawn in people',
  needs: (n) => 'The dashed tower is revenue divided by the SaaS median revenue per employee. It comes to ' + n + '.',
  noHeadcount: 'Headcount not published, so no multiple.',
  headcount: 'Team',
  revenue: 'Revenue',
  range: (lo, hi) => 'trackers say ' + lo + ' to ' + hi,
  multRange: (lo, hi) => lo + ' to ' + hi,
  conf: { high: 'high confidence', medium: 'medium confidence', low: 'low confidence' },
  sources: 'Sources',
  aiShare: 'How much of the work AI does',
  export: 'Save the benchmark card',
  exportHint: 'PNG, 1200 x 1500',
  cardKicker: 'FIGURE 3 · REVENUE EFFICIENCY MULTIPLE · METHOD C',
  cardTitle1: 'Revenue per employee',
  cardTitle2: 'against the SaaS median',
  cardNote: m => 'Revenue efficiency multiple = revenue per employee / ' + usd(m.benchmark.value) + ' (SaaS Capital 2026 private B2B SaaS median). It also reflects sector, pricing power, capital and compute spend. Starred companies sit outside B2B SaaS.',
  sector: 'Sector',
  cardPen: (n, t) => n + ' people, revenue of ' + t,
  rev: { 'run-rate': 'run-rate', ARR: 'ARR', annual: 'annual revenue', ttm: 'revenue, trailing twelve months', estimate: 'estimate' },
  basis: { ttm: 'on trailing twelve month revenue', 'run-rate': 'on run-rate', ARR: 'on ARR', annual: 'on annual revenue', estimate: 'on an estimate' },
  altBasis: (mult, type) => mult + ' ' + (B.basis[type] || type) + '.',
  groups: { ai_lab: 'AI lab', ai_native: 'AI native', lean_classic: 'lean classic', historic: 'historic', contrast: 'contrast' },
  loadFail: 'The company data could not load.'
};
const B = COPY.bench;

// ---------- numbers
export function sig2(x) {
  if (!isFinite(x) || x === 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1);
  return Math.round(x / p) * p;
}
export function fmtN(x) {
  if (x == null || !isFinite(x)) return 'n/a';
  const v = sig2(x);
  if (Math.abs(v) >= 100) return Math.round(v).toLocaleString('en-US');
  if (Math.abs(v) >= 10) return String(Math.round(v));
  return String(+v.toPrecision(2));
}
export function fmtExact(x) { return x == null ? 'n/a' : Math.round(x).toLocaleString('en-US'); }
export function usd(x) {
  if (x == null) return 'n/a';
  if (x >= 1e9) return (+(x / 1e9).toPrecision(3)) + ' billion USD';
  if (x >= 1e6) return (+(x / 1e6).toPrecision(3)) + ' million USD';
  return Math.round(x).toLocaleString('en-US') + ' USD';
}
export function usdShort(x) {
  if (x >= 1e9) return '$' + (+(x / 1e9).toPrecision(3)) + 'B';
  if (x >= 1e6) return '$' + (+(x / 1e6).toPrecision(3)) + 'M';
  return '$' + Math.round(x).toLocaleString('en-US');
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDate(d) {
  if (!d) return '';
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(d);
  if (!m) return d;
  if (m[3]) return (+m[3]) + ' ' + MONTHS[+m[2] - 1] + ' ' + m[1];
  if (m[2]) return MONTHS[+m[2] - 1] + ' ' + m[1];
  return m[1];
}

/** derive(company, benchmarkValue) -> revenue / median (drawn as the ghost tower), the revenue efficiency multiple and its range. Multiplier uses headcount.value (the larger tracker figure where they disagree). */
export function derive(c, bv) {
  const implied = c.revenue.value / bv;
  const hc = c.headcount.value;
  const mult = hc ? implied / hc : null;
  const lo = c.headcount.high ? implied / c.headcount.high : mult;
  const hi = c.headcount.low ? implied / c.headcount.low : mult;
  const multAlt = hc && c.revenue_alt ? c.revenue_alt.value / bv / hc : null;
  return { implied, mult, multLow: lo, multHigh: hi, multAlt, revPerHead: hc ? c.revenue.value / hc : null };
}
export const FEATURED = ['anthropic', 'higgsfield'];
export function rows(data) {
  const bv = data.meta.benchmark.value, rank = c => { const i = FEATURED.indexOf(c.id); return i < 0 ? 99 : i; };
  return data.companies.map(c => ({ c, d: derive(c, bv) }))
    .sort((a, b) => rank(a.c) - rank(b.c) || (b.d.mult ?? -1) - (a.d.mult ?? -1));
}
export function multText(d) {
  if (d.mult == null) return 'n/a';
  if (d.multLow != null && d.multHigh != null && sig2(d.multLow) !== sig2(d.multHigh)) return fmtN(d.multLow) + 'x to ' + fmtN(d.multHigh) + 'x';
  return fmtN(d.mult) + 'x';
}

// ---------- iso towers. Stack of cubes, one cube per decade (log10), last cube partial.
const NAVY = { t: '#5A68A8', l: '#1C2B6B', r: '#121D4D' };
function prism(x, y, s, h, pal, o = {}) {
  // (x, y) = centre of the bottom diamond, h = height in px
  const k = .866 * s, hh = s / 2, P = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
  const st = o.ghost ? `stroke="${COL.ink3}" stroke-width="1.3" stroke-dasharray="4 4" stroke-linejoin="round"` : `stroke="${COL.ink}" stroke-width="1.3" stroke-linejoin="round"`;
  const fl = c => o.ghost ? `fill="${COL.paper}" fill-opacity=".7"` : `fill="${c}"`;
  const yt = y - h;
  return `<polygon points="${P([[x - k, yt], [x, yt + hh], [x, y + hh], [x - k, y]])}" ${fl(pal.l)} ${st}/>` +
    `<polygon points="${P([[x, yt + hh], [x + k, yt], [x + k, y], [x, y + hh]])}" ${fl(pal.r)} ${st}/>` +
    `<polygon points="${P([[x, yt - hh], [x + k, yt], [x, yt + hh], [x - k, yt]])}" ${fl(pal.t)} ${st}/>`;
}
/** tower(x, groundY, s, n, opts) -> SVG. n = people. Returns { svg, top } where top is the screen y of the tower top. */
export function tower(x, gy, s, n, o = {}) {
  const dec = n > 1 ? Math.log10(n) : 0.05;
  let svg = '', i = 0;
  for (; i + 1 <= dec; i++) svg += prism(x, gy - i * s, s, s, o.pal || NAVY, o);
  const rest = dec - i;
  if (rest > 0.02) svg += prism(x, gy - i * s, s, rest * s, o.pal || NAVY, o);
  return { svg, top: gy - dec * s - s / 2 };
}
export function pairSVG(c, d, o = {}) {
  const s = o.s || 18, W = o.w || 200, gy = o.gy || 196;
  const xa = W * 0.25, xb = W * 0.75, ls = o.ls || 16;
  let out = '';
  // ground line
  out += `<path d="${wline(10, gy + s * .5 + 4, W - 10, gy + s * .5 + 4, 3, 0.9)}" fill="none" stroke="${COL.line}" stroke-width="1.6"/>`;
  const g = tower(xb, gy, s, d.implied, { ghost: true });
  out += g.svg;
  if (c.headcount.value) {
    const a = tower(xa, gy, s, c.headcount.value);
    out += a.svg;
    out += T(xa, gy + s + 16, B.team, { size: ls, anchor: 'middle', fill: COL.ink2 });
  } else {
    out += HAND(xa, gy - 4, '?', { size: 30, anchor: 'middle', rot: 0 });
    out += T(xa, gy + s + 16, B.team, { size: ls, anchor: 'middle', fill: COL.ink2 });
  }
  out += T(xb, gy + s + 16, B.implied, { size: ls, anchor: 'middle', fill: COL.ink2 });
  return out;
}

// ---------- share card body. 1200 x 1500, bottom 260 px left free for the house footer.
export function cardSVG(data, result) {
  const R = rows(data).filter(r => r.d.mult != null);
  const m = data.meta;
  let s = `<rect width="1200" height="1500" fill="${COL.paper}"/>`;
  s += MONO(72, 96, B.cardKicker, { size: 20, fill: COL.pen, ls: 3 });
  s += SER(72, 176, B.cardTitle1, { size: 64 });
  s += SER(72, 252, B.cardTitle2, { size: 64 });
  s += `<path d="${wline(72, 276, 690, 272, 9, 1.4)}" fill="none" stroke="${COL.pen}" stroke-width="3.2" stroke-linecap="round"/>`;
  // grid of towers, 4 columns
  const cols = 4, cw = 264, ch = 196, x0 = 72, y0 = 300;
  s += `<rect x="56" y="${y0 - 12}" width="1088" height="${Math.ceil(R.length / cols) * ch + 16}" fill="${COL.sheet}" stroke="${COL.line}" stroke-width="1.5"/>`;
  R.forEach((r, i) => {
    const cx = x0 + (i % cols) * cw, cy = y0 + Math.floor(i / cols) * ch, tx = cx + 118;
    s += `<g transform="translate(${cx} ${cy})">` + pairSVG(r.c, r.d, { s: 15, w: 116, gy: 146, ls: 14 }) + '</g>';
    s += SER(tx, cy + 48, fmtN(r.d.mult) + 'x', { size: 36 });
    s += T(tx, cy + 78, r.c.name, { size: 17, w: 600 });
    s += T(tx, cy + 102, fmtN(r.c.headcount.value) + ' people', { size: 15, fill: COL.ink2 });
    s += T(tx, cy + 124, usdShort(r.d.revPerHead) + ' per person' + (r.c.sector_note ? ' *' : ''), { size: 15, fill: COL.ink2 });
    s += MONO(tx, cy + 146, B.conf[r.c.confidence] + (r.d.multAlt != null ? ' · TTM' : ''), { size: 12, fill: COL.ink3, ls: 1 });
    if (r.d.multAlt != null) s += MONO(tx, cy + 166, fmtN(r.d.multAlt) + 'x ON RUN-RATE', { size: 12, fill: COL.ink3, ls: 1 });
    if (r.c.id === 'anthropic') s += ring(cx - 22, cy - 10, cw + 26, ch, 1, { sw: 3 });
  });
  const yb = y0 + Math.ceil(R.length / cols) * ch + 36;
  s += T(72, yb, B.scale, { size: 18, fill: COL.ink2 });
  s += wrap(B.cardNote(m), 72, yb + 30, 1050, 18, COL.ink2);
  return s;
}
function wrap(text, x, y, width, size, fill) {
  const per = Math.floor(width / (size * 0.52));
  const words = String(text).split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > per) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  return lines.map((l, i) => T(x, y + i * size * 1.45, l, { size, fill })).join('');
}

// ---------- DOM
const CSS = `
.bn{--ink:${COL.ink};--ink2:${COL.ink2};--ink3:${COL.ink3};--line:${COL.line};--pen:${COL.pen};--paper:${COL.paper};--sheet:${COL.sheet};font-size:16px;color:var(--ink)}
.bn h2{font-family:"${FONTS.serif}",Georgia,serif;font-weight:400;font-size:clamp(28px,4vw,44px);line-height:1.15;margin:8px 0 16px}
.bn .bn-kick{font-family:"${FONTS.mono}",ui-monospace,monospace;font-size:14px;letter-spacing:.12em;color:var(--pen);margin:0}
.bn p{line-height:1.55;max-width:72ch}
.bn .bn-warn{border-left:3px solid var(--pen);padding:8px 16px;background:var(--sheet)}
.bn .bn-legend{display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;color:var(--ink2);margin:16px 0}
.bn .bn-legend svg{vertical-align:middle}
.bn ol.bn-grid{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(288px,1fr));gap:16px}
.bn .bn-card{background:var(--sheet);border:1.5px solid var(--line);padding:16px;display:flex;flex-direction:column;gap:8px}
.bn .bn-top{display:flex;gap:8px;align-items:flex-start}
.bn .bn-top svg{flex:0 0 120px;width:120px;height:auto}
.bn .bn-mult{font-family:"${FONTS.serif}",Georgia,serif;font-size:36px;line-height:1}
.bn h3{font-size:20px;margin:4px 0 0}
.bn .bn-tag{font-family:"${FONTS.mono}",ui-monospace,monospace;font-size:14px;letter-spacing:.06em;color:var(--ink3);text-transform:uppercase}
.bn .bn-tag.low{color:#8A3A1E}
.bn dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 12px}
.bn dt{color:var(--ink3)}
.bn dd{margin:0}
.bn .bn-small{font-size:16px;color:var(--ink2)}
.bn .bn-src{font-size:16px;display:flex;flex-wrap:wrap;gap:0 16px;align-items:center;margin-top:auto}
.bn .bn-src a{color:var(--pen);min-height:44px;display:inline-flex;align-items:center}
.bn button{font:inherit;font-size:16px;min-height:44px;padding:8px 16px;border:1.5px solid var(--ink);background:var(--ink);color:var(--paper);cursor:pointer}
.bn button:focus-visible,.bn a:focus-visible{outline:3px solid var(--pen);outline-offset:2px}
.bn .bn-bar{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:24px 0}
`;
export function adoptCSS(id, css) {
  if (typeof document === 'undefined' || document[id]) return;
  document[id] = true;
  // Constructable stylesheets only. The page CSP (default-src 'self') blocks <style> elements and style attributes.
  if (!('adoptedStyleSheets' in document) || typeof CSSStyleSheet === 'undefined') return;
  const sh = new CSSStyleSheet(); sh.replaceSync(css); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh];
}
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== '') e.append(k.nodeType ? k : String(k));
  return e;
}
function svgEl(viewBox, inner, label, cls, size) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', viewBox);
  if (size) { s.setAttribute('width', size[0]); s.setAttribute('height', size[1]); }
  if (!label) s.setAttribute('aria-hidden', 'true');
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); }
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = inner;
  return s;
}
const safeUrl = u => /^https:\/\/[^\s"<>]+$/.test(u) ? u : null;
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'link'; } };

let dataP = null, agentsP = null;
const getJ = f => fetch(new URL('./data/' + f, import.meta.url)).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
export function loadData() {
  if (!dataP) dataP = getJ('companies.json');
  return dataP;
}
export function loadAgents() {
  if (!agentsP) agentsP = getJ('agents.json');
  return agentsP;
}

export async function mount(el, result, profile, opts = {}) {
  adoptCSS('__eehBenchCss', CSS);
  let data, agents = null;
  try { data = opts.data || await loadData(); }
  catch { el.replaceChildren(h('p', {}, B.loadFail)); return { update() {} }; }
  try { agents = opts.agents || await loadAgents(); } catch { agents = null; }

  function render() {
    const m = data.meta, R = rows(data);
    el.replaceChildren();
    el.classList.add('bn');
    if (agents) {
      const box = h('div', { class: 'bn-agents' });
      box.innerHTML = agentsHtml(agents);
      el.append(box);
    }
    el.append(
      h('p', { class: 'bn-kick bn-second' }, B.kicker),
      h('h2', { class: 'bn-h2-second' }, B.title),
      h('p', {}, B.lede(m)),
      h('p', { class: 'bn-warn' }, B.pricing)
    );
    el.append(h('div', { class: 'bn-legend' },
      svgEl('-14 -24 28 40', prism(0, 0, 14, 14, NAVY), null, null, [21, 30]), h('span', {}, B.legendTeam),
      svgEl('-14 -24 28 40', prism(0, 0, 14, 14, NAVY, { ghost: true }), null, null, [21, 30]), h('span', {}, B.legendImplied),
      h('span', {}, B.scale)));
    const list = h('ol', { class: 'bn-grid' });
    for (const r of R) list.append(card(r, m));
    el.append(list);
    el.append(h('div', { class: 'bn-bar' },
      h('button', { type: 'button', onclick: share }, B.export),
      h('span', { class: 'bn-small' }, B.exportHint)));
    el.append(h('p', { class: 'bn-small' }, m.caveats.join(' ')),
      h('p', { class: 'bn-small' }, BRAND.credit));
  }

  function card({ c, d }, m) {
    const label = c.name + ', team ' + (c.headcount.value ? fmtExact(c.headcount.value) : 'not published') + ', revenue divided by the SaaS median revenue per employee ' + fmtN(d.implied) + '. ' + B.scale;
    const hcText = c.headcount.value ? fmtExact(c.headcount.value) + ' people (' + fmtDate(c.headcount.date) + ')' + (c.headcount.low ? ', ' + B.range(fmtExact(c.headcount.low), fmtExact(c.headcount.high)) : '') : B.noHeadcount;
    const revLine = r => usd(r.value) + ' ' + (B.rev[r.type] || r.type) + ' (' + fmtDate(r.date) + ')';
    const revText = revLine(c.revenue) + (c.revenue_alt ? '. ' + revLine(c.revenue_alt) : '');
    const srcs = [...new Set([...(c.headcount.src || []), ...(c.revenue.src || []), ...((c.revenue_alt && c.revenue_alt.src) || []), ...((c.ai_share && c.ai_share.src) || [])])].map(safeUrl).filter(Boolean);
    return h('li', { class: 'bn-card' },
      h('div', { class: 'bn-top' },
        svgEl('0 0 120 196', pairSVG(c, d, { s: 16, w: 120, gy: 156 }), label),
        h('div', {},
          h('div', { class: 'bn-mult' }, multText(d)),
          d.multAlt != null ? h('div', { class: 'bn-tag' }, 'Headline ' + (B.basis[c.revenue.type] || '') + '. ' + B.altBasis(fmtN(d.multAlt) + 'x', c.revenue_alt.type)) : null,
          h('h3', {}, c.name),
          h('div', { class: 'bn-tag' + (c.confidence === 'low' ? ' low' : '') }, B.conf[c.confidence] + ' · ' + (B.groups[c.group] || '')))),
      h('dl', {},
        h('dt', {}, B.headcount), h('dd', {}, hcText),
        h('dt', {}, B.revenue), h('dd', {}, revText)),
      h('p', { class: 'bn-small' }, B.needs(fmtN(d.implied)) + (c.headcount.note ? ' ' + c.headcount.note : '') + (c.revenue.note ? ' ' + c.revenue.note : '') + (c.note ? ' ' + c.note : '')),
      c.sector_note ? h('p', { class: 'bn-small bn-sector' }, h('strong', {}, B.sector + '. '), c.sector_note) : null,
      c.ai_share ? h('p', { class: 'bn-small' }, h('strong', {}, B.aiShare + '. '), c.ai_share.text) : null,
      h('div', { class: 'bn-src' }, h('span', {}, B.sources), srcs.map(u => h('a', { href: u, rel: 'noopener noreferrer', target: '_blank' }, host(u)))));
  }

  async function share() {
    const inner = cardSVG(data, result);
    try {
      const { exportCard } = await import('./share.js');
      await exportCard(inner, { width: 1200, height: 1500, filename: 'eeh-company-benchmarks.png', title: B.title });
    } catch {
      const blob = new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 1200 1500">${inner}${T(72, 1440, BRAND.credit, { size: 24 })}</svg>`], { type: 'image/svg+xml' });
      const a = h('a', { href: URL.createObjectURL(blob), download: 'eeh-company-benchmarks.svg' });
      document.body.append(a); a.click(); a.remove();
    }
  }

  render();
  return { update(r, p) { result = r; profile = p; render(); } };
}

export default { mount, derive, rows, cardSVG, pairSVG, tower, fmtN, usd };
