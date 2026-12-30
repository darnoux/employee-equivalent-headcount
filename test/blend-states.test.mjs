// Blend states and output-only display. Employee Equivalent Headcount by David Arnoux · heyarnoux.com
// Blend states, mixed departments, measured-only ranking, output-only display in every place a number shows,
// one headcount per company across the data files, company logos, and no author name while BRAND.showAuthor is false.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compute } from '../core/ee.js';
import { headLines, rankingLine } from '../cli/index.js';
import { heroBlock } from '../cli/report.js';
import { exampleCard } from '../web/examples.js';
import { agentsHtml, logoHtml } from '../web/agents.js';
import { COPY, BRAND } from '../web/copy.js';
import { existsSync as __exists } from 'node:fs';
// David's own scan (schema/examples/david-real.json) powers the live demo but is not published here.
// Without it, tests that only need a busy profile use solo-builder and tests pinned to his numbers skip.
const HAS_REAL = __exists(new URL('../schema/examples/david-real.json', import.meta.url));
const REAL = HAS_REAL ? 'david-real' : 'solo-builder';

const root = new URL('..', import.meta.url);
const read = p => JSON.parse(fs.readFileSync(new URL(p, root), 'utf8'));
const params = read('core/params.json');
const baselines = read('core/baselines.json');
const ref = read('core/reference-org.json');
const SQRT5 = Math.sqrt(params.blend.disagreement_ratio);
const base = deps => ({ schema: 'eeh.profile/1', window: { days: 90 }, humans: 1, departments: deps });
const run = (p, o) => compute(p, params, baselines, o);

// ---------- the four blend states, plus none
// A synthetic git-only profile (no agent logs). Since method 1.2.0 it has no EEH, only an unchecked output-only reading.
const GIT_ONLY = { schema: 'eeh.profile/1', generator: { name: 'Employee Equivalent Headcount', by: 'David Arnoux', url: 'https://heyarnoux.com', version: '0.1.0' }, method_version: '1.0.0', window: { from: '2026-09-20', to: '2026-12-19', days: 90 }, humans: 3, sources: { claude_code: { used: false }, codex: { used: false }, git: { used: true, coverage: 1 }, self_report: { used: false } }, agents: { sessions: 0, subagent_runs: 0, active_hours: 0, peak_parallel: 0, output_tokens: 0, tool_calls: 0 }, departments: { product_eng: { skills_count: 2, artifacts: { commits: 500, bugs_fixed: 40, code_lines_surviving: 50000 }, evidence: { commits: 'measured', bugs_fixed: 'inferred', code_lines_surviving: 'measured' } }, marketing: { skills_count: 3 } }, coverage: 1 };

test('blend: geometric mean when A and B agree within 5x', () => {
  const d = run(base({ product_eng: { active_hours: 200, artifacts: { code_lines_surviving: 20000 }, evidence: { code_lines_surviving: 'measured' } } })).departments.product_eng;
  if (d.blend === 'geometric_mean') assert.ok(Math.abs(d.ee.mid - Math.sqrt(d.A.mid * d.B.mid)) < 1e-9);
  // force agreement: scale hours until the ratio sits under 5
  let hours = 1, dep;
  for (; hours < 1e5; hours *= 1.5) {
    dep = run(base({ product_eng: { active_hours: hours, artifacts: { code_lines_surviving: 20000 }, evidence: { code_lines_surviving: 'measured' } } })).departments.product_eng;
    if (dep.blend === 'geometric_mean') break;
  }
  assert.equal(dep.blend, 'geometric_mean');
  assert.ok(Math.abs(dep.ee.mid - Math.sqrt(dep.A.mid * dep.B.mid)) < 1e-9);
  assert.equal(dep.confidence, 'medium');
});

