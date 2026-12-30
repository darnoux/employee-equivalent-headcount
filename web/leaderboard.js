// EEH leaderboard view, by David Arnoux · heyarnoux.com
// mount(el, result, profile)
//   el       the #leaderboard section
//   result   the user's compute() result (measured only is used for the percentile; recomputed when needed)
//   profile  the user's sealed eeh.profile/1, used for the Submit flow (optional)
//
// Rules: no external requests (reads ./data/leaderboard.json from its own origin), no avatars, no innerHTML
// with data, every name rendered with textContent. Entries are drawn as small isometric robot cubes.
// Ranking uses measured inputs only. Percentile is computed here and hidden until a bracket has 30 entries.

import { BRAND } from './copy.js';
import { BRACKETS, PERCENTILE_MIN_ENTRIES, bracketOf, cleanLabel } from '../core/plausibility.js';

// Leaderboard strings. Swept with the rest of the copy (no em dashes, no comma before "and", no banned words).
export const LB_COPY = {
  title: 'Leaderboard',
  intro: 'Builders who chose to publish their counts. Every number is recomputed from the counts by a GitHub Action with the public method. Only measured inputs count toward rank. Output with no scanned agent time stays unranked.',
  loading: 'Loading the leaderboard.',
  tabTotal: 'Total EEH',
  tabLeverage: 'Leverage by team size',
  tabDept: 'By department',
  bracketLabel: 'Team size',
  deptLabel: 'Department',
  colBuilder: 'Builder',
  colEeh: 'EEH',
  colLeverage: 'EEH per person',
  colHumans: 'Humans',
  colMethod: 'Method and window',
  colInputs: 'Inputs',
  measured: 'measured',
  selfDeclared: 'has self declared inputs',
  selfDeclaredHint: 'Self declared inputs are shown on the profile and left out of this score.',
  emptyTitle: 'No entries yet.',
  invite: 'Nobody is on the board yet. Measure yours above and be the first.',
  inviteSoon: 'Nobody is on the board yet. It opens with the public scanner.',
  emptyBody: 'The board starts with the first real submission. Run the scan, check your numbers, then submit below.',
  emptyTabTitle: 'Nobody in this view yet.',
  emptyTabBody: 'Pick another team size or department, or be the first here.',
  pctHidden: (n, min, label) => 'Your percentile shows once the ' + label + ' bracket has ' + min + ' entries. It has ' + n + ' now.',
  unranked: 'Your result has no EEH yet, so it stays unranked. The board ranks EEH only. Run a scan that includes agent logs.',
  pctShown: (pct, n, label) => 'You are ahead of ' + pct + '% of ' + n + ' builders in the ' + label + ' bracket.',
  saveCard: 'Save leaderboard card',
  cardTotal: 'EEH leaderboard',
  cardLeverage: 'EEH per person',
  cardDept: 'EEH by department',
  submitTitle: 'Add your result',
  submitIntro: 'Submit opens a GitHub issue form from your own account with the payload below filled in. Nothing is sent until you press Submit on GitHub. Comment /remove on the issue any time to take it down.',
  submitNeedsScan: 'Run a scan first. The leaderboard takes scanned profiles only.',
  nameLabel: 'Display name (optional, 40 characters max, no links)',
  companyLabel: 'Company (optional, shown only after a check by hand)',
  nameRefused: 'This display name will be left out',
  companyRefused: 'This company will be left out',
  payloadIntro: 'This is the exact payload. Counts only, no paths, prompts, repo names or people.',
  payloadLabel: 'Submission payload',
  payloadName: 'Display name',
  payloadCompany: 'Company',
  payloadHandle: 'your GitHub handle',
  payloadNone: 'none',
  consent: 'I agree to publish these counts with my GitHub handle on the public leaderboard.',
  openForm: 'Open the GitHub form',
  pasteIntro: 'Your profile is too long for a link. Copy it and paste it into the EEH profile box on GitHub.',
  copy: 'Copy profile'
};
const BRANDS_FALLBACK = { credit: (BRAND && BRAND.credit) || 'Employee Equivalent Headcount' };

