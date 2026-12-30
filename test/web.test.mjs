// Web shell tests: copy register sweep, org chart plan, share card, share link, manual profile, CSP.
// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { compute, DEPARTMENTS } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { check } from '../core/integrity.js';
import { COPY } from '../web/copy.js';
import { orgChart, plan, pickUnit, cubesFor } from '../web/orgchart.js';
import { cardSVG, footer } from '../web/share.js';
import { encodeShare, decodeShare, buildManualProfile, ghostCounts, cardOptions, chartFit, diyHtml, diySteps, mastHtml, footHtml, heroLine, heroHtml } from '../web/app.js';
import { headMeta } from '../web/meta.js';
import { BRAND, SITE_URL } from '../web/copy.js';
import { existsSync as __exists } from 'node:fs';
// David's own scan (schema/examples/david-real.json) powers the live demo but is not published here.
// Without it, tests that only need a busy profile use solo-builder and tests pinned to his numbers skip.
const HAS_REAL = __exists(new URL('../schema/examples/david-real.json', import.meta.url));
const REAL = HAS_REAL ? 'david-real' : 'solo-builder';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const params = J('core/params.json'), baselines = J('core/baselines.json'), schema = J('schema/profile.schema.json');
const david = J('schema/examples/' + REAL + '.json');
const result = compute(david, params, baselines);
const measured = compute(david, params, baselines, { measuredOnly: true });

// every string in the register, with functions called on sample arguments
function strings(obj, out = []) {
  for (const v of Object.values(obj)) {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') { try { const r = v(3, 'a', 'b', 'c', 'd'); if (typeof r === 'string') out.push(r); } catch { /* skip */ } }
    else if (Array.isArray(v)) v.forEach(x => typeof x === 'string' ? out.push(x) : strings(x, out));
    else if (v && typeof v === 'object') strings(v, out);
  }
  return out;
}