test('blend: capped at the lower mid x sqrt(5) when A and B differ by more than 5x', () => {
  const dep = run(base({ product_eng: { active_hours: 1, artifacts: { code_lines_surviving: 200000 }, evidence: { code_lines_surviving: 'measured' } } })).departments.product_eng;
  assert.equal(dep.blend, 'capped_geometric_mean');
  assert.ok(Math.abs(dep.ee.mid - Math.min(dep.A.mid, dep.B.mid) * SQRT5) < 1e-9);
  assert.equal(dep.confidence, 'low');
});

test('blend: output only adds 0 and reports the output as an unchecked reading', () => {
  const r = run(base({ product_eng: { artifacts: { code_lines_surviving: 20000 } } }));
  const dep = r.departments.product_eng;
  assert.equal(dep.blend, 'output_only');
  assert.deepEqual(dep.ee, { low: 0, mid: 0, high: 0 });
  assert.ok(dep.unchecked.mid > 0);
  assert.equal(r.display.status, 'output_only');
  assert.equal(r.eeh.mid, 1, 'EEH is the human only');
});

test('blend: time only takes B as it is', () => {
  const dep = run(base({ product_eng: { active_hours: 50 } })).departments.product_eng;
  assert.equal(dep.blend, 'time_only');
  assert.deepEqual(dep.ee, { low: dep.B.low, mid: dep.B.mid, high: dep.B.high });
});

test('blend: neither estimator gives 0 and status none', () => {
  const r = run(base({ product_eng: {} }));
  assert.equal(r.departments.product_eng.blend, 'none');
  assert.equal(r.display.status, 'none');
});

// ---------- mixed departments
test('mixed: a checked department counts, an output-only one stays outside EEH on its own line', () => {
  const p = base({
    product_eng: { active_hours: 100, artifacts: { code_lines_surviving: 10000 }, evidence: { code_lines_surviving: 'measured' } },
    marketing: { artifacts: { pages_published: 20 }, evidence: { pages_published: 'measured' } }
  });
  const r = run(p);
  assert.equal(r.display.status, 'eeh');
  assert.equal(r.departments.marketing.blend, 'output_only');
  assert.ok(Math.abs(r.agent_ee.mid - r.departments.product_eng.ee.mid) < 1e-9, 'only the checked department adds');
  assert.ok(r.display.unchecked && r.output_unchecked.mid > 0);
  const lines = headLines(r, 1, 90);
  assert.match(lines[0], /^ {2}EEH /);
  assert.match(lines[2], /output-only reading of /);
  assert.ok(r.flags.some(f => f.code === 'output_unchecked' && f.department === 'marketing'));
  // removing the checked department's agent time can only lower EEH
  const q = JSON.parse(JSON.stringify(p));
  delete q.departments.product_eng.active_hours;
  assert.ok(run(q).eeh.mid <= r.eeh.mid);
});

// ---------- measured-only ranking
test('measured-only ranking drops self reported inputs and never ranks output-only scans', () => {
  const p = base({ product_eng: { active_hours: 100, artifacts: { code_lines_surviving: 10000 }, evidence: { code_lines_surviving: 'measured', active_hours: 'measured' } },
    marketing: { active_hours: 40, artifacts: { posts: 30 }, evidence: { posts: 'self_reported', active_hours: 'self_reported' } } });
  const all = run(p), ranked = run(p, { measuredOnly: true });
  assert.ok(ranked.eeh.mid < all.eeh.mid, 'self reported work leaves the ranking number');
  assert.equal(ranked.departments.marketing.ee.mid, 0);
  assert.match(rankingLine(all, ranked), /^ {2}Ranking number \(measured inputs only\): EEH /);
  const oo = base({ product_eng: { artifacts: { code_lines_surviving: 20000 } } });
  assert.equal(rankingLine(run(oo), run(oo, { measuredOnly: true })), '  Ranking number: none. The rankings take EEH only.');
});

