// Empty desks finder tests, Employee Equivalent Headcount by David Arnoux · heyarnoux.com
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compute, DEPARTMENTS } from '../core/ee.js';
import { findGaps, sweepCopy, STATUSES } from '../core/gaps.js';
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
const ex = n => read('schema/examples/' + n + '.json');
const run = (p, o = {}) => findGaps(p, compute(p, params, baselines), ref, { params, ...o });

/** A profile where every role runs at its assumed volume. */
function fullProfile() {
  const p = ex('empty');
  p.archetype = 'saas_startup';
  p.departments = {};
  const days = p.window.days;
  for (const r of ref.roles) {
    const d = (p.departments[r.department] = p.departments[r.department] || { active_hours: 50, artifacts: {}, evidence: {} });
    d.artifacts[r.counter] = Math.ceil(r.assumed_volume.per_month * days / 30);
    d.evidence[r.counter] = 'measured';
  }
  p.departments.marketing.artifacts.programmatic_templates = 2;
  return p;
}

test('reference org has about 25 roles over the five departments with unique ids', () => {
  assert.ok(ref.roles.length >= 22 && ref.roles.length <= 30);
  assert.equal(new Set(ref.roles.map(r => r.id)).size, ref.roles.length);
  for (const d of DEPARTMENTS.filter(d => d !== 'unclassified')) assert.ok(ref.roles.some(r => r.department === d), d);
});

test('every role uses real artifact keys and every artifact key with hours belongs to exactly one role', () => {
  for (const r of ref.roles) {
    assert.ok(r.proves.length > 0, r.id);
    assert.ok(r.proves.includes(r.counter), r.id);
    for (const k of r.proves) assert.ok(params.artifacts[k], r.id + ' ' + k);
    assert.ok(r.suggestion.name && r.suggestion.does && r.suggestion.inputs.length, r.id);
    assert.ok(r.assumed_volume.per_month > 0, r.id);
  }
  for (const [k, a] of Object.entries(params.artifacts)) {
    if (a.modifier || (a.hours && a.hours.mid === 0)) continue;
    assert.equal(ref.roles.filter(r => r.proves.includes(k)).length, 1, k);
  }
});

test('every archetype rates every role and its mix sums to 1', () => {
  for (const [id, a] of Object.entries(ref.archetypes)) {
    for (const r of ref.roles) assert.ok(['core', 'useful', 'optional'].includes(a.relevance[r.id]), id + ' ' + r.id);
    const s = Object.values(a.mix).reduce((x, y) => x + y, 0);
    assert.ok(Math.abs(s - 1) < 1e-9, id + ' mix ' + s);
    assert.equal(a.mix_basis, 'opinion');
  }
});

test('banned word sweep over reference-org.json is clean', () => {
  assert.deepEqual(sweepCopy(ref), []);
  const raw = fs.readFileSync(new URL('core/reference-org.json', root), 'utf8');
  assert.ok(!/hire/i.test(raw), 'no "hire" anywhere');
  assert.ok(!/seat/i.test(raw), 'no "seat" anywhere');
});

test('the sweep catches the words we ban', () => {
  for (const bad of ['hire an agent', 'one GTM seat', 'unlock growth', 'works seamlessly', 'x \u2014 y', 'a, b, and c'])
    assert.ok(sweepCopy({ s: bad }).length > 0, bad);
});

const TOOL_ONLY = Object.keys(ref.tool_only_keys);
const hiddenRoles = ref.roles.filter(r => r.proves.every(k => TOOL_ONLY.includes(k))).map(r => r.id);

test('empty profile: every role is no_signal or not_visible and the reason says so', () => {
  const g = run(ex('empty'));
  assert.equal(g.roles.length, ref.roles.length);
  for (const r of g.roles) {
    assert.equal(r.hypothesis, true);
    if (hiddenRoles.includes(r.id)) {
      assert.equal(r.status, 'not_visible', r.id);
      assert.match(r.reason, /^The scanner only sees /);
      assert.equal(r.uplift, null, r.id);
      continue;
    }
    assert.equal(r.status, 'no_signal', r.id);
    assert.match(r.reason, /^No .+ work found in the 90 days scanned\.$/);
    assert.ok(r.uplift && r.uplift.mid > 0, r.id);
  }
  assert.equal(g.counts.no_signal, ref.roles.length - hiddenRoles.length);
  assert.equal(g.counts.not_visible, hiddenRoles.length);
  assert.equal(g.top.length, 3);
});

test('tool only roles: lead researcher, support agent and candidate screener stay out of the ranking', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  assert.deepEqual(hiddenRoles.sort(), ['candidate_screener', 'lead_researcher', 'support_agent']);
  for (const n of ['empty', REAL]) {
    const g = run(ex(n));
    for (const id of hiddenRoles) {
      assert.ok(!g.gaps.some(x => x.id === id), n + ' ' + id + ' is ranked');
      assert.ok(g.not_visible.some(x => x.id === id), n + ' ' + id + ' missing from not_visible');
    }
    const sum = g.top.reduce((s, x) => s + x.uplift.mid, 0);
    assert.ok(Math.abs(g.uplift_total.mid - sum) < 1e-12, 'uplift total counts the top 3 only');
  }
});

test('a tool only role with real signal is judged on its volume', () => {
  const p = ex('empty');
  p.departments.ops_finance = { active_hours: 10, artifacts: { tickets_resolved: 400 }, evidence: { tickets_resolved: 'measured' } };
  const r = run(p).roles.find(x => x.id === 'support_agent');
  assert.equal(r.status, 'covered');
  p.departments.ops_finance.artifacts.tickets_resolved = 2;
  const t = run(p).roles.find(x => x.id === 'support_agent');
  assert.equal(t.status, 'thin');
  assert.ok(t.uplift.mid > 0);
});

