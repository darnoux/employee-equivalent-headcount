// Employee Equivalent Headcount
// The countries view: the headline total, a ranking with a switch (total or per 100 full time workers), one country at
// a time next to it, then the two charts and the method. Loaded the first time the view opens.
// Every figure is a display string or a value from countries/data/countries-eeh.public.js. None is typed here.
// Pure functions that return markup plus one mount(). No inline style attributes (CSP).

import { esc } from './iso.js';
import { COPY } from './copy.js';
import { PATHS } from './paths.js';
import { titleHtml, definitionHtml } from './shared.js';
import { logAxis, barSvg, axisSvg, per100Svg } from './bars.js';

COPY.countries = {
  titleLead: 'Which country has the highest',
  titleName: 'Employee Equivalent Headcount?',
  lede: 'We count the AI employees at work in each country.',
  totalLabel: n => 'AI employees in the ' + n + ' economies we can estimate',
  rates: (q0, q1, sum, us) => 'This uses ' + q0 + ' survey rates. On the newer ' + q1 + ' rates the total is ' + sum + ' and the US has ' + us + '.',
  chart: 'AI employees by country',
  by: 'Show',
  total: 'Total',
  worker: 'Per 100 full time workers',
  hint: 'Pick a country to see its figures.',
  axisTotal: 'AI employees, log scale. Each line is ten times the one before.',
  axisWorker: 'AI employees per 100 full time workers, log scale. Each line is ten times the one before.',
  star: n => '* ' + n + ' range economies. The data is too thin to rank them, so each sits at a scenario value.',
  noData: 'No national adoption data',
  legendBar: 'Base estimate',
  legendBand: 'Low and high of the base estimate. Named scenarios can fall outside it.',
  pick: 'Country',
  figTotal: 'AI employees',
  figWorker: 'per 100 full time workers',
  band: (lo, hi) => lo + ' to ' + hi,
  split: (p, a) => [p + ' from people who use AI', a + ' from agents on their own'],
  rank: (t, w, n) => 'Rank ' + t + ' of ' + n + ' by total, ' + w + ' per worker',
  rangeTag: 'Range economy, no rank',
  picture: v => 'For every 100 full time workers, ' + v + ' AI employees',
  card: name => 'Open the full card for ' + name,
  rowLabel: (name, v, rank) => (rank ? 'Rank ' + rank + '. ' : 'No rank. ') + name + ', ' + v,
  charts: 'Two ways to see it',
  quadTitle: 'Total against agents on their own',
  quadAlt: 'Total AI employees against autonomous AI employees per 100 full time workers, both on log scales.',
  slopeTitle: 'Rank by total against rank per worker',
  slopeAlt: 'Slope chart linking the rank of each economy by total AI employees to its rank per 100 full time workers.',
  full: 'Open full size',
  method: 'Read the full country method',
  cards: 'See a card for every country',
  fail: 'The country data could not load.'
};
const C = COPY.countries;

const ISO2 = { USA: 'US', CHN: 'CN', DEU: 'DE', JPN: 'JP', GBR: 'GB', IND: 'IN', FRA: 'FR', RUS: 'RU', ITA: 'IT', BRA: 'BR', CAN: 'CA', KOR: 'KR', MEX: 'MX', AUS: 'AU', ESP: 'ES', TUR: 'TR', IDN: 'ID', NLD: 'NL', SAU: 'SA', CHE: 'CH', POL: 'PL', TWN: 'TW', BEL: 'BE', ARG: 'AR', ISR: 'IL', ARE: 'AE', SGP: 'SG', IRL: 'IE', NOR: 'NO', NZL: 'NZ', QAT: 'QA', NGA: 'NG', PAK: 'PK', BGD: 'BD', VNM: 'VN', ETH: 'ET' };
export const flag = iso3 => (ISO2[iso3] ? [...ISO2[iso3]].map(c => String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)).join('') : '');

/** The public data file is a script that sets one global. Read it as text, so it never touches this page's own globals. */
export function parsePublic(text) { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); }

const hasFigure = c => c.card_show_figure !== false;
export const MODES = ['total', 'worker'];
const val = (c, mode) => (mode === 'total' ? c.eeh : c.per100);
const show = (c, mode) => c.display[mode === 'total' ? 'eeh_mid' : 'per100'];
const rankOf = (c, mode) => (c.kind === 'range' ? null : c[mode === 'total' ? 'rank24' : 'rank24_per100']);
const claim = (D, id) => { const c = D.claims.find(x => x.id === id); return c && c.print_ok === true ? c.text : ''; };
/** Two significant figures in millions or thousands, the rule of the display strings, for the one scenario without them. */
export const short = x => (x >= 1e6 ? (x / 1e6).toPrecision(2) + 'M' : Math.round(+(x / 1e3).toPrecision(2)) + 'k');