// ---------- output-only display: CLI, report, example card
test('output-only status prints one reading and no contradicting EEH line anywhere', () => {
  const r = run(GIT_ONLY), ranked = run(GIT_ONLY, { measuredOnly: true });
  assert.equal(r.display.status, 'output_only');
  const cli = [...headLines(r, 3, 90), rankingLine(r, ranked)].join('\n');
  assert.match(cli, new RegExp('No EEH yet\\. Output-only reading ' + r.display.unchecked_reading + ', range '));
  assert.equal((cli.match(/Output-only reading/gi) || []).length, 1, 'one reading only');
  assert.ok(!/\bEEH \d/.test(cli), 'no EEH figure: ' + cli);
  const rep = heroBlock(r, ranked).replace(/<[^>]+>/g, ' ');
  assert.match(rep, /No EEH yet/);
  assert.ok(!/\bEEH \d|ranking number \d/i.test(rep), rep);
  const card = exampleCard({ title: 'Git only team', tag: 'illustrative' }, r, 0);
  assert.match(card, /<span class="ex-n ex-none">No EEH yet<\/span>/);
  assert.ok(!/class="ex-n[^"]*">\d/.test(card), 'no figure in the big pink number');
});

test('the compare table labels an output-only row as the unchecked output reading', () => {
  const src = fs.readFileSync(new URL('web/app.js', root), 'utf8');
  assert.match(src, /const shown = d\.unchecked \? fmt\(d\.unchecked\.mid\) : d\.display\.mid;/);
  assert.match(src, /<td class="n">\$\{h\(shown\)\}/);
  assert.equal(COPY.compare.uncheckedLabel, 'Unchecked output reading');
});

// ---------- company data: one headcount per company, bands hold, logos exist
const agents = read('web/data/agents.json'), companies = read('web/data/companies.json'), research = read('docs/research/agents-famous.json');
const SAME = { google: 'alphabet' };
test('one headcount per company across agents.json, companies.json and the research file', () => {
  for (const c of agents.companies) {
    const m = companies.companies.find(x => x.id === (SAME[c.id] || c.id));
    if (m) assert.equal(m.headcount.value, c.humans, c.id + ' agents.json vs companies.json');
    const rr = research.companies.find(x => (x.company || '').split(' ')[0].toLowerCase() === c.name.split(' ')[0].toLowerCase());
    if (rr) assert.equal(rr.humans, c.humans, c.id + ' agents.json vs docs/research/agents-famous.json');
  }
  const oa = companies.companies.find(x => x.id === 'openai');
  assert.equal(oa.headcount.value, 4500);
  assert.equal(oa.headcount.high, null, 'no tracker range that shows another headcount');
  assert.ok(oa.headcount.src.some(u => /bloomberg|fortune/.test(u)), 'cites the FT report');
  const md = fs.readFileSync(new URL('docs/research/agents-famous.md', root), 'utf8');
  assert.match(md, /\| Google \| 204,757 \|/);
  assert.match(md, /\| OpenAI \| 4,500 \|/);
});

test('every company mid sits inside its band, Klarna included', () => {
  for (const c of agents.companies) assert.ok(c.agent_fte.low <= c.agent_fte.mid && c.agent_fte.mid <= c.agent_fte.high, c.id);
  const k = agents.companies.find(c => c.id === 'klarna').agent_fte;
  assert.ok(k.low <= k.mid && k.mid <= k.high);
});

test('high_min_measured_share is marked unused since 1.2.0', () => {
  assert.match(params.confidence.high_min_measured_share_note, /^Unused since 1\.2\.0/);
});

