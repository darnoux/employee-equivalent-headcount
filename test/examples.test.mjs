// First screen tests: the question, the scan button, example org charts computed by the real core.
// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { compute } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { COPY } from '../web/copy.js';
import { heroHtml } from '../web/app.js';
import { towerCubes, towerSvg, teamSvg, cardPlan, exampleCard, exampleUnit, cubesAt } from '../web/examples.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const params = J('core/params.json'), baselines = J('core/baselines.json'), schema = J('schema/profile.schema.json');
const data = J('web/data/examples.json');
// David's own scan is not published in this repo, so its example is left out when the file is absent.
const HAS_REAL = existsSync(join(root, 'schema/examples/david-real.json'));
// A synthetic git-only profile (no agent logs). Since method 1.2.0 it has no EEH, only an unchecked output-only reading.
const GIT_ONLY = { schema: 'eeh.profile/1', generator: { name: 'Employee Equivalent Headcount', by: 'David Arnoux', url: 'https://heyarnoux.com', version: '0.1.0' }, method_version: '1.0.0', window: { from: '2026-09-20', to: '2026-12-19', days: 90 }, humans: 3, sources: { claude_code: { used: false }, codex: { used: false }, git: { used: true, coverage: 1 }, self_report: { used: false } }, agents: { sessions: 0, subagent_runs: 0, active_hours: 0, peak_parallel: 0, output_tokens: 0, tool_calls: 0 }, departments: { product_eng: { skills_count: 2, artifacts: { commits: 500, bugs_fixed: 40, code_lines_surviving: 50000 }, evidence: { commits: 'measured', bugs_fixed: 'inferred', code_lines_surviving: 'measured' } }, marketing: { skills_count: 3 } }, coverage: 1 };
const items = data.examples.filter(ex => ex.profile || existsSync(join(root, ex.src))).map(ex => {
  const profile = ex.profile || J(ex.src);
  return { ex, profile, result: compute(profile, params, baselines) };
});

test('examples.json: the solo founder alone on the first screen, the illustrative two kept off it, each number is what core/ee.js outputs', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  assert.deepEqual(data.examples.map(e => e.title), ['Solo founder', 'Solo builder', 'Programmatic SEO site']);
  assert.deepEqual(data.examples.map(e => e.tag), ['real', 'illustrative', 'illustrative']);
  assert.deepEqual(data.examples.map(e => e.hero !== false), [true, false, false]);
  for (const { ex, profile, result } of items) {
    assert.ok(validate(schema, profile).ok, ex.id + ' validates');
    assert.equal(ex.humans, result.humans, ex.id + ' humans');
    assert.equal(ex.eeh, result.display.eeh, ex.id + ' eeh');
    assert.ok(result.eeh.mid > result.humans, ex.id + ' has agent work');
  }
  assert.deepEqual(items.map(i => [i.result.humans, i.result.display.eeh]), [[1, '16'], [1, '5.4'], [2, '4.7']]);
});

test('examples name no company and no person', () => {
  // what a visitor can read: titles and tags. src paths and the tool's own generator stamp never render.
  const raw = JSON.stringify(data.examples.map(({ src, profile, ...rest }) => ({ ...rest, profile: profile && { ...profile, generator: null } }))).toLowerCase();
  for (const n of ['david', 'arnoux']) assert.ok(!raw.includes(n), n);
  for (const it of items) assert.ok(!/david|arnoux/i.test(exampleCard(it.ex, it.result, 0)), it.ex.id);
});

test('tower: one cube per person at the unit, people cream at the base, agents pink above, stepped', () => {
  for (const [n, people] of [[1, 1], [4, 1], [5, 2], [13, 3], [32, 3], [120, 40]]) {
    const c = towerCubes(n, people);
    assert.equal(c.length, n);
    assert.equal(c.filter(x => !x.agent).length, people);
    const maxPeopleZ = Math.max(...c.filter(x => !x.agent).map(x => x.z)), minAgentZ = Math.min(...c.filter(x => x.agent).map(x => x.z));
    if (n > people) assert.ok(maxPeopleZ <= minAgentZ, n + ': people sit at the base, agents above');
    const t = towerSvg(n, 16, { people });
    assert.equal((t.svg.match(/class="c-p"/g) || []).length, people, n + ' cream cubes drawn');
    assert.equal((t.svg.match(/class="c-a"/g) || []).length, n - people, n + ' pink cubes drawn');
    assert.equal((t.svg.match(/fill="#F7A6C8"/g) || []).length, n - people, 'one pink top face per agent cube');
  }
  assert.equal((teamSvg(3).svg.match(/<polygon/g) || []).length, 9);
  assert.equal(exampleUnit(3, 32), 1);
  assert.equal(exampleUnit(4, 5000), 100);
  assert.equal(cubesAt(4.3, 1), 4);
  assert.equal(cubesAt(0.2, 1), 1);
});