const REPO = 'darnoux/employee-equivalent-headcount';
export const ISSUE_BASE = 'https://github.com/' + REPO + '/issues/new';
export const MAX_URL = 7500;
const SVGNS = 'http://www.w3.org/2000/svg';
const DEPTS = ['product_eng', 'marketing', 'sales', 'ops_finance', 'people'];
const DEPT_LABELS = { product_eng: 'Product and Engineering', marketing: 'Marketing', sales: 'Sales', ops_finance: 'Ops and Finance', people: 'People' };

// ---------- pure helpers (tested in Node) ----------

/** 2 significant figures as text. Same output as core fmt(). */
export function fmt(x) {
  if (!isFinite(x) || x === 0) return '0';
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1);
  const v = Math.round(x / p) * p;
  const abs = Math.abs(v);
  const decimals = abs >= 10 ? 0 : Math.max(0, 1 - Math.floor(Math.log10(abs)));
  return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
}

/** Rows for a tab. tab: 'total' | 'leverage' | 'dept'. key: bracket key or department key. */
export function rank(entries, tab, key) {
  // Method 1.2.0: EEH only. Output-only rows (ranked === false) are left out of every ranking.
  let rows = entries.filter(r => r.ranked !== false);
  let value = r => r.eeh.mid;
  if (tab === 'leverage') { rows = rows.filter(r => r.bracket === key); value = r => r.leverage; }
  if (tab === 'dept') { value = r => (r.departments && r.departments[key]) || 0; rows = rows.filter(r => value(r) > 0); }
  return rows
    .map(r => ({ row: r, value: value(r) }))
    .sort((a, b) => b.value - a.value || String(a.row.id).localeCompare(String(b.row.id)));
}

/**
 * Share of entries in the same bracket with a strictly lower leverage.
 * Returns null while the bracket has fewer than PERCENTILE_MIN_ENTRIES entries.
 */
export function percentile(entries, humans, leverage) {
  const b = bracketOf(humans);
  const peers = entries.filter(r => r.bracket === b && r.ranked !== false);
  if (peers.length < PERCENTILE_MIN_ENTRIES) return { bracket: b, n: peers.length, pct: null };
  const below = peers.filter(r => r.leverage < leverage).length;
  return { bracket: b, n: peers.length, pct: Math.round((below / peers.length) * 100) };
}

/** The exact JSON shown to the user and placed in the issue form. */
export function payloadText(profile) {
  return JSON.stringify(profile, null, 2);
}

/** Prefilled GitHub issue form URL, or a short URL plus fallback=true when the profile does not fit. */
export function issueUrl(profile, displayName, company) {
  const q = new URLSearchParams();
  q.set('template', 'submit.yml');
  q.set('title', 'EEH leaderboard entry');
  const name = cleanLabel(displayName).value;
  const comp = cleanLabel(company).value;
  if (name) q.set('display_name', name);
  if (comp) q.set('company', comp);
  const short = ISSUE_BASE + '?' + q.toString();
  q.set('profile', JSON.stringify(profile));
  const full = ISSUE_BASE + '?' + q.toString();
  if (full.length > MAX_URL) return { url: short, fallback: true };
  return { url: full, fallback: false };
}

// ---------- DOM helpers ----------

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
  for (const c of kids.flat()) if (c) el.append(c);
  return el;
}

