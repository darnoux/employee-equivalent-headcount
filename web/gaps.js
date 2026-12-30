// Empty desks, the gap finder view. Employee Equivalent Headcount by David Arnoux · heyarnoux.com
// mount(el, result, profile, opts?) renders ghost cubes on the department floors, the ranked gap cards
// and the "My top 3 empty desks" share card. Marks and edited volumes stay in localStorage on this device.
// Everything is built with textContent or escaped strings. No network calls beyond three local JSON files.
// GenAI Circle recommendations (recs.js) sit under each empty or thin desk. The ranked list fills #raise when the page has it.

import { findGaps } from '../core/gaps.js';
import { DEPARTMENT_LABELS, fmt } from '../core/ee.js';
import { COPY, BRAND } from './copy.js';
import { recsForRole, recBlockHtml, rankRecs, raiseHtml } from './recs.js';

const PAPER = '#FBF8F2', PANEL = '#F4EFE6', INK = '#141210', INK3 = '#5E584F', LINE = '#CFC6B6', PEN = '#1C2B6B';
const BEIGE = { t: '#FBF8F2', l: '#E6DECF', r: '#C9BFAE' };
const NAVY = { t: '#DCE1F0', l: '#8E9AC4', r: '#4F5D95' };
const DEPTS = ['product_eng', 'marketing', 'sales', 'ops_finance', 'people'];
const LS = { arch: 'eeh.gaps.archetype', marks: 'eeh.gaps.marks', vols: 'eeh.gaps.volumes' };

const RING = 'M21.4 12.4 C24.6 11.6 34.1 8.7 40.5 7.5 C46.9 6.3 53.8 4.1 59.9 5.2 C66.0 6.4 71.6 10.9 76.9 14.4 C82.3 18.0 89.0 21.5 92.1 26.7 C95.1 31.9 94.5 39.2 95.2 45.4 C95.8 51.7 97.5 58.4 95.9 64.3 C94.3 70.1 89.8 75.8 85.4 80.5 C81.0 85.1 75.5 89.4 69.6 92.1 C63.7 94.8 56.4 96.9 50.0 96.6 C43.6 96.3 37.0 93.2 31.2 90.4 C25.5 87.6 19.9 84.1 15.5 79.8 C11.0 75.4 6.6 69.8 4.6 64.1 C2.7 58.4 3.1 51.4 4.0 45.4 C4.9 39.3 6.8 33.1 10.0 27.9 C13.1 22.7 17.9 18.1 22.9 14.3 C27.9 10.4 37.1 6.4 40.0 4.9';

const f = v => (+v).toFixed(1);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const P = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');

function loadJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; }
}
function saveJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } }

/** Iso cube, (x,y) = centre of the top face, s = edge. ghost = dashed outline, the empty desk. */
function cube(x, y, s, pal, ghost) {
  const k = 0.866 * s, h = s / 2;
  const st = ghost
    ? `fill="${PAPER}" fill-opacity=".6" stroke="${INK3}" stroke-width="1.8" stroke-dasharray="6 5" stroke-linejoin="round"`
    : `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`;
  const fl = c => (ghost ? '' : `fill="${c}" `);
  return `<polygon points="${P([[x - k, y], [x, y + h], [x, y + h + s], [x - k, y + s]])}" ${fl(pal.l)}${st}/>` +
    `<polygon points="${P([[x, y + h], [x + k, y], [x + k, y + s], [x, y + h + s]])}" ${fl(pal.r)}${st}/>` +
    `<polygon points="${P([[x, y - h], [x + k, y], [x, y + h], [x - k, y]])}" ${fl(pal.t)}${st}/>`;
}
const ring = (x, y, w, h, sw = 3.2) => `<svg x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible"><path d="${RING}" fill="none" stroke="${PEN}" stroke-width="${sw}" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
const text = (x, y, s, o = {}) => `<text x="${f(x)}" y="${f(y)}" font-family="${o.font || 'Space Grotesk'}" font-size="${o.size || 18}" font-weight="${o.w || 500}" fill="${o.fill || INK}" text-anchor="${o.anchor || 'start'}"${o.rot != null ? ` transform="rotate(${o.rot} ${f(x)} ${f(y)})"` : ''}>${esc(s)}</text>`;
const hand = (x, y, s, o = {}) => text(x, y, s, { font: 'Architects Daughter', w: 400, fill: PEN, rot: -4, ...o });
const arrow = (x1, y1, cx, cy, x2, y2) => {
  const a = Math.atan2(y2 - cy, x2 - cx), arm = (l, d) => [x2 - l * Math.cos(a - d), y2 - l * Math.sin(a - d)];
  const [ax, ay] = arm(14, 0.5), [bx, by] = arm(12, -0.56);
  const st = `fill="none" stroke="${PEN}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;
  return `<path d="M${f(x1)} ${f(y1)} Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}" ${st}/><path d="M${f(ax)} ${f(ay)} L${f(x2)} ${f(y2)} L${f(bx)} ${f(by)}" ${st}/>`;
};

