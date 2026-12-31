// The one page with two views: the Companies | Countries toggle, its addresses and the rule that no figure is typed.
// Employee Equivalent Headcount
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COPY } from '../web/copy.js';
import { VIEWS, viewOf, viewSearch, tabsHtml, initViews } from '../web/views.js';
import { agentsHtml, listHtml, agentRows, orderOf, MODES } from '../web/agents.js';
import { countriesHtml, rankingHtml, countryHtml, totalHtml, countryRows, parsePublic, insight, short } from '../web/countries.js';
import { definitionHtml } from '../web/shared.js';
import { sig2, barSvg, axisSvg, logAxis } from '../web/bars.js';

const root = new URL('..', import.meta.url);
const text = p => fs.readFileSync(new URL(p, root), 'utf8');
const json = p => JSON.parse(text(p));
const params = json('core/params.json'), agents = json('web/data/agents.json');
const D = parsePublic(text('countries/data/countries-eeh.public.js'));
const hours = params.fte_hours_year.value;
const plain = s => s.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// ---------- the toggle
test('toggle: a tablist of two links, companies first and selected, the same markup in index.html', () => {
  const html = tabsHtml(), page = text('web/index.html');
  assert.deepEqual(VIEWS, ['companies', 'countries']);
  assert.match(html, /role="tablist" aria-label="[^"]+"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 2);
  assert.match(html, /id="tab-companies" href="\.\/" aria-controls="view-companies" aria-selected="true" tabindex="0"/);
  assert.match(html, /id="tab-countries" href="\?view=countries" aria-controls="view-countries" aria-selected="false" tabindex="-1"/);
  assert.ok(page.includes(html), 'index.html carries it, run node scripts/build-meta.mjs');
  assert.ok(page.indexOf('id="views"') > page.indexOf('id="mast"') && page.indexOf('id="views"') < page.indexOf('id="main"'), 'right under the masthead');
  for (const v of VIEWS) assert.match(page, new RegExp('id="view-' + v + '" role="tabpanel" aria-labelledby="tab-' + v + '"'));
  assert.match(page, /id="view-countries"[^>]* hidden/, 'countries starts hidden');
});

test('address: ?view=countries opens countries, anything else opens companies', () => {
  assert.equal(viewOf('?view=countries'), 'countries');
  for (const s of ['', '?view=companies', '?view=nonsense', '?c=FRA', undefined]) assert.equal(viewOf(s), 'companies', String(s));
  for (const v of VIEWS) assert.equal(viewOf(viewSearch(v)), v);
  assert.equal(viewSearch('companies'), '', 'the default keeps the bare address');
});

function fakePage(search = '') {
  const els = {}, win = { location: { pathname: '/eeh/', search }, stack: [search], on: {} };
  for (const v of VIEWS) for (const k of ['tab-', 'view-']) els[k + v] = { attrs: {}, on: {}, hidden: false, tabIndex: 0, setAttribute(a, b) { this.attrs[a] = b; }, addEventListener(a, f) { this.on[a] = f; }, focus() { win.focused = k + v; } };
  win.history = { pushState: (a, b, url) => { win.location.search = url.replace('/eeh/', ''); win.stack.push(win.location.search); } };
  win.addEventListener = (k, f) => { win.on[k] = f; };
  return { win, els, doc: { title: '', documentElement: { dataset: {} }, getElementById: id => els[id] } };
}
test('toggle behaviour: click, arrow keys, title, address, back button and a reload on countries', () => {
  const { win, els, doc } = fakePage(), shown = [];
  initViews(v => shown.push(v), doc, win).start();
  assert.deepEqual(shown, ['companies'], 'country data stays unloaded until that view opens');
  assert.equal(doc.title, COPY.views.titles.companies);
  const ev = o => ({ preventDefault() {}, ...o });
  els['tab-countries'].on.click(ev({}));
  assert.equal(win.location.search, '?view=countries');
  assert.equal(doc.title, 'Which country has the highest Employee Equivalent Headcount?');
  assert.equal(els['tab-countries'].attrs['aria-selected'], 'true');
  assert.ok(els['view-companies'].hidden && !els['view-countries'].hidden);
  els['tab-countries'].on.keydown(ev({ key: 'ArrowRight' }));
  assert.equal(win.location.search, '');
  assert.equal(win.focused, 'tab-companies', 'focus follows the arrow');
  win.location.search = '?view=countries'; win.on.popstate();
  assert.ok(els['view-companies'].hidden, 'back button');
  let stopped = false;
  els['tab-companies'].on.click({ metaKey: true, preventDefault() { stopped = true; } });
  assert.ok(!stopped, 'a new tab click keeps the browser default');
  const b = fakePage('?view=countries'), s2 = [];
  initViews(v => s2.push(v), b.doc, b.win).start();
  assert.deepEqual(s2, ['countries'], 'reload stays on countries');
});