/** Small isometric robot cube. size in px. tone 0..1 sets how full the cube is. */
export function robotCube(size = 28, tone = 1) {
  const w = 28, hh = 32;
  const top = '#efe6d2', left = '#d9ccb0', right = '#c7b791', ink = '#1d1d1b', pen = '#1f3a68';
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hh, width: size, height: Math.round(size * hh / w), 'aria-hidden': 'true', focusable: 'false', class: 'eeh-lb-cube' });
  svg.append(
    s('line', { x1: 14, y1: 1, x2: 14, y2: 6, stroke: ink, 'stroke-width': 1.2, 'stroke-linecap': 'round' }),
    s('circle', { cx: 14, cy: 1.8, r: 1.4, fill: pen }),
    s('polygon', { points: '14,6 26,12 14,18 2,12', fill: top, stroke: ink, 'stroke-width': 1, 'stroke-linejoin': 'round' }),
    s('polygon', { points: '2,12 14,18 14,31 2,25', fill: left, stroke: ink, 'stroke-width': 1, 'stroke-linejoin': 'round' }),
    s('polygon', { points: '14,18 26,12 26,25 14,31', fill: right, stroke: ink, 'stroke-width': 1, 'stroke-linejoin': 'round' }),
    s('circle', { cx: 6, cy: 18.5, r: 1.3, fill: ink }),
    s('circle', { cx: 10, cy: 20.5, r: 1.3, fill: ink }),
    s('path', { d: 'M5 23 Q8 25.2 11 25', fill: 'none', stroke: ink, 'stroke-width': 0.9, 'stroke-linecap': 'round' })
  );
  if (tone < 1) svg.setAttribute('opacity', String(0.45 + 0.55 * Math.max(0, tone)));
  return svg;
}

const CSS = `
.eeh-lb{font:16px/1.5 inherit;color:#1d1d1b}
.eeh-lb h3{margin:0 0 8px;font-size:20px}
.eeh-lb .eeh-lb-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.eeh-lb button,.eeh-lb select{min-height:44px;padding:8px 16px;border:1.5px solid #1d1d1b;border-radius:8px;background:#fbf7ee;color:#1d1d1b;font:inherit;cursor:pointer}
.eeh-lb button[aria-selected="true"]{background:#1d1d1b;color:#fbf7ee}
.eeh-lb button:disabled{opacity:.45;cursor:not-allowed}
.eeh-lb table{width:100%;border-collapse:collapse}
.eeh-lb th,.eeh-lb td{text-align:left;padding:8px;border-bottom:1px solid #d9ccb0;vertical-align:middle}
.eeh-lb th{font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:#4a4a45}
.eeh-lb td.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.eeh-lb .eeh-lb-meta{font-size:14px;color:#4a4a45}
.eeh-lb .eeh-lb-tag{display:inline-block;padding:0 8px;border:1px solid #1f3a68;border-radius:999px;color:#1f3a68;font-size:13px}
.eeh-lb .eeh-lb-tag.self{border-style:dashed}
.eeh-lb .eeh-lb-empty,.eeh-lb .eeh-lb-pct{padding:16px;border:1.5px dashed #1f3a68;border-radius:8px;color:#1f3a68;margin:16px 0}
.eeh-lb .eeh-lb-submit{margin-top:24px;padding:16px;border:1.5px solid #1d1d1b;border-radius:8px;background:#fbf7ee}
.eeh-lb label{display:block;margin:8px 0}
.eeh-lb input[type=text]{min-height:44px;width:100%;max-width:360px;padding:8px;border:1.5px solid #1d1d1b;border-radius:8px;font:inherit;background:#fff}
.eeh-lb input[type=checkbox]{width:20px;height:20px;vertical-align:middle;margin-right:8px}
.eeh-lb pre{max-height:240px;overflow:auto;padding:8px;background:#fff;border:1px solid #d9ccb0;border-radius:8px;font-size:13px}
.eeh-lb .eeh-lb-row{display:flex;align-items:center;gap:8px}
.eeh-lb .eeh-lb-err{color:#8a1c1c;font-size:14px}
.eeh-lb .eeh-lb-credit{margin-top:16px;font-size:14px;color:#4a4a45}
@media (max-width:640px){.eeh-lb .hide-sm{display:none}}
`;

function addStyles() {
  try {
    if (document.adoptedStyleSheets && typeof CSSStyleSheet === 'function' && !document.__eehLbCss) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      document.__eehLbCss = true;
    }
  } catch { /* styles are optional */ }
}

async function loadBoard() {
  try {
    const res = await fetch(new URL('./data/leaderboard.json', import.meta.url), { cache: 'no-store' });
    if (!res.ok) return null;
    const b = await res.json();
    return b && b.schema === 'eeh.leaderboard/1' && Array.isArray(b.entries) ? b : null;
  } catch { return null; }
}

