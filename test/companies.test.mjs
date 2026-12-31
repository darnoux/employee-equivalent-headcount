// Company benchmarks: the generator, its rules, the chart data and every figure the README prints.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COMPANY_METHOD, DEFINITION, IMAGE_ROWS, INPUT, FLOORS, PR_MID, PR_NOTE, RULES, SOURCE_RULES, subtitle, word, days, unrankedReason, buildAgents, rows, readmeTables, outputs } from '../scripts/build-agents.mjs';

const root = new URL('..', import.meta.url);
const readText = p => fs.readFileSync(new URL(p, root), 'utf8');
const readJ = p => JSON.parse(readText(p));
const agents = readJ('web/data/agents.json'), input = readJ(INPUT), params = readJ('core/params.json');
const README = readText('README.md');
const by = Object.fromEntries(agents.companies.map(c => [c.id, c.agent_fte]));

test('regenerating the company files changes nothing (npm run build:companies when this fails)', () => {
  for (const [p, text] of Object.entries(outputs())) assert.ok(readText(p) === text, p + ' is out of date');
});

test('rules by statement type', () => {
  const ctx = { year: 1736, artifacts: params.artifacts, staff: 1000 };
  const near = (r, want) => ['low', 'mid', 'high'].forEach((k, i) => assert.ok(Math.abs(r[k] - want[i]) < 0.01, k + ' ' + r[k]));
  near(RULES.stated_fte({ quantity: 100 }, ctx), [50, 100, 100]);
  near(RULES.stated_hours({ quantity: 173600 }, ctx), [50, 100, 100]);
  near(RULES.output_count({ unit: 'prs_merged', quantity: 1736, times_a_year: 1 }, ctx), [4.163, 6.85, 20.865]);
  near(RULES.output_count({ unit: 'tickets_resolved', quantity: 3472, times_a_year: 1, accepted_share: 0.5 }, ctx), [0.324, 0.405, 0.623]);
  near(RULES.code_share({ quantity: 0.5, engineering_share: [0.2, 0.4] }, ctx), [100, 150, 200]);
  near(RULES.code_share({ quantity: [0.2, 0.3], engineers: 1000 }, ctx), [200, 250, 300]);
  near(RULES.output_count({ unit: 'prs_merged', quantity: 1736, window_days: 73 }, ctx), [4.163 * 5, 6.85 * 5, 20.865 * 5]);
  // a cumulative count is scaled to one year over its own window
  assert.equal(days(['2024-01-01', '2024-12-31']), 365);
  const window = ['2023-01-01', '2024-12-31'];
  assert.equal(RULES.output_count({ unit: 'tickets_resolved', quantity: 1000, window }, ctx).mid, 1000 * (365 / days(window)) * 0.405 / 1736);
});

test('a row ranks only on a direct statement that credits agents and needs no engineer count', () => {
  const ok = { report: 'company', credits_agents: true, readings: [{ type: 'stated_fte', date: '2026-01-01' }] };
  assert.equal(unrankedReason(ok), null);
  assert.equal(unrankedReason({ ...ok, report: 'direct' }), null);
  assert.ok(unrankedReason({ ...ok, report: 'secondhand' }));
  assert.equal(unrankedReason({ ...ok, report: 'supplier' }), 'Figure published by its supplier');
  assert.ok(unrankedReason({ ...ok, credits_agents: false }));
  assert.ok(unrankedReason({ ...ok, readings: [{ type: 'code_share', engineers: 10 }] }));
  assert.equal(unrankedReason({ ...ok, readings: [{ type: 'stated_fte', date: null }] }), 'No date');
  assert.match(unrankedReason({ ...ok, readings: [{ type: 'output_count', date: '2026-01-01', share_covers: 'common questions' }] }), /only common questions/);
});

test('no rule reads a company: renaming every company moves no figure', () => {
  const masked = structuredClone(input);
  masked.companies.forEach((c, i) => { c.id = 'x' + i; c.name = 'X' + i; });
  assert.deepEqual(buildAgents(masked, params).companies.map(c => c.agent_fte), agents.companies.map(c => c.agent_fte));
});

test('the source rules read the same in the code and in the method doc, the dates fit the subtitle', () => {
  const doc = readText('docs/METHOD-companies.md');
  assert.equal(SOURCE_RULES.length, 4);
  for (const r of SOURCE_RULES) assert.ok(doc.includes('- ' + r + '\n') && agents.meta.rules.includes(r), r);
  const SUBTITLE = subtitle(input.companies.length), k = agents.companies.filter(c => c.ranked).length;
  assert.ok(README.includes(SUBTITLE) && SUBTITLE.startsWith(word(input.companies.length) + ' '));
  assert.ok(README.includes(word(input.companies.length - k) + ' more companies have no rank'), 'count without a rank');
  for (const c of input.companies) for (const r of c.readings) if (r.date) assert.ok(SUBTITLE.includes(r.date.slice(0, 4)), c.id + ' ' + r.date);
});