test('without scripts the page links both method docs', () => {
  const ns = text('web/index.html').match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
  assert.match(ns, /href="\.\.\/docs\/METHOD\.md"/);
  assert.match(ns, /href="\.\.\/countries\/method\.html"/);
});

// ---------- what both views say
test('both views print the same definition, EEH is people plus AI employees', () => {
  assert.equal(hours, D.meta.unit_hours, 'one unit for both views');
  const def = plain(definitionHtml(hours)).trim();
  assert.equal(def, 'One AI employee is 1,736 hours of accepted work a year, the average hours a worker puts in (OECD 2025). EEH is people plus AI employees.');
  assert.ok(plain(countriesHtml(D, { mode: 'total', iso: 'USA', hours })).includes(def));
  assert.ok(plain(definitionHtml(hours, { note: agents.meta.floors })).includes(agents.meta.floors));
  assert.match(COPY.views.note, /same unit.*do not compare/);
});

// ---------- no typed figure
test('company chart: rank and asterisk come from the ranked field', () => {
  const copy = structuredClone(agents), moved = copy.companies.find(c => c.ranked);
  const n = agentRows(agents).filter(r => r.rank.total).length;
  moved.ranked = false; moved.unranked_reason = 'Test reason';
  const after = agentRows(copy), html = agentsHtml(copy);
  assert.deepEqual(after.filter(r => r.rank.total).map(r => r.rank.total), Array.from({ length: n - 1 }, (_, i) => i + 1), 'ranks close up');
  assert.match(html, new RegExp('<li class="co co-un[^"]*" data-id="' + moved.id + '"'));
  assert.ok(html.includes('Test reason'));
});