async function measuredResult(result, profile) {
  if (result && result.measured_only === true) return result;
  if (!profile) return result || null;
  try {
    const [{ compute }, params, baselines] = await Promise.all([
      import('../core/ee.js'),
      fetch(new URL('../core/params.json', import.meta.url)).then(r => r.json()),
      fetch(new URL('../core/baselines.json', import.meta.url)).then(r => r.json())
    ]);
    return compute(profile, params, baselines, { measuredOnly: true });
  } catch { return result || null; }
}

// ---------- view ----------

function evidenceTag(row) {
  return row.evidence === 'measured'
    ? h('span', { class: 'eeh-lb-tag' }, LB_COPY.measured)
    : h('span', { class: 'eeh-lb-tag self', title: LB_COPY.selfDeclaredHint }, LB_COPY.selfDeclared);
}

function table(ranked, tab, key) {
  const valueHead = tab === 'leverage' ? LB_COPY.colLeverage : tab === 'dept' ? DEPT_LABELS[key] : LB_COPY.colEeh;
  const body = h('tbody', null, ranked.map((x, i) => {
    const r = x.row;
    const who = h('div', { class: 'eeh-lb-row' }, robotCube(28, 1), h('span', null, r.name));
    if (r.company) who.append(h('span', { class: 'eeh-lb-meta' }, ' · ' + r.company));
    const val = tab === 'leverage' ? fmt(x.value) + 'x' : fmt(x.value);
    return h('tr', null,
      h('td', { class: 'num' }, String(i + 1)),
      h('td', null, who),
      h('td', { class: 'num' }, h('strong', null, val), tab === 'total' ? h('div', { class: 'eeh-lb-meta' }, fmt(r.eeh.low) + ' to ' + fmt(r.eeh.high)) : null),
      h('td', { class: 'num hide-sm' }, String(r.humans)),
      h('td', { class: 'eeh-lb-meta hide-sm' }, 'method ' + r.method_version + ' · ' + r.window.days + ' days'),
      h('td', null, evidenceTag(r))
    );
  }));
  return h('table', null,
    h('thead', null, h('tr', null,
      h('th', { scope: 'col' }, '#'),
      h('th', { scope: 'col' }, LB_COPY.colBuilder),
      h('th', { scope: 'col' }, valueHead),
      h('th', { scope: 'col', class: 'hide-sm' }, LB_COPY.colHumans),
      h('th', { scope: 'col', class: 'hide-sm' }, LB_COPY.colMethod),
      h('th', { scope: 'col' }, LB_COPY.colInputs))),
    body);
}

function cardSvgInner(ranked, title) {
  // Plain SVG markup for the share card. Every user string is escaped.
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rows = ranked.slice(0, 10).map((x, i) => {
    const y = 150 + i * 56;
    return '<g transform="translate(80,' + (y - 30) + ')">' +
      '<polygon points="20,4 38,13 20,22 2,13" fill="#efe6d2" stroke="#1d1d1b" stroke-width="1.5"/>' +
      '<polygon points="2,13 20,22 20,42 2,33" fill="#d9ccb0" stroke="#1d1d1b" stroke-width="1.5"/>' +
      '<polygon points="20,22 38,13 38,33 20,42" fill="#c7b791" stroke="#1d1d1b" stroke-width="1.5"/></g>' +
      '<text x="60" y="' + y + '" font-size="24" fill="#1f3a68">' + (i + 1) + '</text>' +
      '<text x="130" y="' + y + '" font-size="26" fill="#1d1d1b">' + esc(x.row.name) + '</text>' +
      '<text x="1000" y="' + y + '" font-size="26" text-anchor="end" fill="#1d1d1b" font-weight="700">' + esc(fmt(x.value)) + '</text>';
  }).join('');
  const empty = ranked.length ? '' : '<text x="60" y="200" font-size="28" fill="#1f3a68">' + esc(LB_COPY.emptyTitle) + '</text>';
  return '<rect width="1080" height="1080" fill="#f6f1e6"/>' +
    '<text x="60" y="90" font-size="44" font-weight="700" fill="#1d1d1b">' + esc(title) + '</text>' +
    rows + empty +
    '<text x="60" y="1030" font-size="24" fill="#1d1d1b">' + esc(BRANDS_FALLBACK.credit) + '</text>';
}

