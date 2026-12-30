// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Country map, method D (illustrative). Isometric tile-grid cartogram: one cube per country on a hand-placed grid, no geodata.
// EE = labour force x share using generative AI x share of hours saved per user. Chat use only and illustrative.
//
// mount(el, result, profile) -> { update(result, profile), setMetric(key) }
// The user's own scan never appears on this map.

import { COPY, BRAND } from './copy.js';
import { COL, FONTS, f, T, SER, MONO, HAND, wline, ring } from './iso.js';
import { adoptCSS } from './bench.js';

COPY.map = {
  kicker: 'MAP · METHOD D · ILLUSTRATIVE',
  title: 'Employee equivalent map',
  lede: 'How many full-time people the AI chat use of each country adds up to. Labour force times the share of people using generative AI times the share of work hours that use saves (6.3 percent per user, calibrated on the St. Louis Fed US survey).',
  floor: 'These figures exclude agent and API work. The shared US hours-saved constant can overstate or understate any country, so the results are illustrative.',
  metrics: {
    pct: { label: 'Share of workforce', unit: '% of labour force', note: 'Cube height = EE as a share of the labour force.' },
    total: { label: 'Total EE', unit: 'full-time equivalents', note: 'Cube height = total EE, square root scale so small countries stay visible.' },
    aui: { label: 'Claude usage index', unit: 'Anthropic AI Usage Index', note: 'Cube height = Anthropic AI Usage Index (Claude.ai only, 1.0 = usage in line with population). It does not enter EE.' }
  },
  ghost: 'Dashed tile = no published value',
  top: 'Top 10',
  pick: 'Pick a country',
  pickNone: 'Choose',
  tapHint: 'Hover or tap a cube. On a small screen, scroll the map sideways.',
  fields: {
    ee: 'Employee equivalent',
    pct: 'Share of labour force',
    lf: 'Labour force',
    adoption: 'Uses generative AI',
    aui: 'Claude usage index',
    claudeWork: 'Claude.ai chats about work',
    none: 'no published value'
  },
  people: n => n + ' full-time people',
  srcLine: 'Microsoft AI Diffusion Report 2026 Q2, World Bank labour force, St. Louis Fed time saved, Anthropic Economic Index.',
  sourcesTitle: 'Sources and caveats',
  export: 'Save the map card',
  exportHint: 'PNG, 1200 x 1500',
  cardKicker: 'FIGURE 4 · EMPLOYEE EQUIVALENT MAP · METHOD D',
  cardTitle1: 'How many people does',
  cardTitle2: 'each country’s AI use add up to?',
  cardFloor: 'These figures exclude agent and API work. The shared US hours-saved constant can overstate or understate any country, so the results are illustrative.',
  loadFail: 'The country data could not load.'
};
const M = COPY.map;

// ---------- numbers
export function fmtBig(n) {
  if (n == null) return null;
  if (n >= 1e7) return Math.round(n / 1e6) + ' million';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + ' million';
  if (n >= 1e4) return Math.round(n / 1e3).toLocaleString('en-US') + ',000';
  if (n >= 100) return (Math.round(n / 10) * 10).toLocaleString('en-US');
  return String(Math.round(n));
}
const pct = (v, d = 1) => v == null ? null : (+v).toFixed(d) + '%';

export const METRICS = {
  pct: { get: c => c.ee_pct_labour, fmt: v => pct(v, 2), scale: 'linear' },
  total: { get: c => c.ee, fmt: v => fmtBig(v), scale: 'sqrt' },
  aui: { get: c => c.aui, fmt: v => v == null ? null : (+v).toFixed(1), scale: 'linear' }
};
export function topN(countries, key, n = 10) {
  const g = METRICS[key].get;
  return countries.filter(c => g(c) != null).sort((a, b) => g(b) - g(a)).slice(0, n);
}