test('company chart: the switch opens on the total, both orders and all figures follow the data', () => {
  const html = agentsHtml(agents), n = agents.companies.filter(c => c.ranked).length, whole = x => Math.round(x).toLocaleString('en-US');
  assert.deepEqual([...html.matchAll(/data-order="(\w+)" aria-pressed="(\w+)">([^<]+)</g)].map(m => m.slice(1)), [['total', 'true', 'Total'], ['per100', 'false', 'Per 100 staff']]);
  assert.ok(html.includes(listHtml(agents, 'total').split('</summary>')[0].split('<span class="co-bar"')[0]), 'total first');
  assert.ok(plain(html).includes(agents.meta.unranked_note), 'the asterisk is explained next to the chart');
  assert.ok(html.indexOf('co-star') < html.indexOf('id="co-list"'));
  const value = { total: c => c.agent_fte.mid, per100: c => c.agent_fte.mid / c.humans }, fmt = { total: whole, per100: x => sig2(100 * x) };
  for (const mode of MODES) {
    const want = [...agents.companies].sort((a, b) => value[mode](b) - value[mode](a)), out = listHtml(agents, mode).split('<li ').slice(1);
    let rank = 0;
    want.forEach((c, i) => {
      assert.ok(out[i].includes('data-id="' + c.id + '"'), mode + ' place ' + (i + 1) + ' is ' + c.id);
      assert.equal(out[i].match(/co-rank"[^>]*>([^<]*)</)[1], c.ranked ? String(++rank) : '', c.id);
      assert.equal(out[i].includes('<span>' + c.name + '*</span>'), !c.ranked, c.id + ' asterisk');
      assert.equal(out[i].match(/co-val"[^>]*><b>([^<]*)</)[1], fmt[mode](value[mode](c)), c.id);
    });
    assert.equal(rank, n);
  }
});

test('company chart: the switch position lives in the address', () => {
  for (const [s, o] of [['', 'total'], ['?by=staff', 'per100'], ['?by=worker', 'total'], ['?view=companies&by=staff', 'per100']]) assert.equal(orderOf(s), o, s);
});

test('company chart: every row prints its value, band, statement, sum, source and note from the data', () => {
  const html = agentsHtml(agents);
  for (const c of agents.companies) {
    const row = html.split('data-id="' + c.id + '"')[1].split('</li>')[0], t = plain(row), k = 100 / c.humans;
    for (const x of [sig2(c.agent_fte.mid * k), sig2(c.agent_fte.low * k), sig2(c.agent_fte.high * k), c.humans.toLocaleString('en-US'), Math.round(c.agent_fte.mid).toLocaleString('en-US'), (c.humans + c.agent_fte.mid).toLocaleString('en-US')]) assert.ok(t.includes(x), c.id + ' ' + x);
    assert.ok(row.includes('href="' + c.src[0].replace(/&/g, '&amp;') + '"'), c.id + ' source');
    for (const k2 of ['chart_note', 'unranked_reason', 'program']) if (c[k2]) assert.ok(t.includes(c[k2]), c.id + ' ' + k2);
    if (c.flag) assert.ok(t.includes(c.flag.text), c.id + ' flag');
  }
});

test('company figures on the page equal the display strings of the chart image', () => {
  const src = text('companies/data/companies.js'), m = { ...parsePublic(src) };
  const rows = m.total;
  assert.equal(rows.length, agents.companies.length);
  for (const r of rows) {
    const c = agents.companies.find(x => x.id === r.id || x.name === r.name), k = 100 / c.humans;
    assert.equal(sig2(c.agent_fte.mid * k), r.display.per100, c.id);
    assert.equal(sig2(c.agent_fte.high * k), r.display.per100_high, c.id);
  }
});

test('countries: rank, order and figures follow the data in both switch positions', () => {
  for (const mode of ['total', 'worker']) {
    const html = rankingHtml(D, mode, 'USA'), rows = countryRows(D, mode);
    assert.equal((html.match(/data-iso="/g) || []).length, D.countries.length);
    const t = html.split('<li>').slice(1).map(plain);
    rows.forEach((c, i) => {
      assert.ok(t[i].includes(c.name + (c.kind === 'range' ? '*' : '')), mode + ' ' + c.iso3);
      if (c.kind === 'range') assert.ok(t[i].includes('No rank.'), c.iso3 + ' keeps no rank');
      if (c.card_show_figure === false) assert.ok(t[i].includes(COPY.countries.noData), c.iso3);
      else assert.ok(t[i].includes(c.display[mode === 'total' ? 'eeh_mid' : 'per100']), c.iso3);
    });
  }
  const one = plain(countryHtml(D, 'KOR')), k = D.countries.find(c => c.iso3 === 'KOR');
  for (const x of [k.display.eeh_mid, k.display.eeh_low, k.display.per100, 'Rank ' + k.rank24 + ' of']) assert.ok(one.includes(x), x);
  assert.ok(insight(D, 'total') && insight(D, 'worker'), 'both lines are printable claims from the data');
});

test('countries: the total and the newer survey line move with the data', () => {
  const q = structuredClone(D), t = plain(totalHtml(D));
  assert.ok(t.includes(D.headline.display.sum24_mid) && t.includes(short(D.scenarios.t_q4.per_country.USA.eeh)));
  q.scenarios.t_q4.per_country.USA.eeh = 1234567;
  assert.ok(plain(totalHtml(q)).includes('1.2M'));
});

test('no figure is typed in the copy of either view', () => {
  const walk = (v, out = []) => { for (const x of Object.values(v)) { if (typeof x === 'string') out.push(x); else if (typeof x === 'function') out.push(x('#', '#', '#', '#')); else if (x && typeof x === 'object') walk(x, out); } return out.flat(); };
  const allowed = /\b(per |every )100\b|FIGURE \d|2025 and 2026|Q4/gi; // the unit, the figure label, the years of the statements
  for (const s of [...walk(COPY.agents), ...walk(COPY.countries), ...walk(COPY.views)]) assert.ok(!/\d/.test(String(s).replace(allowed, '')), 'typed figure: ' + s);
  for (const c of agents.companies) assert.ok(!text('web/copy.js').includes("'" + c.name + "'"), c.name + ' typed in copy.js');
});

test('bars and axes carry names of their own, a browser extension that styles .bar cannot shrink them', () => {
  const ax = logAxis([1, 50]);
  assert.match(barSvg({ low: 1, mid: 10, high: 50 }, ax), /^<svg class="eeh-bar" /);
  assert.match(axisSvg(ax, String), /^<svg class="eeh-axis" /);
  assert.doesNotMatch(text('web/book.css'), /\.(bar|axis)(?![\w-])/);
});

test('the old country map is gone from the page', () => {
  assert.ok(!fs.existsSync(new URL('web/map.js', root)) && !fs.existsSync(new URL('web/data/countries.json', root)));
  assert.ok(!/METHOD D|map\.js/i.test(['app.js', 'copy.js', 'bench.js', 'index.html', 'book.css'].map(f => text('web/' + f)).join('')));
});
