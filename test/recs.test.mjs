// Raise your number tests, Employee Equivalent Headcount
// GenAI Circle recommendations in web/data/recs.json and their rendering in web/recs.js.
// A rec may claim a desk only when it moves that desk's counted output. Agent hours, sessions and subagent runs are never
// a target. Scan coverage fixes come first. Every external capability claim has a primary source and a retrieved date,
// and every "counts" sentence is backed by the scanner rule it names (checked at the bottom against cli/classify.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compute } from '../core/ee.js';
import { findGaps, sweepCopy } from '../core/gaps.js';
import { recsForRole, rankRecs, recBlockHtml, raiseHtml, signalOf, coverageFor, movesDesk, EFFORTS, MAX_PER_DESK, TOP_N } from '../web/recs.js';
import { classifyTool, classifyWrite, classifyShell } from '../cli/classify.js';
import { COPY, BRAND } from '../web/copy.js';
import { existsSync as __exists } from 'node:fs';
// The maintainer's own scan (schema/examples/david-real.json) powers the live demo but is not published here.
// Without it, tests that only need a busy profile use solo-builder and tests pinned to his numbers skip.
const HAS_REAL = __exists(new URL('../schema/examples/david-real.json', import.meta.url));
const REAL = HAS_REAL ? 'david-real' : 'solo-builder';

const root = new URL('..', import.meta.url);
const read = p => JSON.parse(fs.readFileSync(new URL(p, root), 'utf8'));
const params = read('core/params.json');
const baselines = read('core/baselines.json');
const ref = read('core/reference-org.json');
import { mergeCommands } from '../web/command.js';
const data = read('web/data/recs.json');
const ex = n => read('schema/examples/' + n + '.json');
const gapsFor = p => findGaps(p, compute(p, params, baselines), ref, { params });
const ROLE_IDS = new Set(ref.roles.map(r => r.id));
const COUNTER = Object.fromEntries(ref.roles.map(r => [r.id, r.counter]));
const roleOf = id => ({ id, suggestion: { raises: COUNTER[id] } });