// ---------- drawing. Staggered-free iso board: tile (col,row) sits at screen (x0 + col*w, y0 + row*w/2). Rows drawn back to front.
const RAMP = ['#E6DECF', '#C9C3D6', '#9AA0C4', '#6672A8', '#1C2B6B'];
const SIDE = [['#D3CABA', '#BDB3A1'], ['#B1AAC2', '#9A93AE'], ['#7F86AE', '#6A7199'], ['#4D5890', '#3D4777'], ['#142154', '#0D1740']];
export function bucket(v, max, scale) {
  if (v == null) return -1;
  const x = scale === 'sqrt' ? Math.sqrt(v / max) : v / max;
  return Math.min(4, Math.floor(x * 5));
}
export function mapSVG(data, key, o = {}) {
  const C = data.countries, w = o.w || 40, x0 = o.x0 ?? 40, y0 = o.y0 ?? 150, HMAX = o.hmax || 120;
  const m = METRICS[key], vals = C.map(m.get).filter(v => v != null), max = Math.max(...vals);
  const k = w * 0.43, hh = k * 0.577;
  const P = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
  const sorted = [...C].sort((a, b) => a.row - b.row || a.col - b.col);
  let s = '';
  // board
  const bx0 = x0 - w * .6, bx1 = x0 + (data.meta.grid.cols) * w + w * .1, by0 = y0 - w * .6, by1 = y0 + data.meta.grid.rows * w / 2 + w * .2;
  s += `<rect x="${f(bx0)}" y="${f(by0)}" width="${f(bx1 - bx0)}" height="${f(by1 - by0)}" fill="${COL.panel}" rx="4"/>`;
  s += `<path d="${wline(bx0, by1 + 4, bx1, by1 + 2, 21, 1.2)}" fill="none" stroke="${COL.line}" stroke-width="2"/>`;
  for (const c of sorted) {
    const v = m.get(c), cx = x0 + c.col * w, cy = y0 + c.row * w / 2;
    const id = `data-iso="${c.iso3}"`;
    if (v == null) {
      s += `<g ${id} class="mp-t mp-ghost"><polygon points="${P([[cx, cy - hh], [cx + k, cy], [cx, cy + hh], [cx - k, cy]])}" fill="${COL.paper}" fill-opacity=".8" stroke="${COL.ink3}" stroke-width="1" stroke-dasharray="3 3"/></g>`;
      continue;
    }
    const x = m.scale === 'sqrt' ? Math.sqrt(v / max) : v / max;
    const h = 3 + x * HMAX, b = bucket(v, max, m.scale), yt = cy - h;
    s += `<g ${id} class="mp-t">` +
      `<polygon points="${P([[cx - k, yt], [cx, yt + hh], [cx, cy + hh], [cx - k, cy]])}" fill="${SIDE[b][0]}" stroke="${COL.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
      `<polygon points="${P([[cx, yt + hh], [cx + k, yt], [cx + k, cy], [cx, cy + hh]])}" fill="${SIDE[b][1]}" stroke="${COL.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
      `<polygon points="${P([[cx, yt - hh], [cx + k, yt], [cx, yt + hh], [cx - k, yt]])}" fill="${RAMP[b]}" stroke="${COL.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
      `</g>`;
  }
  // region names on the board floor
  for (const [t, cc, rr] of [['AMERICAS', 0.2, 14.4], ['EUROPE', 7.4, 2], ['AFRICA', 8, 14.4], ['ASIA', 20.6, 0.2], ['OCEANIA', 23.5, 14.4]]) {
    s += MONO(x0 + cc * w, y0 + rr * w / 2, t, { size: 13, fill: COL.ink3, ls: 2 });
  }
  // pen notes on the top 3, spread above the board so they never collide
  if (o.notes !== false) {
    const top = topN(C, key, 3).map(c => {
      const v = m.get(c), x = m.scale === 'sqrt' ? Math.sqrt(v / max) : v / max;
      return { c, v, cx: x0 + c.col * w, ty: y0 + c.row * w / 2 - 3 - x * HMAX - hh };
    }).sort((a, b) => a.cx - b.cx);
    let end = bx0;
    top.forEach((t, i) => {
      const label = t.c.name + ' ' + m.fmt(t.v), tw = label.length * 10.5;
      const lx = Math.max(t.cx - tw / 2, end + 24), ly = Math.min(by0, t.ty - 30) - 24 - (i % 2) * 26;
      end = lx + tw;
      const ax = lx + tw / 2;
      s += `<path d="M${f(ax)} ${f(ly + 8)} Q${f((ax + t.cx) / 2 + 12)} ${f((ly + t.ty) / 2)} ${f(t.cx)} ${f(t.ty - 6)}" fill="none" stroke="${COL.pen}" stroke-width="2" stroke-linecap="round"/>`;
      s += HAND(lx, ly, label, { size: 22, rot: -2 });
    });
  }
  return s;
}

// ---------- share card body. 1200 x 1500, bottom 260 px left free for the house footer.
export function cardSVG(data, key) {
  const mm = M.metrics[key], m = METRICS[key];
  let s = `<rect width="1200" height="1500" fill="${COL.paper}"/>`;
  s += MONO(72, 96, M.cardKicker, { size: 20, fill: COL.pen, ls: 3 });
  s += SER(72, 172, M.cardTitle1, { size: 56 });
  s += SER(72, 240, M.cardTitle2, { size: 56 });
  s += `<path d="${wline(72, 264, 980, 260, 5, 1.4)}" fill="none" stroke="${COL.pen}" stroke-width="3.2" stroke-linecap="round"/>`;
  s += T(72, 304, mm.label + '. ' + mm.note, { size: 19, fill: COL.ink2 });
  s += `<g transform="translate(0 260)">` + mapSVG(data, key, { w: 38, x0: 66, y0: 230, hmax: 130 }) + '</g>';
  // top 10 list in two columns
  const top = topN(data.countries, key, 10), ty = 900;
  s += MONO(72, ty, M.top.toUpperCase() + ' · ' + mm.label.toUpperCase(), { size: 16, fill: COL.pen, ls: 2 });
  top.forEach((c, i) => {
    const col = i < 5 ? 0 : 1, row = i % 5, x = 72 + col * 540, y = ty + 40 + row * 34;
    s += MONO(x, y, String(i + 1).padStart(2, '0'), { size: 17, fill: COL.ink3, ls: 1 });
    s += T(x + 44, y, c.name, { size: 20, w: 600 });
    s += T(x + 470, y, m.fmt(m.get(c)), { size: 20, anchor: 'end', fill: COL.ink2 });
  });
  const cav = M.cardFloor.split(/(?<=\.) /);
  s += T(72, ty + 222, cav[0], { size: 19, fill: COL.ink2 });
  s += T(72, ty + 250, cav.slice(1).join(' '), { size: 19, fill: COL.ink2 });
  s += T(72, ty + 280, M.srcLine, { size: 17, fill: COL.ink3 });
  return s;
}

// ---------- DOM
const CSS = `
.mp{font-size:16px;color:${COL.ink}}
.mp h2{font-family:"${FONTS.serif}",Georgia,serif;font-weight:400;font-size:clamp(28px,4vw,44px);line-height:1.15;margin:8px 0 16px}
.mp .mp-kick{font-family:"${FONTS.mono}",ui-monospace,monospace;font-size:14px;letter-spacing:.12em;color:${COL.pen};margin:0}
.mp p{line-height:1.55;max-width:72ch}
.mp .mp-warn{border-left:3px solid ${COL.pen};padding:8px 16px;background:${COL.sheet};font-weight:600}
.mp .mp-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:16px 0}
.mp button{font:inherit;font-size:16px;min-height:44px;padding:8px 16px;border:1.5px solid ${COL.ink};background:${COL.paper};color:${COL.ink};cursor:pointer}
.mp button[aria-pressed="true"]{background:${COL.ink};color:${COL.paper}}
.mp button.mp-primary{background:${COL.ink};color:${COL.paper}}
.mp button:focus-visible,.mp select:focus-visible,.mp a:focus-visible{outline:3px solid ${COL.pen};outline-offset:2px}
.mp select{font:inherit;font-size:16px;min-height:44px;padding:8px;border:1.5px solid ${COL.ink};background:${COL.sheet};color:${COL.ink}}
.mp .mp-wrap{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);gap:24px;align-items:start}
@media (max-width:900px){.mp .mp-wrap{grid-template-columns:minmax(0,1fr)}}
.mp .mp-scroll{overflow-x:auto;position:relative;-webkit-overflow-scrolling:touch}
.mp .mp-scroll svg{display:block;width:100%;min-width:720px;height:auto}
.mp .mp-t{cursor:pointer}
.mp .mp-t.mp-on polygon{stroke:${COL.accText || '#B8125E'};stroke-width:2.4}
.mp .mp-tip{position:absolute;pointer-events:none;background:${COL.sheet};border:1.5px solid ${COL.ink};padding:8px 12px;font-size:16px;line-height:1.4;max-width:280px;box-shadow:4px 4px 0 ${COL.line};transform:translate(-50%,calc(-100% - 12px))}
.mp .mp-tip[hidden]{display:none}
.mp .mp-tip b{display:block;font-size:17px}
.mp ol{margin:0;padding:0 0 0 32px;line-height:1.7}
.mp ol li span{color:${COL.ink2}}
.mp h3{font-size:18px;margin:0 0 8px}
.mp .mp-detail{background:${COL.sheet};border:1.5px solid ${COL.line};padding:16px;margin-top:16px}
.mp .mp-detail dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0}
.mp .mp-detail dt{color:${COL.ink3}}
.mp .mp-detail dd{margin:0}
.mp .mp-small{font-size:16px;color:${COL.ink2}}
.mp .mp-legend{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;color:${COL.ink2}}
.mp .mp-legend svg{width:150px;height:24px}
.mp details{margin-top:16px}
.mp summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600}
.mp details a{color:${COL.pen}}
.mp details li{margin:4px 0}
`;
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== '') e.append(k.nodeType ? k : String(k));
  return e;
}
const safeUrl = u => /^https:\/\/[^\s"<>]+$/.test(u) ? u : null;

let dataP = null;
export function loadData() {
  if (!dataP) dataP = fetch(new URL('./data/countries.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  return dataP;
}

export function detailRows(c) {
  const F = M.fields, n = F.none;
  return [
    [F.ee, c.ee != null ? M.people(fmtBig(c.ee)) : n],
    [F.pct, c.ee_pct_labour != null ? pct(c.ee_pct_labour, 2) : n],
    [F.lf, c.labour_force != null ? fmtBig(c.labour_force) + (c.lf_year ? ' (' + c.lf_year + ')' : '') : n],
    [F.adoption, c.adoption_pct != null ? pct(c.adoption_pct) + ' of working-age people, Q2 2026' : n],
    [F.aui, c.aui != null ? (+c.aui).toFixed(1) + (c.aui_month ? ' (' + c.aui_month + ')' : '') : n],
    [F.claudeWork, c.claude_work_pct != null ? pct(c.claude_work_pct) : n]
  ];
}

export async function mount(el, result, profile, opts = {}) {
  adoptCSS('__eehMapCss', CSS);
  let data;
  try { data = opts.data || await loadData(); }
  catch { el.replaceChildren(h('p', {}, M.loadFail)); return { update() {}, setMetric() {} }; }
  const byIso = Object.fromEntries(data.countries.map(c => [c.iso3, c]));
  let key = 'pct', selected = null;
  let svg, tip, scroll, topBox, detail, select, buttons = {};

  function build() {
    el.replaceChildren();
    el.classList.add('mp');
    el.append(h('p', { class: 'mp-kick' }, M.kicker), h('h2', {}, M.title), h('p', {}, M.lede), h('p', { class: 'mp-warn' }, M.floor));
    const bar = h('div', { class: 'mp-bar', role: 'group', 'aria-label': 'Map metric' });
    for (const k of Object.keys(METRICS)) {
      buttons[k] = h('button', { type: 'button', 'aria-pressed': String(k === key), onclick: () => setMetric(k) }, M.metrics[k].label);
      bar.append(buttons[k]);
    }
    select = h('select', { id: 'mp-pick', onchange: e => choose(e.target.value || null) },
      h('option', { value: '' }, M.pickNone),
      [...data.countries].sort((a, b) => a.name.localeCompare(b.name)).map(c => h('option', { value: c.iso3 }, c.name)));
    bar.append(h('label', { for: 'mp-pick' }, M.pick), select);
    el.append(bar);

    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1240 490');
    svg.setAttribute('role', 'img');
    tip = h('div', { class: 'mp-tip', hidden: true, 'aria-hidden': 'true' });
    scroll = h('div', { class: 'mp-scroll' }, svg, tip);
    topBox = h('div', {});
    detail = h('div', { class: 'mp-detail', 'aria-live': 'polite' }, h('p', { class: 'mp-small' }, M.tapHint));
    el.append(h('div', { class: 'mp-wrap' }, h('div', {}, scroll, legend(), detail), topBox));
    el.append(h('div', { class: 'mp-bar' },
      h('button', { type: 'button', class: 'mp-primary', onclick: share }, M.export),
      h('span', { class: 'mp-small' }, M.exportHint)));
    el.append(sources(), h('p', { class: 'mp-small' }, BRAND.credit));

    svg.addEventListener('pointermove', e => hover(e));
    svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    svg.addEventListener('click', e => { const g = e.target.closest('[data-iso]'); if (g) { choose(g.getAttribute('data-iso')); hover(e); } });
    draw();
  }
  function legend() {
    const sw = RAMP.map((c, i) => `<rect x="${i * 24}" y="4" width="22" height="16" fill="${c}" stroke="${COL.ink}" stroke-width=".8"/>`).join('') +
      `<rect x="128" y="4" width="16" height="16" fill="${COL.paper}" stroke="${COL.ink3}" stroke-dasharray="3 3"/>`;
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 150 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = sw;
    return h('div', { class: 'mp-legend' }, s, h('span', { id: 'mp-note' }, M.metrics[key].note), h('span', {}, M.ghost));
  }
  function draw() {
    const mm = M.metrics[key];
    svg.innerHTML = mapSVG(data, key, { w: 40, x0: 50, y0: 190, hmax: 120 });
    svg.setAttribute('aria-label', M.title + '. ' + mm.note + ' ' + M.floor + ' Top 10 list follows.');
    const note = el.querySelector('#mp-note'); if (note) note.textContent = mm.note;
    for (const [k, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(k === key));
    const m = METRICS[key];
    topBox.replaceChildren(h('h3', {}, M.top + ', ' + mm.label.toLowerCase()),
      h('ol', {}, topN(data.countries, key, 10).map(c => h('li', {}, c.name + ' ', h('span', {}, m.fmt(m.get(c)))))),
      h('p', { class: 'mp-small' }, M.srcLine));
    if (selected) mark(selected);
  }
  function mark(iso) {
    svg.querySelectorAll('.mp-on').forEach(n => n.classList.remove('mp-on'));
    const g = iso && svg.querySelector(`[data-iso="${iso}"]`);
    if (g) g.classList.add('mp-on');
  }
  function choose(iso) {
    selected = iso && byIso[iso] ? iso : null;
    select.value = selected || '';
    mark(selected);
    if (!selected) { detail.replaceChildren(h('p', { class: 'mp-small' }, M.tapHint)); return; }
    const c = byIso[selected];
    detail.replaceChildren(h('h3', {}, c.name), h('dl', {}, detailRows(c).map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])), h('p', { class: 'mp-small' }, M.srcLine));
  }
  function hover(e) {
    const g = e.target.closest && e.target.closest('[data-iso]');
    if (!g) { tip.hidden = true; return; }
    const c = byIso[g.getAttribute('data-iso')], m = METRICS[key], v = m.get(c);
    const r = scroll.getBoundingClientRect();
    tip.replaceChildren(h('b', {}, c.name), M.metrics[key].label + ': ' + (v == null ? M.fields.none : m.fmt(v)),
      h('br'), M.fields.ee + ': ' + (c.ee != null ? fmtBig(c.ee) : M.fields.none),
      h('br'), M.fields.adoption + ': ' + (c.adoption_pct != null ? pct(c.adoption_pct) : M.fields.none),
      h('br'), M.fields.aui + ': ' + (c.aui != null ? (+c.aui).toFixed(1) : M.fields.none));
    tip.style.setProperty('left', (e.clientX - r.left + scroll.scrollLeft) + 'px');
    tip.style.setProperty('top', (e.clientY - r.top) + 'px');
    tip.hidden = false;
  }
  function sources() {
    const meta = data.meta;
    return h('details', {}, h('summary', {}, M.sourcesTitle),
      h('p', {}, meta.formula + '. ' + meta.hours_saved_share_note),
      h('ul', {}, meta.caveats.map(c => h('li', {}, c))),
      h('p', {}, meta.aui_note + ' ' + meta.grid.note),
      h('ul', {}, meta.sources.map(s => h('li', {}, safeUrl(s.url) ? h('a', { href: s.url, rel: 'noopener noreferrer', target: '_blank' }, s.label) : s.label))));
  }
  function setMetric(k) { if (METRICS[k]) { key = k; draw(); } }
  async function share() {
    const inner = cardSVG(data, key);
    try {
      const { exportCard } = await import('./share.js');
      await exportCard(inner, { width: 1200, height: 1500, filename: 'eeh-country-map.png', title: M.title });
    } catch {
      const blob = new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 1200 1500">${inner}${T(72, 1440, BRAND.credit, { size: 24 })}</svg>`], { type: 'image/svg+xml' });
      const a = h('a', { href: URL.createObjectURL(blob), download: 'eeh-country-map.svg' });
      document.body.append(a); a.click(); a.remove();
    }
  }

  build();
  return { update(r, p) { result = r; profile = p; }, setMetric };
}

export default { mount, mapSVG, cardSVG, topN, METRICS, fmtBig };