async function shareCard(ranked, title) {
  const inner = cardSvgInner(ranked, title);
  const opts = { title, filename: 'eeh-leaderboard', width: 1080, height: 1080, credit: BRANDS_FALLBACK.credit };
  try {
    const mod = await import('./share.js');
    if (mod && typeof mod.exportCard === 'function') return mod.exportCard(inner, opts);
  } catch { /* fall through to a plain SVG download */ }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080" font-family="Georgia, serif">' + inner + '</svg>';
  const a = h('a', { href: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), download: 'eeh-leaderboard.svg' });
  document.body.append(a); a.click(); a.remove();
}

function submitPanel(profile) {
  if (!profile) return h('div', { class: 'eeh-lb-submit' }, h('p', null, LB_COPY.submitNeedsScan));
  const name = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', id: 'eeh-lb-name' });
  const comp = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', id: 'eeh-lb-company' });
  const err = h('p', { class: 'eeh-lb-err', role: 'status', 'aria-live': 'polite' });
  const pre = h('pre', { tabindex: 0, 'aria-label': LB_COPY.payloadLabel });
  const consent = h('input', { type: 'checkbox', id: 'eeh-lb-consent' });
  const go = h('button', { type: 'button', disabled: true }, LB_COPY.openForm);
  const fallback = h('div', { hidden: true });

  const refresh = () => {
    const n = cleanLabel(name.value), c = cleanLabel(comp.value);
    const msgs = [];
    if (n.reason) msgs.push(LB_COPY.nameRefused + ' (' + n.reason + ').');
    if (c.reason) msgs.push(LB_COPY.companyRefused + ' (' + c.reason + ').');
    err.textContent = msgs.join(' ');
    const lines = [payloadText(profile), '', LB_COPY.payloadName + ': ' + (n.value || LB_COPY.payloadHandle), LB_COPY.payloadCompany + ': ' + (c.value || LB_COPY.payloadNone)];
    pre.textContent = lines.join('\n');
    go.disabled = !consent.checked;
  };
  name.addEventListener('input', refresh);
  comp.addEventListener('input', refresh);
  consent.addEventListener('change', refresh);
  go.addEventListener('click', () => {
    if (!consent.checked) return;
    const { url, fallback: needPaste } = issueUrl(profile, name.value, comp.value);
    if (needPaste) {
      fallback.hidden = false;
      fallback.replaceChildren(
        h('p', null, LB_COPY.pasteIntro),
        h('textarea', { readonly: true, rows: 8, class: 'eeh-lb-paste', 'aria-label': LB_COPY.payloadLabel }, payloadText(profile)),
        h('button', { type: 'button', onclick: () => navigator.clipboard && navigator.clipboard.writeText(payloadText(profile)) }, LB_COPY.copy)
      );
    }
    window.open(url, '_blank', 'noopener');
  });
  refresh();

  return h('div', { class: 'eeh-lb-submit' },
    h('h3', null, LB_COPY.submitTitle),
    h('p', null, LB_COPY.submitIntro),
    h('label', { for: 'eeh-lb-name' }, LB_COPY.nameLabel), name,
    h('label', { for: 'eeh-lb-company' }, LB_COPY.companyLabel), comp,
    err,
    h('p', { class: 'eeh-lb-meta' }, LB_COPY.payloadIntro),
    pre,
    h('label', { for: 'eeh-lb-consent' }, consent, LB_COPY.consent),
    go,
    fallback
  );
}