/** The department floors: one iso plate per department, a cube per role. Solid = covered, dashed = empty desk. */
export function floorSVG(gaps, opts = {}) {
  const W = opts.width || 1200, s = opts.cube || 22, K = 0.866;
  const plateW = W / 5, top = opts.top || 70;
  const topIds = new Set(gaps.top.map(g => g.id));
  let out = '', ringOut = '', first = null;
  DEPTS.forEach((d, di) => {
    const cx = plateW * di + plateW / 2, cy = top + 40;
    const g = 1.9 * s;
    const iso = (i, j) => [cx + (i - j) * K * g, cy + (i + j) * 0.5 * g];
    const c = [iso(-0.5, -0.5), iso(2.5, -0.5), iso(2.5, 2.5), iso(-0.5, 2.5)];
    out += `<polygon points="${P(c)}" fill="${PANEL}" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>`;
    const roles = gaps.roles.filter(r => r.department === d);
    const cells = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) cells.push([i, j]);
    roles.slice(0, 9).forEach((r, n) => {
      const [x, y] = iso(cells[n][0], cells[n][1]);
      const empty = r.status !== 'covered' && !r.mark;
      const pal = r.status === 'covered' ? NAVY : BEIGE;
      out += `<g><title>${esc(r.title + '. ' + r.reason)}</title>${cube(x, y - s * 0.9, s, pal, empty)}</g>`;
      if (topIds.has(r.id)) {
        ringOut += ring(x - s * 1.5, y - s * 2.2, s * 3, s * 3);
        if (r.id === gaps.top[0].id) first = [x, y - s * 1.6];
      }
    });
    out += text(cx, top + 40 + 3.2 * g + 24, DEPARTMENT_LABELS[d], { size: opts.label || 17, anchor: 'middle', fill: INK3, font: 'Geist Mono' });
  });
  if (first) {
    const note = (COPY.gaps && COPY.gaps.hand_note) || 'build this next';
    const nx = Math.min(Math.max(first[0] - 40, 20), W - 220), ny = top - 26;
    out += hand(nx, ny, note, { size: 24 }) + arrow(nx + 80, ny + 8, first[0] + 30, ny + 10, first[0] + 6, first[1] - 10);
  }
  return out + ringOut;
}

/** Share card body for exportCard. 1200 x 1500, bottom 260 px left free for the house footer. */
export function cardSVG(gaps, result) {
  const C = COPY.gaps || {};
  let s = `<rect width="1200" height="1500" fill="${PAPER}"/>`;
  s += text(80, 120, 'FIGURE 1', { font: 'Geist Mono', size: 22, fill: INK3 });
  s += text(1120, 120, BRAND.mark, { font: 'Geist Mono', size: 22, fill: INK3, anchor: 'end' });
  s += text(80, 200, C.top3_title || 'My top 3 empty desks', { font: 'Young Serif', w: 400, size: 64 });
  const eeh = result && result.display ? 'EEH ' + result.display.eeh + ', range ' + result.display.band : '';
  s += text(80, 250, [eeh, gaps.archetype_label].filter(Boolean).join(' · '), { size: 26, fill: INK3 });
  s += `<g transform="translate(0,260)">${floorSVG(gaps, { width: 1200, cube: 24, top: 90, label: 15 })}</g>`;
  if (!gaps.top.length) s += text(80, 820, C.top3_none || 'No empty desks found for this company type.', { size: 30 });
  gaps.top.forEach((g, i) => {
    const y = 760 + i * 150;
    s += text(80, y, String(i + 1), { font: 'Young Serif', w: 400, size: 56, fill: PEN });
    s += text(140, y - 8, g.title, { size: 36, w: 600 });
    s += text(140, y + 30, g.suggestion.name + ' · ' + g.suggestion.does, { size: 21, fill: INK3 });
    if (g.uplift) s += text(1120, y - 8, '+' + g.uplift.display.mid, { font: 'Geist Mono', size: 34, anchor: 'end', fill: PEN });
  });
  if (gaps.uplift_total) s += hand(760, 1215, 'about +' + gaps.uplift_total.display.mid + ' ' + ((C.missing_employees) || 'missing employees'), { size: 30 });
  s += text(80, 1225, 'Gaps are guesses from local data. Output view.', { size: 18, fill: INK3 });
  s += text(80, 1255, BRAND.credit, { font: 'Geist Mono', size: 18, fill: INK3 });
  return s;
}