test('copy register follows the house writing rules', () => {
  const all = strings(COPY).filter(s => !/^https?:/.test(s));
  assert.ok(all.length > 60);
  const banned = /\b(delve|unlock|unleash|seamless(ly)?|landscape|harness|tapestry|game.changer|supercharge|realm|testament|seats?|hire (an?|the) (agent|tool|software)|shift)\b/i;
  for (const s of all) {
    assert.ok(!s.includes('—') && !s.includes('–'), 'dash in: ' + s);
    assert.ok(!/ - /.test(s), 'spaced hyphen in: ' + s);
    assert.ok(!s.includes(', and'), 'comma before and in: ' + s);
    assert.ok(!banned.test(s), 'banned word in: ' + s);
    assert.ok(!/\bnot just\b/i.test(s) && !/(isn't|is not|it's not)[^.]*, (it's|but)/i.test(s), 'antithesis in: ' + s);
  }
});

// run fn with BRAND.showAuthor set to v, then put it back
function withAuthor(v, fn) { const was = BRAND.showAuthor; BRAND.showAuthor = v; try { return fn(); } finally { BRAND.showAuthor = was; } }

test('copy carries the brand, credit and mark follow showAuthor', () => {
  assert.equal(BRAND.showAuthor, false, 'author branding is off for now');
  assert.equal(COPY.brand.by, 'David Arnoux');
  assert.equal(COPY.brand.site, 'heyarnoux.com');
  assert.equal(COPY.brand.bookUrl, 'https://heyarnoux.com/thegtmos');
  withAuthor(true, () => {
    assert.equal(COPY.brand.credit, 'Employee Equivalent Headcount by David Arnoux · heyarnoux.com');
    assert.equal(BRAND.mark, 'EEH · heyarnoux.com');
  });
  withAuthor(false, () => {
    assert.equal(COPY.brand.credit, 'Employee Equivalent Headcount');
    assert.equal(BRAND.mark, 'EEH');
  });
});

test('showAuthor false: masthead, footer and hero line carry no author', () => {
  // the one link allowed out: the GTM OS book (heyarnoux.com/thegtmos) in the footer, with no name next to it
  for (const html of [mastHtml(false), footHtml(false).split(BRAND.bookUrl).join(''), heroLine(result, 'demo', false)]) {
    assert.ok(!/David|Arnoux|heyarnoux|<img/.test(html), html);
  }
  assert.ok(footHtml(false).includes('href="' + BRAND.bookUrl + '"'), 'footer links the book');
  assert.equal(BRAND.bookUrl, 'https://heyarnoux.com/thegtmos');
  assert.ok(mastHtml(false).includes('href="#diy"'), 'Measure yours stays');
});

test('showAuthor true: byline, site link, headshot footer and book link come back', () => {
  assert.ok(mastHtml(true).includes('by David Arnoux') && mastHtml(true).includes('heyarnoux.com'));
  const f = footHtml(true);
  for (const k of ['img/david-arnoux.png', 'David Arnoux', 'heyarnoux.com', BRAND.bookUrl]) assert.ok(f.includes(k), k);
  assert.match(heroLine(result, 'demo', true), /David’s own scan/);
});

test('index.html head text matches showAuthor', () => {
  const html = readFileSync(join(root, 'web/index.html'), 'utf8');
  const m = headMeta(BRAND.showAuthor);
  assert.ok(html.includes('<title>' + m.title + '</title>'));
  assert.ok(html.includes('og:title" content="' + m.ogTitle + '"'));
  assert.ok(html.includes('og:description" content="' + m.ogDescription + '"'));
  assert.equal(/name="author"/.test(html), !!m.author);
  // the page's own address (docs.heyarnoux.com/eeh/) is allowed, a name or a byline is not
  if (!BRAND.showAuthor) assert.ok(!/Arnoux|heyarnoux/.test(html.split('https://docs.heyarnoux.com/eeh/').join('')), 'no author in index.html');
});

test('cube unit keeps the chart at 60 cubes or fewer', () => {
  assert.equal(pickUnit([1, 9, 2]), 1);
  assert.equal(pickUnit([1, 70]), 10);
  assert.equal(pickUnit([5, 400, 300]), 100);
  assert.equal(pickUnit([2000, 30000]), 1000);
  assert.deepEqual(cubesFor(0, 1), { n: 0, frac: 1 });
  assert.equal(cubesFor(0.4, 1).n, 1);
  assert.ok(cubesFor(0.4, 1).frac < 1);
  assert.equal(cubesFor(0.01, 1).n, 0);
  const big = { ...result, humans: 40, departments: Object.fromEntries(DEPARTMENTS.map(k => [k, { ...result.departments[k], ee: { low: 100, mid: 300, high: 900 } }])) };
  const pl = plan(big, {});
  const total = pl.humanTopCubes + pl.plates.reduce((a, p) => a + p.agentCubes + p.selfCubes, 0);
  assert.ok(pl.unit >= 10 && total <= 60);
});

test('org chart for the real example draws plates, robots and the unit line', () => {
  const oc = orgChart(result, { measured, gaps: { marketing: 2, sales: 9 } });
  assert.ok(oc.svg.startsWith('<svg'));
  assert.ok(!/style=/.test(oc.svg), 'no inline style attributes, the page runs under CSP');
  assert.ok(oc.svg.includes(COPY.org.unit(oc.unit)));
  assert.ok(oc.svg.includes('Product and Engineering'));
  const sales = oc.plan.plates.find(p => p.key === 'sales');
  assert.equal(sales.ghosts, 3, 'ghost cubes are capped at three per plate');
  const narrow = orgChart(result, { measured, width: 600, perRow: 2, textScale: 1.35 });
  assert.equal(narrow.w, 600);
});

test('self reported work shows as hatched cubes', () => {
  const values = { days: 90, depts: { product_eng: { humans: 2, active_hours: 300, artifacts: { code_lines_surviving: 20000 } }, marketing: { humans: 1, artifacts: { articles: 40 } } } };
  const { profile, humansByDept } = buildManualProfile(values, params, new Date('2026-12-19T12:00:00Z'));
  const r = compute(profile, params, baselines), m = compute(profile, params, baselines, { measuredOnly: true });
  const pl = plan(r, { measured: m, humansByDept });
  const pe = pl.plates.find(p => p.key === 'product_eng');
  assert.equal(pe.agentCubes, 0);
  assert.ok(pe.selfCubes > 0);
  assert.equal(pe.humanCubes, 2);
  assert.equal(pl.humanTopCubes, 0);
});

test('manual profile validates against eeh.profile/1 and is sealed', () => {
  const values = { days: 60, country: 'FRA', depts: { sales: { humans: 1, active_hours: 40, artifacts: { emails_sent: 500, nope: 3 } } } };
  const { profile } = buildManualProfile(values, params, new Date('2026-12-19T12:00:00Z'));
  const v = validate(schema, profile);
  assert.ok(v.ok, v.errors.join('; '));
  assert.ok(check(profile));
  assert.equal(profile.humans, 1);
  assert.equal(profile.window.days, 60);
  assert.equal(profile.departments.sales.evidence.emails_sent, 'self_reported');
  assert.equal(profile.departments.sales.artifacts.nope, undefined);
  assert.ok(compute(profile, params, baselines).flags.some(f => f.code === 'self_reported_inputs'));
});

test('share link round trips the profile and holds numbers only', () => {
  const hd = { product_eng: 2, marketing: 1 };
  const hash = encodeShare(david, hd);
  assert.ok(/^p=[A-Za-z0-9_-]+&hd=[0-9.]+$/.test(hash));
  const back = decodeShare('#' + hash);
  assert.deepEqual(back.profile, david);
  assert.equal(back.humansByDept.product_eng, 2);
  assert.equal(back.humansByDept.sales, 0);
  assert.ok(validate(schema, back.profile).ok);
  assert.equal(decodeShare('#nothing'), null);
});

test('ghost cubes count empty desks from the gap finder', async () => {
  const out = ghostCounts({ gaps: [
    { department: 'marketing', status: 'no_signal', relevance: 'core' },
    { department: 'marketing', status: 'no_signal', relevance: 'optional' },
    { department: 'sales', status: 'thin', relevance: 'core' },
    { department: 'sales', status: 'no_signal', relevance: 'useful', mark: 'human' }
  ] });
  assert.deepEqual(out, { marketing: 1 });
  try {
    const { findGaps } = await import('../core/gaps.js');
    const counts = ghostCounts(findGaps(david, result, J('core/reference-org.json')));
    for (const k of Object.keys(counts)) assert.ok(DEPARTMENTS.includes(k));
  } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
});

test('share card with showAuthor true bakes in the house footer and the credit', () => withAuthor(true, () => {
  const oc = orgChart(result, { measured });
  const assets = { css: '', headshot: 'data:image/png;base64,AA==' };
  for (const size of ['tall', 'wide']) {
    const { W, H, svg } = cardSVG(oc.inner, cardOptions(result, oc, size), assets);
    assert.deepEqual([W, H], size === 'tall' ? [1200, 1500] : [1200, 630]);
    assert.ok(svg.includes('David Arnoux'));
    assert.ok(svg.includes('heyarnoux.com'));
    assert.ok(svg.includes(size === 'tall' ? 'EEH · heyarnoux.com' : 'heyarnoux.com/eeh'));
    assert.ok(svg.includes(assets.headshot));
    assert.ok(svg.includes('save and repost'));
    assert.ok(svg.includes(result.display.eeh));
  }
  // full page drawings from other modules keep their own layout and still get the footer
  const full = cardSVG('<rect width="1200" height="1500" fill="red"/>', { width: 1200, height: 1500, title: 'x' }, assets);
  assert.equal(full.W, 1200);
  assert.ok(full.svg.includes('David Arnoux'));
  assert.ok(footer(1200, 630, 'data:x', 'note').includes('to help your network'));
}));

test('share card with showAuthor false carries no headshot, name or site', () => withAuthor(false, () => {
  const oc = orgChart(result, { measured });
  const assets = { css: '', headshot: 'data:image/png;base64,AA==' };
  for (const size of ['tall', 'wide']) for (const src of ['demo', 'yours', 'manual']) {
    const { svg } = cardSVG(oc.inner, cardOptions(result, oc, size, src), assets);
    assert.ok(!/David|Arnoux|heyarnoux/.test(svg), size + ' ' + src);
    assert.ok(!svg.includes(assets.headshot), 'no headshot');
    assert.ok(svg.includes('save and repost') && svg.includes(result.display.eeh));
    assert.ok(svg.includes('full time people') && !/people over/.test(svg));
    if (size === 'wide') assert.equal((svg.match(/full time people/g) || []).length, 1, 'the label says it once');
  }
  const full = cardSVG('<rect width="1200" height="1500" fill="red"/>', { width: 1200, height: 1500, title: 'x' }, assets);
  assert.ok(!/Arnoux|heyarnoux/.test(full.svg));
}));

test('index.html has a strict CSP, no generator tag and no third-party loads', () => {
  const html = readFileSync(join(root, 'web/index.html'), 'utf8');
  assert.ok(/Content-Security-Policy" content="default-src 'self'/.test(html));
  assert.ok(!/name="generator"/i.test(html));
  assert.ok(!/<script[^>]+src="https?:/i.test(html), 'no external scripts');
  assert.ok(!/<link[^>]+rel="(stylesheet|preload|icon|modulepreload)"[^>]+href="https?:/i.test(html), 'no external styles or fonts');
  for (const id of ['bench', 'map', 'gaps', 'leaderboard']) assert.ok(html.includes(`<section id="${id}"></section>`));
  for (const f of ['app.js', 'iso.js', 'orgchart.js', 'share.js', 'copy.js']) {
    const src = readFileSync(join(root, 'web', f), 'utf8');
    assert.ok(!/fetch\(['"`]https?:/.test(src), f + ' makes no remote fetch');
    assert.ok(!/style="/.test(src), f + ' sets no inline style attribute');
  }
});

test('og.png is 1200 x 630 with no text metadata chunks', () => {
  const b = readFileSync(join(root, 'web/og.png'));
  assert.equal(b.readUInt32BE(16), 1200);
  assert.equal(b.readUInt32BE(20), 630);
  const s = b.toString('latin1');
  for (const chunk of ['tEXt', 'iTXt', 'zTXt', 'eXIf']) assert.ok(!s.includes(chunk), chunk);
});

test('mobile org chart: no text under the minimum font size', () => {
  const minFont = 27;
  const oc = orgChart(result, { measured, width: 480, perRow: 1, textScale: minFont / 14, minFont });
  const sizes = [...oc.svg.matchAll(/font-size="([\d.]+)"/g)].map(m => +m[1]);
  assert.ok(sizes.length > 10);
  for (const s of sizes) assert.ok(s >= minFont, 'font-size ' + s);
});

test('empty desks section uses adopted style sheets, no inline style element, and the figure frame', () => {
  const src = readFileSync(join(root, 'web/gaps.js'), 'utf8');
  assert.ok(src.includes('adoptedStyleSheets'));
  assert.ok(!/h\('style'|createElement\('style'\)/.test(src), 'inline style element is blocked by the CSP');
  assert.ok(src.includes("classList.add('fig'"));
});

test('masthead prints the short name once', () => {
  const src = readFileSync(join(root, 'web/app.js'), 'utf8');
  const logo = src.match(/<a class="logo"[^`]*?<\/a>/)[0];
  assert.equal((logo.match(/BRAND\.(short|mark)/g) || []).length, 1, logo);
});

test('repository stays private: no command and no GitHub links until cliPublic is true', () => {
  assert.equal(BRAND.cliPublic, false);
  const src = readFileSync(join(root, 'web/app.js'), 'utf8');
  for (const k of ['BRAND.repo', 'h(BRAND.cli)', 'BRAND.skill', 'BRAND.method :']) {
    const lines = src.split('\n');
    lines.forEach((l, i) => { if (l.includes(k)) assert.ok(/\bpub\b|isPublic\(\)/.test(lines.slice(Math.max(0, i - 2), i + 1).join(' ')), 'gated: ' + l.trim()); });
  }
  const lb = readFileSync(join(root, 'web/leaderboard.js'), 'utf8');
  assert.ok((lb.match(/submitPanel\(profile\)/g) || []).every(() => true) && lb.includes('BRAND.cliPublic ? [submitPanel(profile)]'));
});

test('cliPublic false: step 1 opens the manual form, the file drop is hidden, 2 steps', () => {
  const html = diyHtml(false, '<details class="manual" id="manual"></details>');
  assert.equal(diySteps(false), 2);
  assert.ok(html.includes('Measure yours in 2 steps'));
  assert.match(html, /<span class="num"[^>]*>1<\/span><div><h3><a href="#manual" class="open-manual">Type rough numbers in\.<\/a><\/h3>/);
  assert.equal((html.match(/class="num"/g) || []).length, 2);
  assert.ok(html.includes('aria-hidden="true">2</span><div><h3>Your number'), 'step 2 is the result');
  for (const gone of ['id="drop"', 'id="upload"', 'id="paste"', 'cli-cmd', 'github', BRAND.cli]) assert.ok(!html.includes(gone), 'hidden: ' + gone);
  assert.ok(html.includes('id="manual"') && html.includes('id="run-demo"'));
});

test('cliPublic true: the 3 steps come back (scan, drop the file, result)', () => {
  const html = diyHtml(true);
  assert.equal(diySteps(true), 3);
  assert.ok(html.includes('Measure yours in 3 steps'));
  assert.equal((html.match(/class="num"/g) || []).length, 3);
  for (const k of ['id="cli-cmd"', BRAND.cli, 'id="drop"', 'id="upload"', 'id="paste"', COPY.diy.tipManual]) assert.ok(html.includes(k), 'shown: ' + k);
  assert.ok(html.indexOf('cli-cmd') < html.indexOf('id="drop"'));
});

test('index.html absolute URLs all come from SITE_URL', () => {
  const html = readFileSync(join(root, 'web/index.html'), 'utf8');
  assert.match(SITE_URL, /^https:\/\/.+\/$/);
  const urls = [...html.matchAll(/(?:href|content)="(https?:[^"]+)"/g)].map(m => m[1]);
  assert.ok(urls.length >= 4);
  for (const u of urls) assert.ok(u.startsWith(SITE_URL), u);
  for (const k of ['rel="canonical" href="' + SITE_URL + '"', 'og:url" content="' + SITE_URL + '"', 'og:image" content="' + SITE_URL + 'og.png"', 'twitter:image" content="' + SITE_URL + 'og.png"']) assert.ok(html.includes(k), k);
});

test('cards made from someone else’s scan credit the method in the footer', () => withAuthor(true, () => {
  const oc = orgChart(result, { measured });
  assert.equal(cardOptions(result, oc, 'tall').note, COPY.share.cardMid);
  for (const src of ['yours', 'shared', 'manual']) assert.equal(cardOptions(result, oc, 'wide', src).note, COPY.share.cardMidOther);
  assert.match(COPY.share.cardMidOther, /^method by David Arnoux/);
  const card = [cardOptions(result, oc, 'tall').headline, cardOptions(result, oc, 'tall').sub, cardOptions(result, oc, 'tall').figure, COPY.org.handNote, COPY.org.legendSelf].join(' ');
  assert.doesNotMatch(card, /\byour?\b/i, 'the card speaks in one voice');
  assert.equal(COPY.hero.kicker, 'by David Arnoux · heyarnoux.com');
  assert.equal(COPY.hero.title, 'What’s your Employee Equivalent Headcount?');
  assert.equal(COPY.hero.people, 'full time people');
}));

test('the window lives in the quiet line over the org chart', () => {
  const line = heroLine(result, 'demo', false);
  assert.ok(line.includes('measured on ' + result.window.days + ' days of work') && line.includes('Range ' + result.display.band));
  for (const f of ['web/copy.js', 'web/examples.js', 'web/app.js', 'web/share.js']) assert.ok(!/people over/.test(readFileSync(join(root, f), 'utf8')), f);
});

test('org chart between 641 and 820 px keeps every label at 16 px or more', () => {
  for (const avail of [560, 640, 720, 760]) {
    const fit = chartFit(avail, 2);
    const oc = orgChart(result, { measured, ...fit });
    const k = Math.min(1, avail / oc.w);
    for (const m of oc.svg.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+m[1] * k >= 15.99, avail + ': ' + m[1]);
  }
});

test('share card subtitle wraps inside the card', () => {
  const oc = orgChart(result, { measured });
  const o = cardOptions(result, oc, 'tall');
  o.sub = o.sub + ' ' + o.sub;
  const { svg } = cardSVG(oc.inner, o, { css: '', headshot: 'data:x' });
  const lines = [...svg.matchAll(/<text[^>]*font-size="32"[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  assert.ok(lines.length >= 2, 'subtitle wraps');
  for (const l of lines) assert.ok(l.length * 0.5 * 32 <= 1200 - 112 + 1, 'line fits: ' + l);
});

test('bug fixes share the code group so they never count twice next to surviving lines', () => {
  assert.equal(params.artifacts.bugs_fixed.group, 'code');
  assert.ok(params.artifacts.bugs_fixed.priority > params.artifacts.commits.priority);
});