/** Rows in chart order: every economy with a figure, largest first, then the ones without national data. */
export function countryRows(D, mode) {
  const on = D.countries.filter(hasFigure).sort((a, b) => val(b, mode).mid - val(a, mode).mid);
  return [...on, ...D.countries.filter(c => !hasFigure(c)).sort((a, b) => a.name.localeCompare(b.name))];
}
const estimates = D => D.countries.filter(c => c.kind !== 'range').length;

export function rankingHtml(D, mode, sel) {
  const rows = countryRows(D, mode), ax = logAxis(rows.filter(hasFigure).flatMap(c => [val(c, mode).low, val(c, mode).mid, val(c, mode).high]));
  const tick = t => (t >= 1e6 ? t / 1e6 + 'M' : t >= 1e3 ? t / 1e3 + 'k' : String(t));
  const unit = mode === 'total' ? C.figTotal : 'AI employees ' + C.figWorker;
  return `<ol class="cts">${rows.map(c => {
    const r = rankOf(c, mode), ok = hasFigure(c), v = ok ? show(c, mode) : C.noData;
    return `<li><button type="button" class="ct${c.kind === 'range' ? ' ct-range' : ''}" data-iso="${c.iso3}" aria-pressed="${c.iso3 === sel}">
      <span class="sr">${esc(C.rowLabel(c.name, ok ? v + ' ' + unit : v, r))}</span>
      <span class="ct-rank" aria-hidden="true">${r || ''}</span><span class="ct-flag" aria-hidden="true">${flag(c.iso3)}</span>
      <span class="ct-name" aria-hidden="true">${esc(c.name)}${c.kind === 'range' ? '*' : ''}</span>
      <span class="ct-bar" aria-hidden="true">${ok ? barSvg(val(c, mode), ax, { pal: 'navy', h: 12, hatch: c.kind === 'range' }) : `<em>${esc(C.noData)}</em>`}</span>
      <span class="ct-val" aria-hidden="true">${ok ? esc(v) : ''}</span></button></li>`;
  }).join('')}</ol>
  <div class="ct-axis" aria-hidden="true">${axisSvg(ax, tick)}</div>`;
}

/** One country: its figures, the picture and the link to its card. */
export function countryHtml(D, iso) {
  const c = D.countries.find(x => x.iso3 === iso), d = c.display, n = estimates(D);
  const tag = c.kind === 'range' ? C.rangeTag : C.rank(c.rank24, c.rank24_per100, n);
  if (!hasFigure(c)) {
    return `<h3><span aria-hidden="true">${flag(iso)}</span> ${esc(c.name)}</h3><p class="cp-tag">${esc(C.rangeTag)}</p><p>${esc(C.noData)}.</p>
      <p><a class="more-a" href="${esc(PATHS.countryCard(iso))}">${esc(C.card(c.name))}</a></p>`;
  }
  const pic = per100Svg(c.per100.mid, { pal: 'navy', u: 11 });
  return `<h3><span aria-hidden="true">${flag(iso)}</span> ${esc(c.name)}</h3><p class="cp-tag">${esc(tag)}</p>
    <dl class="cp-figs">
      <div><dt>${esc(C.figTotal)}</dt><dd>${esc(d.eeh_mid)}<small>${esc(C.band(d.eeh_low, d.eeh_high))}</small></dd></div>
      <div><dt>${esc(C.figWorker)}</dt><dd>${esc(d.per100)}<small>${esc(C.band(d.per100_low, d.per100_high))}</small></dd></div>
    </dl>
    <figure class="co-pic">${pic.svg}<figcaption>${esc(C.picture(d.per100))}</figcaption></figure>
    <ul class="cp-split">${C.split(d.P_mid, d.A_mid).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p><a class="more-a" href="${esc(PATHS.countryCard(iso))}">${esc(C.card(c.name))}</a></p>`;
}

/** The headline total and the line about the newer survey rates, both read from the data. */
export function totalHtml(D) {
  const q4 = D.scenarios.t_q4, q0 = (D.meta.basis.match(/Q\d \d{4}/) || [''])[0], sum = typeof q4.sum24 === 'number' ? q4.sum24 : (q4.sum24.eeh || q4.sum24.mid);
  return `<p class="total"><b>${esc(D.headline.display.sum24_mid)}</b><span>${esc(C.totalLabel(estimates(D)))}</span></p>
    <p class="hero-sub">${esc(C.rates(q0, 'Q4', short(sum), short(q4.per_country.USA.eeh)))}</p>`;
}

/** The page says "we". The claims in the data file are written in the first person singular. */
export const voice = s => s.replace(/(^|[.!?] )I\b/g, '$1We').replace(/\bI\b/g, 'we').replace(/\bIn my\b/g, 'In our').replace(/\bmy\b/g, 'our');