const CSS = `
.gd{color:var(--ink,${INK});font-size:18px;line-height:1.55}
.gd h2{font:400 clamp(28px,4vw,40px)/1.15 var(--serif,"Young Serif",serif);margin:0 0 8px}
.gd .gd-lead{color:var(--ink2,#4A453D);margin:0 0 24px;max-width:64ch}
.gd .gd-bar{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin:0 0 24px;padding:16px;background:var(--panel,${PANEL});border:1.5px solid var(--line,${LINE})}
.gd .gd-bar label{display:inline;margin:0}
.gd select{width:auto;min-width:200px}
.gd input[type=number]{width:120px}
.gd .gd-btn{display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border:2px solid var(--ink,${INK});background:var(--sheet,#FFFDF9);color:var(--ink,${INK});font:600 16px var(--sans,"Space Grotesk",sans-serif);cursor:pointer;border-radius:2px;box-shadow:3px 3px 0 var(--line,${LINE});transition:transform .12s ease}
.gd .gd-btn:hover{transform:translate(-1px,-1px)}
.gd .gd-btn:active{transform:translate(2px,2px)}
.gd .gd-btn.gd-primary{background:var(--ink,${INK});color:var(--paper,${PAPER})}
.gd .gd-btn[disabled]{opacity:.55;cursor:not-allowed}
.gd svg.gd-floor{width:100%;height:auto;display:block;margin:0 0 32px;border-bottom:1.5px solid var(--line,${LINE});padding-bottom:16px}
.gd .gd-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px;list-style:none;padding:0;margin:0 0 32px}
.gd .gd-card{border:1.5px dashed var(--ink3,${INK3});border-radius:2px;padding:24px;background:var(--paper,${PAPER});display:flex;flex-direction:column;gap:8px}
.gd .gd-card p{margin:0}
.gd .gd-card.gd-top{border:2px solid var(--pen,${PEN});background:var(--sheet,#FFFDF9);box-shadow:4px 4px 0 var(--line,${LINE})}
.gd .gd-rank{display:flex;align-items:baseline;gap:8px;font:500 16px var(--mono,"Geist Mono",monospace);letter-spacing:.08em;color:var(--ink3,${INK3});text-transform:uppercase}
.gd .gd-rank b{font:400 32px/1 var(--serif,"Young Serif",serif);color:var(--pen,${PEN});letter-spacing:0}
.gd h3{margin:0;font:600 22px/1.25 var(--sans,"Space Grotesk",sans-serif)}
.gd .gd-meta{color:var(--ink3,${INK3});font-size:16px}
.gd .gd-up{font:500 16px/1.5 var(--mono,"Geist Mono",monospace);color:var(--pen,${PEN})}
.gd .gd-sug{border-top:1.5px solid var(--line,${LINE});padding-top:16px;margin-top:8px;display:flex;flex-direction:column;gap:8px}
.gd .gd-sug code{font:500 16px var(--mono,"Geist Mono",monospace);color:var(--acc-text,#B8125E)}
.gd .gd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:auto;padding-top:8px}
.gd .gd-row label{display:inline;margin:0;font:500 16px var(--sans,"Space Grotesk",sans-serif)}
.gd .gd-note{color:var(--ink3,${INK3});font-size:16px;margin:0 0 8px;max-width:72ch}
.gd .gd-marked{margin:0 0 24px;padding-left:24px}
.gd .gd-marked li{margin:0 0 8px}
.gd .gd-hidden{margin:0 0 32px;padding:24px;background:var(--panel,${PANEL});border:1.5px dashed var(--line,${LINE});color:var(--ink3,${INK3})}
.gd .gd-hidden h3{font:500 16px var(--mono,"Geist Mono",monospace);letter-spacing:.12em;text-transform:uppercase;color:var(--ink3,${INK3});margin:0 0 8px}
.gd .gd-hidden p{margin:0 0 16px;font-size:16px;max-width:72ch}
.gd .gd-hidden ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.gd .gd-hidden li{font-size:16px;padding-left:24px;position:relative}
.gd .gd-hidden li::before{content:"";position:absolute;left:0;top:7px;width:12px;height:12px;border:1.5px dashed var(--ink3,${INK3})}
.gd .gd-hidden li b{color:var(--ink2,#4A453D);font-weight:600}
@media (max-width:820px){.gd .gd-cards{grid-template-columns:1fr}.gd .gd-card{padding:16px}.gd select{min-width:0;width:100%}}
`;
function adoptCSS() {
  if (typeof document === 'undefined' || document.__eehGapsCss) return;
  document.__eehGapsCss = true;
  try { const sh = new CSSStyleSheet(); sh.replaceSync(CSS); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh]; }
  catch { /* very old browser: the section falls back to book.css */ }
}

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v != null) n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
}