export async function mount(el, result, profile) {
  if (!el) return;
  addStyles();
  el.classList.add('eeh-lb');
  el.replaceChildren(h('p', { class: 'eeh-lb-meta' }, LB_COPY.loading));

  const [board, mine] = await Promise.all([loadBoard(), measuredResult(result, profile)]);
  const entries = board ? board.entries : [];
  // an empty board is one invite line. The submit flow opens a GitHub form, so it shows only once the repository is public.
  if (!entries.length) {
    el.replaceChildren(h('h3', null, LB_COPY.title), h('p', { class: 'eeh-lb-invite' }, BRAND.cliPublic ? LB_COPY.invite : LB_COPY.inviteSoon),
      ...(BRAND.cliPublic ? [submitPanel(profile)] : []));
    return;
  }
  const state = { tab: 'total', bracket: mine ? bracketOf(mine.humans) : 'solo', dept: 'product_eng' };

  const tabs = h('div', { class: 'eeh-lb-tabs', role: 'tablist' });
  const sub = h('div', { class: 'eeh-lb-tabs' });
  const list = h('div', { role: 'tabpanel' });
  const pct = h('div');

  const render = () => {
    tabs.replaceChildren(...[['total', LB_COPY.tabTotal], ['leverage', LB_COPY.tabLeverage], ['dept', LB_COPY.tabDept]].map(([k, label]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': state.tab === k ? 'true' : 'false', onclick: () => { state.tab = k; render(); } }, label)));
    sub.replaceChildren();
    if (state.tab === 'leverage') {
      const sel = h('select', { 'aria-label': LB_COPY.bracketLabel, onchange: e => { state.bracket = e.target.value; render(); } },
        BRACKETS.map(b => h('option', { value: b.key, selected: b.key === state.bracket }, b.label + ' (' + ((board && board.brackets[b.key]) || 0) + ')')));
      sub.append(sel);
    }
    if (state.tab === 'dept') {
      const sel = h('select', { 'aria-label': LB_COPY.deptLabel, onchange: e => { state.dept = e.target.value; render(); } },
        DEPTS.map(k => h('option', { value: k, selected: k === state.dept }, DEPT_LABELS[k])));
      sub.append(sel);
    }
    const key = state.tab === 'leverage' ? state.bracket : state.dept;
    const ranked = rank(entries, state.tab, key);
    if (!ranked.length) {
      list.replaceChildren(h('div', { class: 'eeh-lb-empty' },
        robotCube(40, 0.4),
        h('p', null, h('strong', null, entries.length ? LB_COPY.emptyTabTitle : LB_COPY.emptyTitle)),
        h('p', null, entries.length ? LB_COPY.emptyTabBody : LB_COPY.emptyBody)));
    } else {
      list.replaceChildren(table(ranked, state.tab, key));
    }
    const title = state.tab === 'leverage' ? LB_COPY.cardLeverage + ' · ' + BRACKETS.find(b => b.key === state.bracket).label
      : state.tab === 'dept' ? LB_COPY.cardDept + ' · ' + DEPT_LABELS[state.dept] : LB_COPY.cardTotal;
    list.append(h('button', { type: 'button', onclick: () => shareCard(ranked, title) }, LB_COPY.saveCard));
  };

  if (mine && mine.agent_ee && !(mine.agent_ee.mid > 0)) {
    pct.replaceChildren(h('div', { class: 'eeh-lb-pct' }, LB_COPY.unranked));
  } else if (mine && mine.leverage) {
    const p = percentile(entries, mine.humans, mine.leverage.mid);
    const label = BRACKETS.find(b => b.key === p.bracket).label.toLowerCase();
    pct.replaceChildren(h('div', { class: 'eeh-lb-pct' }, p.pct === null
      ? LB_COPY.pctHidden(p.n, PERCENTILE_MIN_ENTRIES, label)
      : LB_COPY.pctShown(p.pct, p.n, label)));
  }

  render();
  el.replaceChildren(
    h('h3', null, LB_COPY.title),
    h('p', null, LB_COPY.intro),
    pct, tabs, sub, list,
    ...(BRAND.cliPublic ? [submitPanel(profile)] : []),
    h('p', { class: 'eeh-lb-credit' }, BRANDS_FALLBACK.credit)
  );
}

export default { mount, rank, percentile, issueUrl, payloadText, robotCube, fmt };