test('company cards: local logo files or a plain wordmark, the notice and the unchecked line', () => {
  const html = agentsHtml(agents);
  for (const c of agents.companies) {
    if (c.logo) {
      assert.match(c.logo, /^img\/logos\/[a-z0-9-]+\.svg$/);
      const svg = fs.readFileSync(new URL('web/' + c.logo, root), 'utf8');
      assert.match(svg, /^<svg [^>]*viewBox="0 0 24 24"/);
      assert.ok(!/<script|href=|style=/.test(svg), c.id + ' logo is plain');
      assert.ok(html.includes('src="' + c.logo + '"'), c.id);
    } else assert.ok(logoHtml(c).includes('class="ag-name ag-word"'), c.id + ' wordmark');
  }
  assert.ok(html.includes('Logos belong to their owners. No affiliation.'));
  assert.ok(html.includes('No logs were scanned, so by our own rules these are unchecked readings.'));
  assert.ok(html.includes('Our guesses of Employee Equivalent Headcount at well-known companies'));
  assert.ok(!/>x\d/.test(html), 'no x10 label');
  assert.ok(!/https?:\/\/(?!www\.|[a-z0-9.-]+\/)/.test(html.match(/src="[^"]*"/g).join(' ')), 'no remote image');
  assert.ok(!html.match(/src="[^"]*"/g).some(s => /^src="https?:/.test(s)), 'no hotlinked logo');
});

// ---------- no author while BRAND.showAuthor is false: mount the gaps section on a tiny DOM and read everything it renders
function fakeDom() {
  class Node {
    constructor(tag) { this.tag = tag; this.attrs = {}; this.kids = []; this.html = ''; this.className = ''; this.listeners = {}; this.classList = { add: (...c) => { this.className = (this.className + ' ' + c.join(' ')).trim(); } }; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    addEventListener(k, f) { this.listeners[k] = f; }
    append(...n) { for (const x of n) this.kids.push(x); }
    replaceChildren() { this.kids = []; this.html = ''; }
    set innerHTML(v) { this.html = String(v); this.kids = []; }
    get innerHTML() { return this.html; }
    get firstElementChild() { const n = new Node('raw'); n.html = this.html; return n; }
    set selected(v) { this.attrs.selected = v; }
    get nodeType() { return 1; }
    text() { return Object.values(this.attrs).join(' ') + ' ' + this.html + ' ' + this.kids.map(k => (typeof k === 'string' ? k : k.text())).join(' '); }
  }
  class Text { constructor(t) { this.t = t; } get nodeType() { return 3; } text() { return this.t; } }
  const doc = { createElement: t => new Node(t), createElementNS: (ns, t) => new Node(t), createTextNode: t => new Text(t), getElementById: () => null, adoptedStyleSheets: [], body: new Node('body') };
  Node.prototype.append = function (...n) { for (const x of n) this.kids.push(typeof x === 'string' ? new Text(x) : x); };
  return { doc, Node };
}

test('BRAND.showAuthor false: the mounted gaps section and the raise list carry no author name', async () => {
  assert.equal(BRAND.showAuthor, false);
  const { doc, Node } = fakeDom();
  const store = {};
  globalThis.document = doc;
  globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  globalThis.CSSStyleSheet = class { replaceSync() {} };
  try {
    const { mount } = await import('../web/gaps.js');
    for (const name of [REAL, 'empty', 'solo-builder']) {
      const profile = read('schema/examples/' + name + '.json');
      const el = new Node('section'), raiseEl = new Node('section');
      await mount(el, run(profile), profile, { ref, params, recs: read('web/data/recs.json'), raiseEl });
      const all = el.text() + ' ' + raiseEl.text();
      assert.ok(all.length > 2000, name + ' rendered');
      assert.ok(!/David|Arnoux|heyarnoux|his own/i.test(all), name + ': ' + (all.match(/.{40}(David|Arnoux|heyarnoux|his own).{40}/i) || [''])[0]);
      assert.ok(all.includes('The reference mix is our opinion. No survey backs it.'));
      assert.ok(all.includes(BRAND.credit));
    }
  } finally { delete globalThis.document; delete globalThis.localStorage; delete globalThis.CSSStyleSheet; }
  assert.equal(ref.copy.credit, undefined, 'the raw credit key is gone from reference-org.json');
  for (const a of Object.values(ref.archetypes)) assert.ok(!/David|Arnoux|his own/.test(a.mix_note || ''), a.label);
});

test('empty desk copy: no signal, thin rate and the uplift caveat', () => {
  assert.equal(ref.copy.no_signal, 'No {title} work found in the {days} days scanned.');
  assert.match(ref.copy.thin, /about \{rate\} a month/);
  assert.match(ref.copy.uplift, /It reaches EEH only where agent time is scanned in that department\.$/);
});