async function fetchJSON(rel) {
  const r = await fetch(new URL(rel, import.meta.url));
  if (!r.ok) throw new Error('could not load ' + rel);
  return r.json();
}

/**
 * mount(el, result, profile, opts?) -> { update(result, profile), gaps() }
 * opts.ref and opts.params skip the fetch (tests, embedding).
 */
export async function mount(el, result, profile, opts = {}) {
  const ref = opts.ref || await fetchJSON('../core/reference-org.json');
  const params = opts.params || await fetchJSON('../core/params.json');
  let recs = opts.recs || null;
  if (!recs) { try { recs = await fetchJSON('./data/recs.json'); } catch { recs = null; } }
  const raiseEl = opts.raiseEl || (typeof document !== 'undefined' ? document.getElementById('raise') : null);
  COPY.gaps = { ...(ref.copy || {}), ...(COPY.gaps || {}) };
  const C = COPY.gaps;
  adoptCSS();

  let state = {
    archetype: localStorage.getItem(LS.arch) || (profile && profile.archetype) || 'solo_builder',
    marks: loadJSON(LS.marks, {}),
    volumes: loadJSON(LS.vols, {})
  };
  let current = null;

  function render() {
    current = findGaps(profile, result, ref, { params, archetype: state.archetype, marks: state.marks, volumes: state.volumes });
    const g = current;
    el.replaceChildren();
    el.classList.add('fig', 'gd');

    const select = h('select', { id: 'gd-arch', onchange: e => { state.archetype = e.target.value; localStorage.setItem(LS.arch, state.archetype); render(); } },
      Object.entries(ref.archetypes).map(([id, a]) => { const o = h('option', { value: id }, a.label); if (id === g.archetype) o.selected = true; return o; }));
    el.append(
      h('div', { class: 'fig-h' }, h('span', { class: 'n' }, C.figure || 'FIGURE 4'), h('span', { class: 't' }, C.section_title), h('span', { class: 'mark' }, BRAND.mark)),
      h('h2', {}, C.section_title),
      h('p', { class: 'gd-lead' }, C.section_lead),
      h('div', { class: 'gd-bar' },
        h('label', { for: 'gd-arch' }, C.archetype_label + ' '), select,
        h('span', { class: 'gd-note' }, C.mix_label),
        h('button', { class: 'gd-btn gd-primary', type: 'button', onclick: share, disabled: g.top.length ? null : 'disabled' }, C.top3_title))
    );

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1200 330');
    svg.setAttribute('class', 'gd-floor');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', g.gaps.length + ' empty desks. Dashed cubes are empty desks, solid cubes are covered roles.');
    svg.innerHTML = floorSVG(g);
    el.append(svg);

    if (!g.gaps.length) el.append(h('p', {}, C.top3_none));
    const list = h('ol', { class: 'gd-cards' });
    for (const r of g.gaps) list.append(card(r, r.rank <= g.top.length));
    el.append(list);

    const hidden = g.not_visible || [];
    if (hidden.length) {
      el.append(h('div', { class: 'gd-hidden' },
        h('h3', {}, C.not_visible_title || 'Not visible to the scanner'),
        h('p', {}, C.not_visible_lead || ''),
        h('ul', {}, hidden.map(r => h('li', {}, h('b', {}, r.title), ' · ' + DEPARTMENT_LABELS[r.department] + '. ' + r.reason, recDiv(r))))));
    }

    const marked = g.roles.filter(r => r.mark);
    if (marked.length) {
      el.append(h('ul', { class: 'gd-marked' }, marked.map(r => h('li', {},
        r.title + ', ' + (r.mark === 'human' ? C.mark_human : C.mark_not_needed).toLowerCase() + ' ',
        h('button', { class: 'gd-btn', type: 'button', onclick: () => setMark(r.id, null) }, C.mark_reset)))));
    }
    el.append(h('p', { class: 'gd-note' }, C.uplift_note + ' ' + g.mix_note));
    el.append(h('p', { class: 'gd-note' }, BRAND.credit));

    if (raiseEl && recs) {
      raiseEl.classList.add('fig', 'rc');
      raiseEl.innerHTML = raiseHtml(rankRecs(profile, g, recs, ref), recs);
    }
  }

  /** Up to 3 GenAI Circle recommendations for one desk, or nothing when none fit (recruiting desks today). */
  function recDiv(r) {
    if (!recs) return null;
    const html = recBlockHtml(recsForRole(r, recs));
    if (!html) return null;
    const d = h('div');
    d.innerHTML = html;
    return d.firstElementChild;
  }

  function card(r, isTop) {
    const inputs = r.inputs.map(i => fmt(i.count) + ' ' + i.key.replace(/_/g, ' ')).join(', ');
    const vol = h('input', { type: 'number', min: '0', step: '1', value: String(r.assumed_volume.per_month), id: 'gd-v-' + r.id,
      onchange: e => { const v = Number(e.target.value); if (v > 0) state.volumes[r.id] = v; else delete state.volumes[r.id]; saveJSON(LS.vols, state.volumes); render(); } });
    const up = r.uplift ? C.uplift.replace('{assumed}', fmt(r.uplift.per_month)).replace('{unit}', r.uplift.unit).replace('{mid}', r.uplift.display.mid).replace('{band}', r.uplift.display.band) : '';
    return h('li', { class: 'gd-card' + (isTop ? ' gd-top' : '') },
      h('div', { class: 'gd-rank' }, h('b', {}, String(r.rank)), DEPARTMENT_LABELS[r.department] + ' · ' + r.relevance),
      h('h3', {}, r.title),
      h('p', {}, r.reason),
      h('p', { class: 'gd-meta' }, 'Checked ' + inputs + '. Skills in this department ' + fmt(r.department_skills) + '.'),
      up ? h('p', { class: 'gd-up' }, up) : null,
      h('div', { class: 'gd-row' }, h('label', { for: 'gd-v-' + r.id }, C.volume_label + ' (' + r.assumed_volume.unit + ')'), vol),
      h('div', { class: 'gd-sug' },
        h('p', {}, h('strong', {}, C.build_next + ' '), h('code', {}, r.suggestion.name), ' (' + r.suggestion.kind + ')'),
        h('p', {}, r.suggestion.does),
        h('p', { class: 'gd-meta' }, 'Needs ' + r.suggestion.inputs.join(', ') + '. Raises ' + r.suggestion.raises.replace(/_/g, ' ') + '.')),
      recDiv(r),
      h('div', { class: 'gd-row' },
        h('button', { class: 'gd-btn', type: 'button', onclick: () => setMark(r.id, 'human') }, C.mark_human),
        h('button', { class: 'gd-btn', type: 'button', onclick: () => setMark(r.id, 'not_needed') }, C.mark_not_needed)));
  }

  function setMark(id, v) {
    if (v) state.marks[id] = v; else delete state.marks[id];
    saveJSON(LS.marks, state.marks);
    render();
  }

  async function share() {
    const inner = cardSVG(current, result);
    try {
      const { exportCard } = await import('./share.js');
      await exportCard(inner, { width: 1200, height: 1500, filename: 'eeh-empty-desks.png', title: C.top3_title });
    } catch {
      // Fallback: plain SVG download, still carries the credit line.
      const blob = new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 1200 1500">${inner}</svg>`], { type: 'image/svg+xml' });
      const a = h('a', { href: URL.createObjectURL(blob), download: 'eeh-empty-desks.svg' });
      document.body.append(a); a.click(); a.remove();
    }
  }

  render();
  return {
    update(r, p) { result = r; profile = p; render(); },
    gaps: () => current
  };
}

export default { mount, floorSVG, cardSVG };