/** The line above the chart: a printable claim from the data for each switch position. */
export const insight = (D, mode) => voice(claim(D, mode === 'total' ? 9 : 22));

export function countriesHtml(D, o) {
  const { mode, iso, hours } = o, n = D.countries.length;
  const opts = [...D.countries].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${c.iso3}"${c.iso3 === iso ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  const shot = (src, title, alt) => `<figure class="shot"><a href="${esc(src)}"><img src="${esc(src)}" width="1200" height="1500" loading="lazy" decoding="async" alt="${esc(alt)}"></a><figcaption><strong>${esc(title)}</strong><a class="more-a" href="${esc(src)}" aria-label="${esc(C.full + '. ' + title)}">${esc(C.full)}</a></figcaption></figure>`;
  return `<section class="hero">${titleHtml(C.titleLead, C.titleName)}
      <p class="hero-lede">${esc(C.lede)}</p>${totalHtml(D)}</section>
    ${definitionHtml(hours)}
    <section class="fig" id="ranking"><h2>${esc(C.chart)}</h2>
      <p class="fig-lede" id="ct-insight">${esc(insight(D, mode))}</p>
      <div class="ct-bar-top"><div class="seg" role="group" aria-label="${esc(C.by)}">${MODES.map(m => `<button type="button" data-mode="${m}" aria-pressed="${m === mode}">${esc(C[m])}</button>`).join('')}</div>
      <p class="hand">${esc(C.hint)}</p></div>
      <div class="ct-grid">
        <aside class="cp"><label for="ct-pick">${esc(C.pick)}</label><select id="ct-pick">${opts}</select><div id="ct-one" aria-live="polite">${countryHtml(D, iso)}</div></aside>
        <div><div id="ct-rank">${rankingHtml(D, mode, iso)}</div>
          <div class="key"><span><svg width="40" height="14" aria-hidden="true"><g stroke="#141210" stroke-width="2.2" stroke-linecap="round"><path d="M2 7H38M2 2V12M38 2V12"/></g></svg>${esc(C.legendBand)}</span><span id="ct-axis-note">${esc(mode === 'total' ? C.axisTotal : C.axisWorker)}</span><span>${esc(C.star(n - estimates(D)))}</span></div></div>
      </div>
      <p class="small">${esc(voice(claim(D, 25)))}</p>
    </section>
    <section class="fig"><h2>${esc(C.charts)}</h2><div class="shots">${shot(PATHS.quadrant, C.quadTitle, C.quadAlt)}${shot(PATHS.slope, C.slopeTitle, C.slopeAlt)}</div></section>
    <p class="links links-end"><a class="btn" href="${esc(PATHS.countriesMethod)}">${esc(C.method)}</a><a href="${esc(PATHS.countryCards)}">${esc(C.cards)}</a></p>`;
}

/** Load the data once, draw the view and wire the switch and the picker. The pick and the switch live in the address. */
export async function mount(el, o = {}) {
  let D;
  try { D = o.data || parsePublic(await fetch(new URL(PATHS.countriesData, import.meta.url)).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })); }
  catch { el.innerHTML = `<p class="fig">${esc(C.fail)} <a href="${esc(PATHS.countriesMethod)}">${esc(C.method)}</a></p>`; return; }
  const q = new URLSearchParams(location.search);
  let mode = q.get('by') === 'worker' ? 'worker' : 'total';
  let iso = D.countries.some(c => c.iso3 === q.get('c')) ? q.get('c') : D.countries.find(c => c.rank24 === 1).iso3;
  el.innerHTML = countriesHtml(D, { mode, iso, hours: o.hours });
  const $ = s => el.querySelector(s);
  const save = () => { const p = new URLSearchParams(location.search); if (mode === 'worker') p.set('by', mode); else p.delete('by'); p.set('c', iso); history.replaceState(null, '', location.pathname + '?' + p); };
  const pick = v => {
    iso = v; $('#ct-pick').value = v; $('#ct-one').innerHTML = countryHtml(D, v);
    el.querySelectorAll('.ct').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.iso === v)));
    save();
  };
  $('#ct-pick').addEventListener('change', e => pick(e.target.value));
  $('#ct-rank').addEventListener('click', e => {
    const b = e.target.closest('.ct'); if (!b) return;
    pick(b.dataset.iso);
    const cp = $('.cp'), r = cp.getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * 0.7) (o.scroll || (x => x.scrollIntoView()))(cp);
  });
  el.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode;
    el.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('#ct-rank').innerHTML = rankingHtml(D, mode, iso);
    $('#ct-insight').textContent = insight(D, mode);
    $('#ct-axis-note').textContent = mode === 'total' ? C.axisTotal : C.axisWorker;
    save();
  }));
}

export default { mount, countriesHtml, rankingHtml, countryHtml, countryRows, totalHtml, insight, parsePublic, short, flag, MODES };