test('every rec has an id, a plain title, valid roles, effort, how-to and a public https link', () => {
  assert.ok(data.recs.length >= 15, 'shipped set ' + data.recs.length);
  assert.equal(new Set(data.recs.map(r => r.id)).size, data.recs.length, 'unique ids');
  for (const r of data.recs) {
    assert.match(r.id, /^[a-z0-9-]+$/, r.id);
    assert.ok(r.title && /\.$/.test(r.title) && !/:/.test(r.title), r.id + ' title is one plain sentence');
    assert.ok(r.roles.length > 0, r.id);
    for (const k of r.roles) assert.ok(ROLE_IDS.has(k), r.id + ' role ' + k);
    assert.ok(EFFORTS.includes(r.effort), r.id + ' effort ' + r.effort);
    assert.ok(r.how && r.how.split(/(?<=\.)\s/).length <= 4, r.id + ' how-to is one to four sentences');
    assert.match(r.link, /^https:\/\/[^\s"<>]+$/, r.id + ' link');
    const host = new URL(r.link).hostname;
    assert.ok(!/localhost|127\.0\.0\.1|docs\.google\.com|drive\.google|notion\.so|whatsapp|heyarnoux/.test(host), r.id + ' public link ' + host);
  }
});

test('every external capability claim carries a primary source and a retrieved date', () => {
  for (const r of [...data.recs, ...data.coverage.filter(c => c.link)]) {
    assert.match(r.source, /^https:\/\/[^\s"<>]+$/, r.id + ' source');
    assert.match(r.retrieved, /^20\d\d-\d\d-\d\d$/, r.id + ' retrieved');
    for (const u of r.sources_also || []) assert.match(u, /^https:\/\/[^\s"<>]+$/, r.id + ' extra source');
  }
});

test('recs move artifact counters only and claim a desk only when they move its counter', () => {
  for (const r of data.recs) {
    assert.ok(Array.isArray(r.moves) && r.moves.length > 0, r.id);
    for (const m of r.moves) {
      assert.ok(m.startsWith('artifacts.'), r.id + ' moves ' + m + ', agent inputs are never a target');
      assert.ok(params.artifacts[m.slice(10)], r.id + ' ' + m);
    }
    assert.equal(r.signal, undefined, r.id + ' carries no agent signal');
    for (const k of r.roles) assert.ok(r.moves.includes('artifacts.' + COUNTER[k]), r.id + ' lists ' + k + ' without moving ' + COUNTER[k]);
  }
  assert.ok(!/active hours/.test(data.rule), 'the rule no longer lets hours claim a desk');
  assert.equal(data.signals, undefined, 'no agent input references to rank by');
  const hoursRec = { id: 'x', roles: ['ops_engineer'], moves: ['agents.active_hours'] };
  assert.equal(movesDesk(hoursRec, roleOf('ops_engineer')), false);
});

test('the sequencer rec counts lookups only and says sends stay uncounted', () => {
  const r = data.recs.find(x => x.id === 'prospect-research-mcp');
  assert.deepEqual(r.moves, ['artifacts.prospects_researched']);
  assert.match(r.how, /Run lookups through the tool's MCP so the scanner counts each one\. Emails the sequencer sends on its schedule stay uncounted\.$/);
});

test('no rec claims image MCPs the scanner does not match', () => {
  const raw = JSON.stringify(data);
  assert.ok(!/Nano Banana|Gemini/.test(raw));
});

test('copy rules hold in recs.json and recs.js', () => {
  assert.deepEqual(sweepCopy(data), []);
  assert.deepEqual(sweepCopy(COPY.recs), []);
  const raw = fs.readFileSync(new URL('web/data/recs.json', root), 'utf8') + fs.readFileSync(new URL('web/recs.js', root), 'utf8');
  assert.ok(!raw.includes('\u2014') && !raw.includes(', and'), 'no em dash, no comma before and');
  assert.ok(!/\b(seats?|hir(e|es|ed|ing)|unlock|seamless|landscape|delve|harness|shift|supercharg|game.chang)/i.test(raw.replace(/https?:\/\/\S+/g, '')), 'no banned words');
  assert.ok(!/\b(isn't|is not|not just)\b[^.]*\b(it's|but)\b/i.test(raw), 'no X not Y antithesis');
  assert.ok(!/\/Users\/|\+\d{6,}/.test(raw), 'no local paths or phone numbers');
  assert.ok(!/style="/.test(raw), 'no inline style attribute');
});

test('the lead tells the truth: no promised gain, coverage first, quality checked', () => {
  assert.equal(COPY.recs.title, 'Raise your number');
  assert.match(COPY.recs.lead, /counts only when it ships more of that work/);
  assert.match(COPY.recs.lead, /Check the work/);
  assert.ok(!/\+\s?\d|\bboost|\bguarantee|\bdouble/i.test(JSON.stringify(data) + JSON.stringify(COPY.recs.lead)), 'no stated gain');
  assert.ok(!/active hours|sessions|subagent runs/i.test(JSON.stringify(COPY.recs)), 'no agent input named as a target');
  assert.match(COPY.recs.firstTitle, /merge the scans/);
  assert.equal(data.coverage[0].id, 'merge-machines');
});

test('merge command follows cliPublic', () => {
  const pub = mergeCommands(5, { brand: { cliPublic: true, cli: BRAND.cli }, now: '2026-12-31' });
  assert.deepEqual(pub, [
    BRAND.cli + ' --humans 5 --now 2026-12-31 --days 90 --ledger --out laptop.json',
    BRAND.cli + ' --humans 5 --now 2026-12-31 --days 90 --ledger --out server.json',
    BRAND.cli + ' merge laptop.json server.json --humans 5'
  ]);
  const local = mergeCommands(5, { brand: { cliPublic: false }, now: '2026-12-31' });
  assert.ok(local.every(l => l.startsWith('node cli/index.js ')));
});

for (const name of [REAL, 'solo-builder', 'empty']) {
  test('every desk block lists only recs that move that desk, at most 3, recruiting desks none (' + name + ')', () => {
    const g = gapsFor(ex(name));
    for (const d of [...g.gaps, ...g.not_visible]) {
      const list = recsForRole(d, data);
      assert.ok(list.length <= MAX_PER_DESK, d.id);
      for (const r of list) assert.ok(r.roles.includes(d.id) && r.moves.includes('artifacts.' + d.suggestion.raises), d.id + ' ' + r.id);
      const html = recBlockHtml(list);
      assert.equal((html.match(/class="rc-item"/g) || []).length, list.length, d.id);
      if (d.id === 'recruiter' || d.id === 'candidate_screener') assert.equal(html, '', d.id + ' gets no block');
    }
  });
}

test('desks with a matching rec show it, desks without one show none', () => {
  for (const id of ['newsletter_editor', 'bookkeeper', 'sales_ops', 'ops_engineer', 'qa_engineer']) {
    const list = recsForRole(roleOf(id), data);
    assert.ok(list.length >= 1 && list.length <= 3, id + ' ' + list.length);
  }
  for (const id of ['recruiter', 'candidate_screener', 'support_agent', 'people_ops', 'software_engineer']) assert.equal(recsForRole(roleOf(id), data).length, 0, id);
});

test('raise list: coverage fixes first, then recs ranked by the desks they fill, every one fills an open desk', () => {
  for (const name of [REAL, 'solo-builder', 'empty']) {
    const p = ex(name), g = gapsFor(p);
    const top = rankRecs(p, g, data, ref);
    const cov = top.filter(t => t.kind === 'coverage'), recs = top.filter(t => t.kind === 'rec');
    assert.deepEqual(top.slice(0, cov.length), cov, name + ' coverage leads');
    assert.ok(recs.length <= TOP_N, name);
    const open = [...g.gaps, ...g.not_visible];
    for (const t of recs) {
      assert.ok(t.fills.length > 0, name + ' ' + t.rec.id + ' fills a desk');
      for (const title of t.fills) assert.ok(open.some(o => o.title === title && movesDesk(t.rec, o)), name + ' ' + t.rec.id + ' fills ' + title);
    }
    const w = ref.relevance_weights;
    const fit = t => open.filter(o => movesDesk(t.rec, o)).reduce((s, o) => s + (w[o.relevance] || 0), 0);
    for (let i = 1; i < recs.length; i++) assert.ok(fit(recs[i - 1]) >= fit(recs[i]), name + ' ranked by fit');
    const html = raiseHtml(top, data, { cmd: 'node cli/index.js merge' });
    assert.equal((html.match(/class="rc-top-item/g) || []).length, top.length);
    assert.ok(html.includes('node cli/index.js merge'));
    assert.ok(html.indexOf('rc-first') < html.indexOf('rc-top'), 'the merge fix leads');
    assert.ok(!/style="/.test(html));
    assert.ok(!/active hours|agent sessions|subagent runs/i.test(html.replace(/<[^>]+>/g, ' ')), name + ' never names agent inputs as a target');
    assert.deepEqual(sweepCopy({ html: html.replace(/<[^>]+>/g, ' ') }), []);
  }
});

test('the Codex coverage fix shows only while the scan has no Codex logs', () => {
  const p = ex('empty');
  p.sources = { ...(p.sources || {}), codex: { used: false } };
  assert.deepEqual(coverageFor(p, data).map(c => c.id), ['codex-logs']);
  p.sources.codex = { used: true };
  assert.deepEqual(coverageFor(p, data), []);
  assert.equal(signalOf('sources.codex.used', p, 90, data, ref).ratio, 1);
});

// ---- scanner backing: every sentence that says an action counts is matched by cli/classify.js
const keys = r => (r.arts || []).map(a => a.key);
test('scanner backs the "counts" sentences in recs.json', () => {
  assert.ok(keys(classifyTool('mcp__smartlead__sp_search_contacts', {})).includes('prospects_researched'), 'Smartlead contact search');
  assert.ok(keys(classifyTool('mcp__attio__create-record', {})).includes('crm_updates'), 'Attio create record');
  assert.ok(keys(classifyTool('mcp__gmail__create_draft', {})).includes('emails_sent'), 'Gmail follow-up draft');
  assert.ok(keys(classifyTool('mcp__qonto-mcp__create_client_invoice', {})).includes('invoices'), 'Qonto client invoice');
  assert.ok(keys(classifyTool('mcp__supabase__execute_sql', { query: 'select 1' })).includes('data_queries'), 'Supabase query');
  assert.ok(keys(classifyTool('mcp__supabase__apply_migration', {})).includes('data_queries'), 'Supabase migration');
  assert.ok(keys(classifyTool('Agent', { subagent_type: 'researcher' }, '', 'toolu_1')).includes('research_reports'), 'researcher subagent');
  assert.ok(keys(classifyTool('Agent', { subagent_type: 'scout' }, '', 'toolu_2')).includes('research_reports'), 'scout subagent');
  const lines = n => Array.from({ length: n }, (_, i) => 'line ' + i).join('\n');
  assert.ok(keys(classifyWrite('/w/site/blog/growth-loops.md', 'create', lines(40))).includes('articles'), 'article in a blog folder');
  assert.ok(keys(classifyWrite('/w/site/newsletters/issue-1.md', 'create', lines(20))).includes('newsletters'), 'issue in a newsletters folder');
  assert.ok(keys(classifyWrite('/w/brand/posts/monday.md', 'create', lines(8))).includes('posts'), 'post in a posts folder');
  assert.ok(keys(classifyWrite('/w/brand/visuals/chart.svg', 'create', '<svg/>')).includes('designs'), 'SVG visual');
  assert.ok(keys(classifyWrite('/w/site/pricing.html', 'create', '<p>')).includes('pages_published'), 'new HTML page');
  assert.ok(keys(classifyWrite('/w/q1/deck.html', 'create', '<p>')).includes('decks'), 'HTML deck');
  assert.ok(keys(classifyWrite('/w/q1/slides-launch.html', 'create', '<p>')).includes('decks'), 'HTML slides');
  assert.ok(!keys(classifyWrite('/w/q1/deck.pptx', 'create', '')).length, 'PowerPoint stays uncounted');
  assert.ok(keys(classifyWrite('/w/acme/proposal-acme.md', 'create', lines(60))).includes('proposals'), 'proposal file');
  assert.ok(keys(classifyWrite('/w/tracker/weekly-report.html', 'create', '<p>')).includes('dashboards'), 'weekly report page');
  assert.ok(keys(classifyWrite('/Users/x/Library/LaunchAgents/com.x.brief.plist', 'create', '<plist/>')).includes('automations'), 'launchd schedule');
  assert.ok(keys(classifyShell('crontab /tmp/jobs')).includes('automations'), 'cron schedule');
  assert.ok(keys(classifyWrite('/w/app/test/math.test.js', 'create', "test('a', () => {})\ntest('b', () => {})")).includes('tests_written'), 'test cases');
});
