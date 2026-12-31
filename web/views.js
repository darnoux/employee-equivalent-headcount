// Employee Equivalent Headcount
// The Companies | Countries toggle. A real tablist whose tabs are links, so each view has its own address, opens in a
// new tab and works with the back button. Companies is the default and keeps the bare address.
import { esc, cube, PAL } from './iso.js';
import { NAVY } from './bars.js';
import { COPY } from './copy.js';

export const VIEWS = ['companies', 'countries'];

/** The view named in an address. Anything unknown is the default. */
export function viewOf(search) {
  const v = new URLSearchParams(search || '').get('view');
  return VIEWS.includes(v) ? v : VIEWS[0];
}
/** The query string for a view. The default view has none. */
export const viewSearch = v => (v === VIEWS[0] ? '' : '?view=' + v);

const icon = v => {
  const p = v === 'companies'
    ? [[20, 32, PAL.beige], [20, 21, PAL.agent], [20, 10, PAL.agent]]
    : [[20, 12, NAVY], [10.5, 17.5, PAL.beige], [29.5, 17.5, NAVY], [20, 23, PAL.beige]];
  return `<svg viewBox="0 0 40 52" width="31" height="40" aria-hidden="true" focusable="false">${p.map(([x, y, pal]) => cube(x, v === 'companies' ? y - 2 : y + 4, 11, pal, { sw: 1.3 })).join('')}</svg>`;
};

/** The toggle as HTML. index.html carries the same markup, written by scripts/build-meta.mjs, so it shows before any script runs. */
export function tabsHtml(active = VIEWS[0]) {
  return `<div class="views-tabs" role="tablist" aria-label="${esc(COPY.views.label)}">` + VIEWS.map(v =>
    `<a class="view-tab view-${v}" role="tab" id="tab-${v}" href="${v === VIEWS[0] ? './' : viewSearch(v)}" aria-controls="view-${v}" aria-selected="${v === active}" tabindex="${v === active ? 0 : -1}">${icon(v)}<span>${esc(COPY.views[v])}</span></a>`).join('') +
    `</div><p class="views-note">${esc(COPY.views.note)}</p>`;
}

/**
 * Wire the toggle. onShow(view) runs every time a view is shown.
 * Returns { show(view, { push }), current() }.
 */
export function initViews(onShow, doc = document, win = window) {
  let cur = null;
  const tab = v => doc.getElementById('tab-' + v), panel = v => doc.getElementById('view-' + v);
  function show(v, o = {}) {
    if (o.push && v !== cur) win.history.pushState(null, '', win.location.pathname + viewSearch(v));
    const changed = v !== cur;
    cur = v;
    for (const x of VIEWS) {
      tab(x).setAttribute('aria-selected', String(x === v));
      tab(x).tabIndex = x === v ? 0 : -1;
      panel(x).hidden = x !== v;
    }
    doc.documentElement.dataset.view = v;
    doc.title = COPY.views.titles[v];
    if (changed) onShow(v);
  }
  for (const v of VIEWS) {
    tab(v).addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); show(v, { push: true });
    });
    tab(v).addEventListener('keydown', e => {
      const i = VIEWS.indexOf(v), n = VIEWS.length;
      const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); show(VIEWS[to], { push: true }); tab(VIEWS[to]).focus(); }
      else if (e.key === ' ') { e.preventDefault(); show(v, { push: true }); }
    });
  }
  win.addEventListener('popstate', () => show(viewOf(win.location.search)));
  return { show, start: () => show(viewOf(win.location.search)), current: () => cur };
}

export default { VIEWS, viewOf, viewSearch, tabsHtml, initViews };