test('one definition and one caveat, the same words everywhere', () => {
  for (const f of ['README.md', 'docs/METHOD-companies.md', 'docs/METHOD-countries.md']) {
    const text = readText(f);
    assert.ok(text.includes(DEFINITION.join(' ')), f);
    assert.doesNotMatch(text, /paid hours a year|1,736 paid|full time person/, f);
  }
  for (const f of ['README.md', 'docs/METHOD-companies.md']) assert.ok(readText(f).includes(FLOORS), f);
  const coin = agents.companies.find(c => c.id === 'coinbase');
  assert.match(coin.how, /^Three readings\. /);
  assert.match(coin.how, /The mid is the lowest one/);
});

test('every statement has a source, a date field and a known type', () => {
  for (const c of input.companies) {
    assert.ok(['company', 'direct', 'secondhand', 'supplier'].includes(c.report) && typeof c.credits_agents === 'boolean', c.id);
    for (const r of c.readings) {
      assert.ok(RULES[r.type] && /^https:\/\//.test(r.url), c.id);
      assert.ok(r.date === null || /^\d{4}-\d{2}(-\d{2})?$/.test(r.date), c.id + ' date');
    }
  }
});

test('published figures after the source check of 31 Dec 2026', () => {
  assert.deepEqual(by.klarna, { low: 427, mid: 853, high: 853 });
  assert.deepEqual(by.mckinsey, { low: 432, mid: 864, high: 864 });
  assert.deepEqual(by.salesforce, { low: 330, mid: 412, high: 4000 });
  assert.equal(by.openai.low, 1260);
  assert.deepEqual(by.coinbase, { low: 671, mid: 815, high: 2052 });
  const ranked = order => rows(agents, order).filter(r => r.rank).map(r => r.id);
  assert.deepEqual(ranked('total'), ['klarna', 'salesforce', 'kbc', 'block', 'stripe', 'shopify', 'spotify', 'deliveryhero', 'fin', 'mvb']);
  assert.deepEqual(ranked('per100'), ['klarna', 'mvb', 'fin', 'block', 'stripe', 'shopify', 'spotify', 'kbc', 'salesforce', 'deliveryhero']);
  assert.deepEqual([by.stripe, by.spotify, by.block, by.shopify, by.kbc, by.deliveryhero].map(f => [f.low, f.mid, f.high]), [[162, 267, 812], [88, 144, 439], [187, 308, 937], [103, 170, 517], [178, 356, 400], [65, 130, 439]]);
});

test('the chart data equals agents.json and the chart types no figure', () => {
  const w = {};
  new Function('window', readText('companies/data/companies.js'))(w);
  for (const r of [...w.COMPANIES.total, ...w.COMPANIES.per100]) {
    const c = agents.companies.find(x => x.id === r.id);
    assert.deepEqual([r.fte, r.staff, r.name], [c.agent_fte, c.humans, c.name]);
    assert.equal(r.display.fte, c.agent_fte.mid.toLocaleString('en-US'));
  }
  for (const [order, value] of [['total', r => r.fte.mid], ['per100', r => r.per100.mid]]) {
    const list = w.COMPANIES[order];
    assert.equal(list.length, agents.companies.length);
    list.forEach((r, i) => assert.ok(!i || value(list[i - 1]) >= value(r), order + ' runs largest first at ' + r.id));
    assert.deepEqual(list.filter(r => r.rank).map(r => r.rank), agents.companies.filter(c => c.ranked).map((c, i) => i + 1), order + ' ranks');
    for (const r of list) assert.equal(r.rank === null, !!r.reason, r.id + ' has a rank or a reason');
  }
  const src = readText('companies/ranking.js');
  for (const c of agents.companies) for (const n of [c.agent_fte.mid, c.humans]) if (n >= 150) assert.ok(!src.includes(String(n)) && !src.includes(n.toLocaleString('en-US')), c.id + ' figure typed in the chart');
});

test('company PNGs exist at both sizes and carry pixels only', () => {
  for (const name of ['total', 'per-100']) for (const [w, h] of [[1200, 1500], [2400, 3000]]) {
    const d = fs.readFileSync(new URL(`companies/png/ranking-${name}-${w}x${h}.png`, root));
    assert.deepEqual([d.readUInt32BE(16), d.readUInt32BE(20)], [w, h]);
    for (let i = 8; i < d.length; i += 12 + d.readUInt32BE(i)) assert.ok(['IHDR', 'IDAT', 'IEND'].includes(d.toString('latin1', i + 4, i + 8)));
  }
});

test('both company charts say log scale and name their order', () => {
  const src = readText('companies/ranking.js');
  for (const s of ["'AI employees, log scale'", "'AI employees per 100 staff, log scale'"]) assert.ok(src.includes(s), s);
  for (const [f, mode] of [['total', 'total'], ['per-100', 'per100']]) assert.ok(readText(`companies/ranking-${f}.html`).includes(`window.MODE='${mode}'`), f);
});

test('README company tables match agents.json', () => {
  const t = readmeTables(agents);
  assert.ok(README.includes(t.ranked) && README.includes(t.unranked));
  for (const c of agents.companies) {
    const line = README.split('\n').find(l => l.startsWith('|') && l.includes('| ' + c.name + ' |')), f = c.agent_fte, n = x => x.toLocaleString('en-US');
    assert.ok(line && line.includes(`| ${n(f.mid)} | ${n(f.low)} to ${n(f.high)} | ${n(c.humans)} |`), c.id);
  }
});

test('README opens with companies in total, links the per 100 chart, then countries', () => {
  const at = s => { const i = README.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('<img src="companies/png/ranking-total-1200x1500.png"') < at('countries/png/winner/ranking-total-1200x1500.png'));
  assert.ok(at('href="companies/png/ranking-per-100-2400x3000.png"') < at('\n## Companies'));
  assert.ok(README.match(/<img src="companies[^>]*alt="([^"]*)"/)[1].includes('by number of AI employees'));
  assert.ok(at('\n## Companies') < at('\n## Countries'));
  for (const m of README.matchAll(/(?:href|src)="([^"#]+)"|\]\((?!https?:)([^)#]+)/g)) assert.ok(fs.existsSync(new URL(m[1] || m[2], root)), 'dead link ' + (m[1] || m[2]));
});

test('README country figures match the country data', () => {
  const d = readJ('countries/data/countries-eeh.json'), M = x => (x / 1e6).toFixed(1) + 'M';
  const c = id => d.countries.find(x => x.iso3 === id), h = d.headline.sum24;
  const lines = README.split('\n').filter(l => /^\| \d+ \| .* \| [\d.]+[kM] \|/.test(l));
  assert.equal(lines.length, 10);
  lines.forEach((l, i) => {
    const r = c(d.order.rank24[i]), v = r.display;
    assert.equal(l, `| ${i + 1} | ${r.name} | ${v.eeh_mid} | ${v.eeh_low} to ${v.eeh_high} | ${v.per100} |`);
  });
  assert.ok(README.includes(`**${(h.mid / 1e6).toFixed(1)} million AI employees** (low ${M(h.low)}, high ${M(h.high)})`));
  const q4 = d.scenarios.t_q4.per_country, sum = d.order.rank24.reduce((s, i) => s + q4[i].eeh, 0);
  assert.ok(README.includes(`On the newer Q4 rates the 24 add up to ${M(sum)} and the US has ${M(q4.USA.eeh)}.`));
  assert.ok(README.includes('| Per 100 full time workers |'));
});

test('company method 1.3.0: the pull request hours are ours, stated as such, scans keep their own', () => {
  const doc = readText('docs/METHOD-companies.md');
  assert.equal(agents.meta.method_version, COMPANY_METHOD);
  assert.ok(doc.includes(COMPANY_METHOD) && README.includes('company figures ' + COMPANY_METHOD));
  assert.equal(PR_MID, +(250000 / (100 * 365)).toFixed(2));
  assert.deepEqual([params.artifacts.commits.hours.mid, params.artifacts.prs_merged.hours.mid, params.artifacts.prs_merged.hours.high], [4.163, 20.865, 27.821]);
  assert.ok(doc.includes('- ' + PR_NOTE + '\n') && agents.meta.rules.includes(PR_NOTE));
  const tickets = readJ('core/baselines.json').claims.find(b => b.id === 'ops.tickets_per_day');
  assert.ok(tickets.confidence === 'illustrative' && /assumption/.test(tickets.sample));
});

test('the method doc lists every company with its band, the left out list and the changelog match the data', () => {
  const doc = readText('docs/METHOD-companies.md'), n = x => x.toLocaleString('en-US'), log = doc.slice(doc.indexOf('**1.3.0, 31 Dec 2026.**'), doc.indexOf('**1.2.0, 31 Dec 2026.**'));
  const ranks = Object.fromEntries(rows(agents).map(r => [r.name.replace(/ \(.*/, ''), r.rank]));
  for (const l of log.split('\n').filter(l => /^\| [A-Z]/.test(l) && !l.startsWith('| Company'))) {
    const [, name, , after] = l.split('|').map(x => x.trim()), c = agents.companies.find(x => x.name.startsWith(name)), f = c.agent_fte;
    if (!after.startsWith('same')) assert.ok(after.startsWith(`${n(f.low)} / ${n(f.mid)} / ${n(f.high)}`), name);
    assert.ok(after.endsWith(ranks[name] ? 'rank ' + ranks[name] : 'no rank'), name + ' rank');
  }
  for (const d of input.dropped) assert.ok(doc.includes('| ' + d.replace(/ \(.*/, '') + ' |'), d);
});

test('the image keeps every ranked row and says how many are left out', () => {
  const k = agents.companies.filter(c => c.ranked).length;
  assert.ok(k <= IMAGE_ROWS, 'the ranked rows no longer fit');
  assert.ok(readText('companies/ranking.js').includes('more without a rank are in the README'));
});