test('full profile: every role covered, no gaps', () => {
  const g = run(fullProfile());
  for (const r of g.roles) assert.equal(r.status, 'covered', r.id + ' ' + r.reason);
  assert.equal(g.gaps.length, 0);
  assert.equal(g.top.length, 0);
});

test('statuses are from the enum and results are deterministic', () => {
  const p = ex(REAL);
  const a = run(p), b = run(p);
  assert.deepEqual(a, b);
  for (const r of a.roles) assert.ok(STATUSES.includes(r.status));
});

test('david-real: known gaps and covered roles', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const g = run(ex(REAL), { archetype: 'solo_builder' });
  const by = Object.fromEntries(g.roles.map(r => [r.id, r]));
  // The real scan now counts code, pages, posts, newsletters, long-form articles and automations.
  for (const id of ['software_engineer', 'web_designer', 'social_media_manager', 'newsletter_editor', 'content_writer', 'ops_engineer'])
    assert.equal(by[id].status, 'covered', id + ' ' + by[id].reason);
  for (const id of ['social_media_manager', 'newsletter_editor', 'content_writer', 'ops_engineer'])
    assert.ok(!g.gaps.some(x => x.id === id), id + ' is no longer an empty desk');
  assert.equal(by.recruiter.relevance, 'optional');
  assert.ok(!g.gaps.some(x => x.relevance === 'optional'), 'optional roles stay out of the gap list');
  for (const x of g.gaps) assert.ok(['thin', 'no_signal'].includes(x.status), x.id);
  for (let k = 1; k < g.gaps.length; k++) assert.equal(g.gaps[k].rank, g.gaps[k - 1].rank + 1);
  assert.equal(g.top.length, 3);
});

/** david-real with one social post, so the social media desk is thin. */
function thinSocial() {
  const p = ex(REAL);
  p.departments.marketing.artifacts.posts = 1;
  return p;
}

test('thin uses the counter volume and only the missing part adds uplift', { skip: !HAS_REAL && 'needs schema/examples/david-real.json' }, () => {
  const p = thinSocial();
  const g = run(p);
  const social = g.roles.find(r => r.id === 'social_media_manager');
  assert.equal(social.status, 'thin');
  assert.match(social.reason, /1 social post in 80 days/);
  const target = 8 * 80 / 30, have = 1;
  const expect = (target - have) * params.artifacts.posts.hours.mid / (params.fte_hours_year.value * 80 / 365);
  assert.ok(Math.abs(social.uplift.mid - expect) < 1e-9);
});

test('editing the assumed volume changes uplift and can flip status', () => {
  const p = thinSocial();
  const base = run(p).roles.find(r => r.id === 'social_media_manager');
  const more = run(p, { volumes: { social_media_manager: 16 } }).roles.find(r => r.id === 'social_media_manager');
  assert.ok(more.uplift.mid > base.uplift.mid);
  assert.equal(more.assumed_volume.edited, true);
  const tiny = run(p, { volumes: { social_media_manager: 1 } }).roles.find(r => r.id === 'social_media_manager');
  assert.equal(tiny.status, 'covered');
});

test('marks take a role out of the gap list but keep it in roles', () => {
  const p = ex(REAL);
  const g0 = run(p);
  const first = g0.top[0].id;
  const g1 = run(p, { marks: { [first]: 'human' } });
  assert.ok(!g1.gaps.some(x => x.id === first));
  assert.equal(g1.roles.find(r => r.id === first).mark, 'human');
  assert.equal(g1.counts.marked, 1);
  const g2 = run(p, { marks: { [first]: 'bogus' } });
  assert.ok(g2.gaps.some(x => x.id === first), 'unknown marks are ignored');
});

test('archetype comes from options, then profile, then solo builder', () => {
  const p = ex(REAL);
  assert.equal(run(p).archetype, 'solo_builder');
  assert.equal(run(p, { archetype: 'agency' }).archetype, 'agency');
  assert.equal(run(p, { archetype: 'nope' }).archetype, 'solo_builder');
  const e = ex('empty');
  assert.equal(run(e).archetype, 'solo_builder');
});

test('programmatic pages uplift follows the decay rule', () => {
  const g = run(ex('empty'));
  const seo = g.roles.find(r => r.id === 'seo_specialist');
  const pg = params.programmatic;
  const pages = 200 * 90 / 30, t = 2;
  const full = Math.min(pages, t * pg.full_rate_pages_per_template);
  const units = Math.min(full + (pages - full) * pg.decay_rate, t * pg.cap_page_equivalents_per_template);
  const fte = params.fte_hours_year.value * 90 / 365;
  assert.ok(Math.abs(seo.uplift.mid - units * params.artifacts.programmatic_pages.hours.mid / fte) < 1e-9);
});

test('mix compares department shares with the opinion reference', () => {
  const g = run(ex(REAL));
  assert.equal(g.mix.length, 5);
  const s = g.mix.reduce((x, m) => x + m.yours, 0);
  assert.ok(Math.abs(s - 1) < 1e-9);
  assert.ok(g.mix.every(m => m.basis === 'opinion'));
});

test('no params means no uplift, still statuses', () => {
  const p = ex(REAL);
  const g = findGaps(p, compute(p, params, baselines), ref, {});
  assert.ok(g.roles.every(r => r.uplift === null));
  assert.equal(g.uplift_total, null);
});

test('every generated reason and the output object pass the banned word sweep', () => {
  for (const n of ['empty', 'solo-builder', 'programmatic-10k-pages', REAL]) {
    const g = run(ex(n));
    assert.deepEqual(sweepCopy(g.roles.map(r => [r.reason, r.suggestion])), [], n);
  }
});
