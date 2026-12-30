// Data and benchmark tests for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Covers web/data/companies.json (method C), web/data/countries.json (method D), web/bench.js and web/map.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('..', import.meta.url);
const readText = p => fs.readFileSync(new URL(p, root), 'utf8');
const read = p => JSON.parse(readText(p));
const companies = read('web/data/companies.json');
const countries = read('web/data/countries.json');

const URL_RE = /^https:\/\/[^\s"<>]+$/;
const DATE_RE = /^\d{4}(-\d{2}(-\d{2})?)?$/;

test('company board has every company in the brief', () => {
  const ids = companies.companies.map(c => c.id);
  for (const id of ['anthropic', 'higgsfield', 'cursor', 'midjourney', 'lovable', 'gamma', 'elevenlabs', 'perplexity', 'replit', 'openai', 'telegram', 'bolt', 'base44', 'whatsapp2014', 'salesforce', 'alphabet', 'accenture']) {
    assert.ok(ids.includes(id), 'missing ' + id);
  }
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
});

test('every company row is complete and sourced', () => {
  assert.equal(companies.meta.method, 'C');
  assert.equal(companies.meta.benchmark.value, 141125);
  assert.match(companies.meta.benchmark.src, URL_RE);
  for (const c of companies.companies) {
    assert.ok(c.name && c.id, 'name and id');
    assert.ok(['high', 'medium', 'low'].includes(c.confidence), c.id + ' confidence');
    assert.ok(c.revenue.value > 0, c.id + ' revenue');
    assert.ok(['run-rate', 'ARR', 'annual', 'ttm', 'estimate'].includes(c.revenue.type), c.id + ' revenue type');
    assert.match(c.revenue.date, DATE_RE, c.id + ' revenue date');
    assert.match(c.headcount.date, DATE_RE, c.id + ' headcount date');
    assert.ok(c.revenue.src.length >= 1 && c.headcount.src.length >= 1, c.id + ' sources');
    for (const u of [...c.revenue.src, ...c.headcount.src, ...((c.revenue_alt && c.revenue_alt.src) || []), ...((c.ai_share && c.ai_share.src) || [])]) assert.match(u, URL_RE, c.id + ' url ' + u);
    if (c.headcount.value != null) assert.ok(Number.isInteger(c.headcount.value) && c.headcount.value > 0, c.id + ' headcount');
    if (c.headcount.low != null) {
      assert.ok(c.headcount.low <= c.headcount.high, c.id + ' range order');
      // OpenAI uses the FT's 4,500, the same headcount as the agent chart. Its range runs to 12,767 on this chart only.
      if (c.id === 'openai') assert.deepEqual([c.headcount.value, c.headcount.low, c.headcount.high], [4500, 4500, 12767]);
      else assert.equal(c.headcount.value, c.headcount.high, c.id + ' multiplier must use the larger headcount');
    }
  }
});

test('headline numbers match the brief and the re-check of 19 Dec 2026', () => {
  const by = Object.fromEntries(companies.companies.map(c => [c.id, c]));
  assert.equal(by.anthropic.headcount.value, 5300);
  assert.equal(by.anthropic.revenue.value, 35.3e9, 'headline basis is TTM revenue');
  assert.equal(by.anthropic.revenue.type, 'ttm');
  assert.equal(by.anthropic.revenue_alt.value, 81e9, 'run-rate shown as the second basis');
  assert.match(by.anthropic.ai_share.text, /over 90 percent/);
  assert.equal(by.higgsfield.revenue.value, 1.5e9);
  assert.equal(by.higgsfield.confidence, 'low');
  assert.deepEqual([by.higgsfield.headcount.low, by.higgsfield.headcount.high], [160, 876]);
  assert.equal(by.base44.headcount.value, null);
  // Anthropic: primary sources (final prospectus on sec.gov), API compute caveat.
  assert.equal(by.anthropic.confidence, 'high', 'both figures come from SEC filings');
  for (const part of ['headcount', 'revenue', 'revenue_alt', 'ai_share']) assert.ok(by.anthropic[part].src.some(u => u.startsWith('https://www.sec.gov/Archives/edgar/data/2130357/')), 'anthropic ' + part + ' cites the S-1/A');
  assert.match(by.anthropic.sector_note, /compute sold through an API/);
});

// Month index of a date like 2026, 2026-11 or 2026-11-13. A bare year means its last month.
const monthOf = d => { const [y, m] = String(d).split('-').map(Number); return y * 12 + (m || 12); };

/** The published rubric in companies.json meta.confidence_rubric, as code. */
function rubric(c) {
  const b = c.basis, gap = Math.abs(monthOf(c.headcount.date) - monthOf(c.revenue.date));
  const weak = x => ['tracker', 'estimate', 'press', 'none'].includes(x);
  if (weak(b.headcount) || weak(b.revenue) || c.headcount.low != null || c.headcount.value == null || gap > 6) return 'low';
  if (b.headcount === 'filing' && b.revenue === 'filing') return 'high';
  return 'medium';
}

test('every company confidence label follows the published rubric', () => {
  const R = companies.meta.confidence_rubric;
  for (const k of ['basis', 'high', 'medium', 'low']) assert.ok(typeof R[k] === 'string' && R[k].length > 20, 'rubric ' + k);
  const kinds = ['filing', 'company', 'press', 'tracker', 'estimate', 'none'];
  for (const c of companies.companies) {
    assert.ok(kinds.includes(c.basis.headcount) && kinds.includes(c.basis.revenue), c.id + ' basis');
    assert.equal(c.confidence, rubric(c), c.id);
  }
  const by = Object.fromEntries(companies.companies.map(c => [c.id, c]));
  assert.ok(by.cursor.headcount.src.includes('https://cursor.com/blog/series-d'), 'Cursor cites its own Series D post');
  assert.equal(by.midjourney.revenue.date, '2026', 'the 500 million USD estimate is for 2026');
  assert.match(companies.meta.benchmark.note, /published 30 July 2026/);
});

test('method C is the revenue efficiency multiple, every non SaaS card carries a sector note', () => {
  assert.match(companies.meta.label, /revenue efficiency multiple/i);
  assert.match(companies.meta.formula, /revenue efficiency multiple/);
  for (const c of companies.companies) {
    assert.ok(typeof c.sector === 'string' && c.sector, c.id + ' sector');
    if (c.sector !== 'b2b_saas') assert.ok(c.sector_note && /outside B2B SaaS/.test(c.sector_note), c.id + ' needs a sector note');
  }
  const strings = JSON.stringify(companies) + readText('web/bench.js') + readText('docs/BENCHMARKS.md') + readText('docs/METHOD.md');
  assert.doesNotMatch(strings, /implied headcount/i);
});

test('bench math: implied = revenue / median, multiplier = implied / team', async () => {
  const B = await import('../web/bench.js');
  const bv = companies.meta.benchmark.value;
  for (const c of companies.companies) {
    const d = B.derive(c, bv);
    assert.ok(Math.abs(d.implied - c.revenue.value / bv) < 1e-6);
    if (c.headcount.value) {
      assert.ok(Math.abs(d.mult - c.revenue.value / bv / c.headcount.value) < 1e-9);
      assert.ok(d.multLow <= d.mult + 1e-9 && d.mult <= d.multHigh + 1e-9, c.id + ' multiplier band');
    } else assert.equal(d.mult, null);
  }
  const rows = B.rows(companies);
  assert.equal(rows[0].c.id, 'anthropic');
  assert.equal(rows[1].c.id, 'higgsfield');
  const anth = rows[0].d;
  assert.equal(B.fmtN(anth.mult), '47', 'TTM basis');
  assert.equal(B.fmtN(anth.multAlt), '110', 'run-rate basis, 108 before rounding');
  assert.equal(B.fmtN(anth.implied), '250,000');
  assert.equal(B.multText(rows[1].d), '12x to 66x');
});

test('bench card renders, carries no NaN and keeps the scan off the company axis', async () => {
  const B = await import('../web/bench.js');
  const svg = B.cardSVG(companies, { display: { leverage: '4.9x', eeh: '4.9' } });
  assert.ok(!/NaN|undefined|Infinity/.test(svg));
  assert.ok(!svg.includes('4.9x') && !/Your leverage/.test(svg), 'the user number stays off the company PNG');
  assert.ok(svg.includes('outside B2B SaaS'));
  assert.ok(svg.includes('Log scale'));
  const tower = B.tower(0, 100, 10, 1000);
  assert.ok(Math.abs((100 - tower.top) - (3 * 10 + 5)) < 1e-9, 'three decades = three cubes');
});

test('country grid: one tile per country, no overlaps, inside the board', () => {
  const C = countries.countries, g = countries.meta.grid;
  assert.equal(countries.meta.method, 'D');
  assert.ok(C.length >= 145, 'about 145 countries');
  assert.equal(new Set(C.map(c => c.iso3)).size, C.length);
  assert.equal(new Set(C.map(c => c.col + ',' + c.row)).size, C.length, 'two countries share a tile');
  for (const c of C) {
    assert.match(c.iso3, /^[A-Z]{3}$/);
    assert.ok(c.col >= 0 && c.col < g.cols && c.row >= 0 && c.row < g.rows, c.iso3 + ' off the grid');
  }
  assert.ok(C.filter(c => c.ee != null).length >= 140);
});

test('country EE follows the published formula', () => {
  const s = countries.meta.hours_saved_share;
  assert.ok(Math.abs(s - 2.08449 / 33.0) < 0.001);
  for (const c of countries.countries) {
    if (c.ee == null) continue;
    assert.ok(c.labour_force > 0 && c.adoption_pct > 0, c.iso3);
    const expect = c.labour_force * c.adoption_pct / 100 * s;
    assert.ok(Math.abs(c.ee - expect) / expect < 0.01, c.iso3 + ' EE off formula');
    assert.ok(Math.abs(c.ee_pct_labour - c.adoption_pct * s) < 0.01, c.iso3 + ' pct off formula');
  }
  for (const src of countries.meta.sources) assert.match(src.url, URL_RE);
  assert.ok(countries.meta.caveats.some(t => /illustrative/.test(t) && /exclude agent and API work/.test(t)), 'illustrative caveat');
  assert.ok(!countries.meta.caveats.some(t => /floor/.test(t)), 'no floor claim');
});

test('map renders every metric and top 10 lists are sorted', async () => {
  const M = await import('../web/map.js');
  for (const k of Object.keys(M.METRICS)) {
    const svg = M.mapSVG(countries, k);
    assert.ok(!/NaN|undefined|Infinity/.test(svg), k);
    assert.equal((svg.match(/data-iso="/g) || []).length, countries.countries.length, k + ' tile count');
    const card = M.cardSVG(countries, k);
    assert.ok(!/NaN|undefined|Infinity/.test(card), k + ' card');
    const top = M.topN(countries.countries, k, 10), g = M.METRICS[k].get;
    assert.equal(top.length, 10);
    for (let i = 1; i < top.length; i++) assert.ok(g(top[i - 1]) >= g(top[i]));
  }
  assert.equal(M.topN(countries.countries, 'pct', 1)[0].iso3, 'ARE');
  assert.equal(M.topN(countries.countries, 'total', 1)[0].iso3, 'CHN');
});

test('no outside requests: data loads only from this site', () => {
  for (const f of ['web/bench.js', 'web/map.js']) {
    const src = readText(f);
    const fetches = src.match(/fetch\([^)]*\)/g) || [];
    assert.ok(fetches.length >= 1);
    for (const x of fetches) assert.ok(/import\.meta\.url/.test(x), f + ' fetch must be relative: ' + x);
    assert.ok(!/style="/.test(src), f + ' inline style attribute');
    assert.ok(!/createElement\(\s*['"]style['"]/.test(src), f + ' builds a <style> element, which the CSP blocks');
  }
});

test('copy sweep: no em dash, no comma before and, no banned words', async () => {
  const { COPY } = await import('../web/copy.js');
  await import('../web/bench.js'); await import('../web/map.js');
  const strings = [];
  const walk = v => {
    if (typeof v === 'string') strings.push(v);
    else if (typeof v === 'function') { try { const r = v('X', 'Y'); if (typeof r === 'string') strings.push(r); } catch { /* needs an object */ } }
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(COPY.bench); walk(COPY.map);
  const json = [companies, countries.meta];
  const jwalk = v => { if (typeof v === 'string') { if (!URL_RE.test(v)) strings.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(jwalk); };
  json.forEach(jwalk);
  const banned = /\b(delve|unlock|seamless(ly)?|landscape|harness|seats?|game.changer|tapestry|unleash|supercharge|realm|testament)\b/i;
  for (const s of strings) {
    assert.ok(!s.includes('\u2014'), 'em dash: ' + s);
    assert.ok(!s.includes(', and'), 'comma before and: ' + s);
    assert.ok(!banned.test(s), 'banned word: ' + s);
    assert.ok(!/\bnot just\b|isn't .*, it's/i.test(s), 'antithesis: ' + s);
  }
});

test('agent chart (primary company chart): rows, readings and the basis rule', async () => {
  const ag = read('web/data/agents.json');
  const params = read('core/params.json');
  const { agentRows, agentsHtml } = await import('../web/agents.js');
  const ids = ag.companies.map(c => c.id);
  const ranked = ag.companies.filter(c => c.ranked).map(c => c.id).sort();
  const hatched = ag.companies.filter(c => !c.ranked).map(c => c.id).sort();
  assert.deepEqual(ranked, ['fin', 'ibm', 'klarna', 'mckinsey', 'salesforce', 'spotify', 'stripe']);
  assert.deepEqual(hatched, ['anthropic', 'coinbase', 'google', 'microsoft', 'openai', 'ramp']);
  for (const gone of ['clickup', 'jpmorgan', 'bankofamerica', 'amazon', 'goldman']) assert.ok(!ids.some(i => i.includes(gone)), gone + ' dropped');
  const by = Object.fromEntries(ag.companies.map(c => [c.id, c]));
  for (const c of ag.companies) {
    const f = c.agent_fte;
    assert.ok(f.low <= f.mid && f.mid <= f.high, c.id + ' band order');
    assert.ok(c.humans > 0 && c.src.length && c.src.every(u => URL_RE.test(u)), c.id + ' humans and sources');
    assert.equal(c.assumed_engineering_share, !c.ranked, c.id + ' hatched rows are the assumed engineering share rows');
  }
  // Two readings: mid = the lower one, the higher one sets the top of the band. No blend rule for companies.
  assert.deepEqual([by.anthropic.agent_fte.mid, by.salesforce.agent_fte.mid, by.fin.agent_fte.mid], [2385, 392, 100]);
  assert.equal(by.salesforce.agent_fte.high, 4000);
  assert.ok(by.anthropic.agent_fte.high >= 18550);
  // p touches McKinsey only: stated hours on the task divide by 1,736 x 0.80
  assert.equal(by.mckinsey.agent_fte.mid, Math.round(1.5e6 / (params.fte_hours_year.value * params.productive_share.value)));
  assert.equal(by.mckinsey.agent_fte.mid, 1080);
  assert.deepEqual([by.klarna.agent_fte.mid, by.stripe.agent_fte.mid, by.spotify.agent_fte.mid, by.ibm.agent_fte.mid], [853, 812, 439, 461]);
  assert.equal(by.klarna.flag.code, 'walked_back');
  // OpenAI headcount 4,500 in both files
  assert.equal(by.openai.humans, 4500);
  assert.equal(companies.companies.find(c => c.id === 'openai').headcount.value, 4500);
  // ranking and markup
  const rows = agentRows(ag);
  assert.equal(rows.ranked[0].c.id, 'klarna');
  for (let i = 1; i < rows.ranked.length; i++) assert.ok(rows.ranked[i - 1].p.mid >= rows.ranked[i].p.mid, 'sorted by agent FTE per 100');
  const html = agentsHtml(ag);
  assert.ok(!/style=/.test(html), 'no inline style under the CSP');
  assert.ok(html.includes('Company figures are floors from public statements about one program each. A scan reads every agent log.'));
  assert.equal((html.match(/class="ag-card"/g) || []).length, 7);
  assert.equal((html.match(/class="ag-card ag-unranked"/g) || []).length, 6);
  const order = [...html.matchAll(/data-id="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(order, [...rows.ranked, ...rows.unranked].map(r => r.c.id), 'cards keep the rank order from the data');
  assert.equal(ag.meta.floors, 'Company figures are floors from public statements about one program each. A scan reads every agent log.');
});

test('company cards: every card is tagged a guess, towers match the data at the stated scale', async () => {
  const ag = read('web/data/agents.json');
  const { agentsHtml, companyPlan, MAX_CUBES } = await import('../web/agents.js');
  const html = agentsHtml(ag);
  const cards = html.split('<li class="ag-card').slice(1);
  assert.equal(cards.length, ag.companies.length);
  const by = Object.fromEntries(ag.companies.map(c => [c.id, c]));
  for (const card of cards) {
    const id = card.match(/data-id="([a-z]+)"/)[1], c = by[id], pl = companyPlan(c);
    assert.ok(card.includes('>Guess from public statements<'), id + ' carries the guess tag');
    if (!c.ranked) assert.ok(card.includes('>Assumed engineering share<'), id + ' hatched tag');
    if (id === 'klarna') assert.ok(card.includes('>Partly walked back<'));
    const unit = +card.match(/data-unit="(\d+)"/)[1];
    assert.equal(unit, pl.unit);
    assert.ok(card.includes('1 cube = ' + unit.toLocaleString('en-US') + (unit === 1 ? ' person' : ' people')), id + ' states its scale');
    // cubes drawn on the tower, counted from the SVG, match the data at the stated scale
    const towerSvg = card.match(/class="ag-towers">(?:<span class="ag-zoom">[\s\S]*?<\/span><\/span>)?(<svg[\s\S]*?<\/svg>)/)[1];
    const drawnP = (towerSvg.match(/class="c-p"/g) || []).length, drawnA = (towerSvg.match(/class="c-a"/g) || []).length;
    assert.equal(drawnP, Math.max(1, Math.round(c.humans / unit)), id + ' people cubes');
    assert.equal(+card.match(/data-people="(\d+)"/)[1], drawnP);
    assert.equal(+card.match(/data-agents="(\d+)"/)[1], drawnA);
    assert.ok(drawnP + drawnA <= MAX_CUBES, id + ' tower fits');
    if (c.agent_fte.mid / unit >= 1) {
      assert.equal(drawnA, Math.round(c.agent_fte.mid / unit), id + ' agent cubes');
      assert.ok(!card.includes('class="ag-zoom"') && !card.includes('too thin'));
    } else {
      // never exaggerate the pink: no agent cube on the tower, an honest note, a magnified stack at its own stated scale
      assert.equal(drawnA, 0, id + ' draws no pink it does not have');
      assert.ok(card.includes('too thin to draw at 1 cube = ' + unit.toLocaleString('en-US') + ' people'), id + ' says why');
      const z = +card.match(/data-zoom="(\d+)"/)[1];
      assert.ok(z > 0 && z < unit);
      assert.ok(card.includes('1 pink cube = ' + z.toLocaleString('en-US') + ' agent FTE'));
      const zoomSvg = card.match(/class="ag-zoom">(<svg[\s\S]*?<\/svg>)/)[1];
      assert.equal((zoomSvg.match(/class="c-a"/g) || []).length, Math.round(c.agent_fte.mid / z), id + ' magnified cubes');
    }
    // hatched cards draw hatched agent cubes, ranked cards draw plain pink
    assert.equal(/clip-path="url\(#et/.test(towerSvg), !c.ranked && drawnA > 0, id + ' hatch');
    const src = c.src[0];
    assert.ok(card.includes('href="' + src + '"'), id + ' source link');
    assert.ok(!/style=/.test(card));
  }
  // at least some pink shows on every tower that can honestly carry it
  assert.deepEqual(ag.companies.filter(c => companyPlan(c).thin).map(c => c.id).sort(), ['ibm', 'salesforce']);
});