test('hero tower splits people and agents: 1 -> 16 is 1 cream + 15 pink, with a legend. An output-only card shows no EEH figure', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const hero = items.filter(i => i.ex.hero !== false);
  assert.deepEqual(hero.map(i => { const pl = cardPlan(i.result); return [pl.peopleCubes, pl.agentCubes]; }), [[1, 15]]);
  assert.ok(!exampleCard(hero[0].ex, hero[0].result, 0).includes('Output-only'), 'founder card has no output-only note');
  // a git-only card: its big number gives way to words and the unchecked reading sits under it
  const gr = compute(GIT_ONLY, params, baselines), sc = exampleCard({ id: 'git-only', title: 'Git only team', tag: 'illustrative', humans: 3 }, gr, 0);
  assert.equal(gr.display.status, 'output_only');
  assert.ok(sc.includes('Output-only reading ' + gr.display.unchecked_reading + ', unchecked.'), 'git-only card shows its unchecked reading');
  assert.match(sc, /class="ex-n ex-none">No EEH yet<\/span>/, 'no EEH figure in the big pink number');
  assert.ok(!sc.includes('→ EEH'), 'no EEH line for the screen reader either');
  for (const it of hero) {
    const card = exampleCard(it.ex, it.result, 0), pl = cardPlan(it.result);
    assert.equal(+card.match(/data-people="(\d+)"/)[1], pl.peopleCubes);
    assert.equal(+card.match(/data-agents="(\d+)"/)[1], pl.agentCubes);
    const tower = card.match(/class="ex-n[^"]*">[^<]*<\/span>(<svg[\s\S]*?<\/svg>)/)[1];
    assert.equal((tower.match(/class="c-p"/g) || []).length, pl.peopleCubes);
    assert.equal((tower.match(/class="c-a"/g) || []).length, pl.agentCubes);
    assert.ok(card.includes('class="lgs"') && card.includes('<span>people</span>') && card.includes('<span>agents</span>'), 'legend');
  }
});

test('first screen: question, scan button, examples. No scan specific number outside the examples', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const bare = heroHtml([], false);
  const h1 = bare.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  assert.equal(h1.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ''), 'What’s your Employee Equivalent Headcount?');
  assert.match(h1, /<span class="h1-name">Employee Equivalent Headcount\?<svg class="h1-ul"[^>]*aria-hidden="true"/, 'pink name with a hand drawn underline');
  assert.equal((h1.match(/<path /g) || []).length, 1, 'one pen stroke');
  assert.match(bare, /<a class="btn" href="#diy">Estimate yours<\/a>/, 'private mode: no scan to take yet');
  assert.ok(bare.includes('Type rough numbers in. The scanner opens soon.'));
  assert.ok(bare.indexOf('The people on your team plus the full time people your agents add up to.') > bare.indexOf('</h1>'), 'one line under the title');
  COPY.brand.cliPublic = true;
  try {
    const pub = heroHtml([], false);
    assert.match(pub, /<a class="btn" href="#diy">Take the scan<\/a>/);
    assert.ok(pub.includes('Runs on your machine. Nothing leaves it.'));
  } finally { COPY.brand.cliPublic = false; }
  assert.ok(!/\d/.test(bare.replace(/<[^>]+>/g, '')), 'no number in the bare first screen');
  for (const gone of [COPY.hero.people + '<', 'agents worth', 'class="eq', 'Org chart', 'David', 'heyarnoux']) assert.ok(!bare.includes(gone), gone);
  const html = heroHtml(items, false);
  assert.ok(html.indexOf('Estimate yours') < html.indexOf('class="ex"'), 'button sits above the examples');
  assert.equal((html.match(/class="ex"/g) || []).length, 1, 'only the solo founder scan');
  assert.equal((html.match(/class="ex ex-ghost"/g) || []).length, 1, 'one ghost card next to it');
  assert.match(html, /class="exs exs-2 exs-one"/, 'the row knows it holds one example');
  assert.match(html, /<a class="ex ex-ghost" href="#diy">/, 'the ghost card leads to Measure yours');
  assert.ok(html.includes('Your scan goes here'));
  assert.ok(!html.includes('Illustrative'), 'no illustrative card on the first screen');
  assert.ok(/data-ex="0"/.test(html) && !/data-ex="1"/.test(html), 'the card points at its index in the full list');
  for (const it of items.filter(i => i.ex.hero !== false)) {
    const pl = cardPlan(it.result);
    const card = exampleCard(it.ex, it.result, 0);
    assert.ok(card.includes('>' + it.ex.title + '<'));
    assert.ok(card.includes(COPY.examples.line(COPY.examples.humans(it.result.humans), it.result.display.eeh)));
    assert.ok(card.includes('>' + (it.ex.tag === 'real' ? 'Real scan' : 'Illustrative') + '<'));
    assert.equal(+card.match(/data-tower="(\d+)"/)[1], pl.towerCubes);
    assert.equal(+card.match(/data-team="(\d+)"/)[1], pl.teamCubes);
    assert.ok(card.includes('1 cube = 1 person'));
    assert.ok(card.includes('>Employee equivalent<') && card.includes('>Team<'));
    assert.ok(!/style=/.test(card));
    for (const svg of card.match(/<svg xmlns[^>]*>/g)) assert.ok(/ width="\d+"/.test(svg) && / height="\d+"/.test(svg));
  }
});
