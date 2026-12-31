// Employee Equivalent Headcount
// The page. One address, two views behind the toggle (views.js): companies and countries.
// Computes in the browser with the same core the CLI uses (../core/ee.js), no build step. The app lives at /web/ and reads
// its neighbours through paths.js with relative paths only, so it works at any base path.
// Each view boots the first time it shows, so the country data never loads for someone who only reads the companies view.
// gaps.js, bench.js and leaderboard.js export mount(el, result, profile). They load when their disclosure opens.

import { compute, fmt, DEPARTMENTS, DEPARTMENT_LABELS, GENERATOR } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { seal, check } from '../core/integrity.js';
import { COPY, BRAND } from './copy.js';
import { orgChart } from './orgchart.js';
import { exportCard, download } from './share.js';
import { esc, cube, PAL } from './iso.js';
import { heroExampleHtml } from './examples.js';
import { PATHS } from './paths.js';
import { initViews } from './views.js';
import { titleHtml, definitionHtml } from './shared.js';
import { commandHtml, scanCommand, setTeam, teamSize } from './command.js';
import { load as loadAgents, mount as mountAgents } from './agents.js';

const $ = (s, el = document) => el.querySelector(s);
const h = esc;
const state = { params: null, baselines: null, schema: null, profile: null, result: null, measured: null, label: '', note: '', source: 'demo', humansByDept: null, gaps: null, examples: [] };
const listeners = [];
/** Smooth scroll, or a plain jump for people who ask for less motion. */
export const scrollTo = el => el && el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
if (typeof window !== 'undefined') window.EEH = { state, COPY, BRAND, exportCard, download, onChange: fn => listeners.push(fn) };

async function getJSON(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(path);
  return r.json();
}

// ---------- static shells (all words come from copy.js)
const isPublic = () => !!BRAND.cliPublic;

function renderShell() {
  $('.skip').textContent = COPY.nav.skip;
  $('#mast').innerHTML = mastHtml();
  $('#foot').innerHTML = footHtml();
}

const LOGO = `<svg viewBox="0 0 40 46" width="30" height="34" aria-hidden="true" focusable="false">${cube(20, 13, 20, PAL.agent, { sw: 2 })}</svg>`;

/** Masthead as HTML. Pure, for the test. */
export function mastHtml() {
  return `<a class="logo" href="./" aria-label="${h(BRAND.name)}">${LOGO}<b>${h(BRAND.short)}</b></a>
    <nav aria-label="Sections"><a class="keep" href="./#measure" id="nav-measure">${h(COPY.nav.diy)}</a></nav>`;
}

/** Page footer as HTML: the method line and the licence. */
export function footHtml() {
  return `<div class="mid">${h(COPY.foot.credit)}<br><small>${h(COPY.foot.license)}</small></div>`;
}

// ---------- first screen: the question, the box that measures yours, one example. Nothing else.
/** The quiet line over the org chart: whose work, the window, the range. Pure, for the test. */
export function heroLine(r, source, _unused, label = '') {
  const w = COPY.hero.window, days = r.window.days;
  const who = source === 'demo' ? w.demo : source === 'example' ? d => w.example(d, label) : (w[source] || w.yours);
  const conf = COPY.result.confidenceLabel[r.confidence] || r.confidence;
  const d = r.display;
  // Method 1.2.0. No agent EE but unchecked output: no EEH in the headline, the output-only reading and a request for agent logs.
  if (d.status === 'output_only') {
    return `<p class="hero-line">${h(who(days))}<br><a href="#how" title="${h(COPY.hero.rangeHint)}">${h(COPY.result.noEeh(d.unchecked_reading, d.unchecked_reading_band))}</a><br>${h(COPY.result.noEehAsk)}</p>`;
  }
  const main = `<p class="hero-line">${h(who(days))}<br><a href="#how" title="${h(COPY.hero.rangeHint)}">${h(COPY.hero.range(d.band, conf))}</a></p>`;
  // Some departments output-only: their reading sits on its own line, outside the headline.
  return d.unchecked ? main + `<p class="hero-line">${h(COPY.result.uncheckedLine(d.unchecked, d.unchecked_band))}</p>` : main;
}

/** The first screen as HTML. Pure, so the test can check it carries no scan specific number. */
export function heroHtml(examples, pub = isPublic()) {
  return `${titleHtml(COPY.hero.titleLead, COPY.hero.titleName)}
    <p class="hero-lede">${h(COPY.hero.lede)}</p>
    <div class="start">${measureHtml(pub)}${heroExampleHtml(examples)}</div>`;
}

function renderHero() {
  $('#hero').innerHTML = heroHtml(state.examples) + manualForm();
  document.querySelectorAll('#hero .ex').forEach(a => a.addEventListener('click', e => {
    const it = state.examples[+a.dataset.ex];
    if (!it) return;
    e.preventDefault();
    setProfile(it.profile, { label: it.ex.title, source: 'example' });
    scrollTo($('#org'));
  }));
  bindMeasure();
}

// ---------- what the number means: caveat, agreement, confidence, flags, ceiling, tokens, sources, then the method
function renderHow() {
  const r = state.result;
  const flags = r.flags.map(fl => `<li>${h(fl.message)}</li>`);
  const ag = r.agreement || { label: 'none', ratio: null };
  const agText = (COPY.result.agreementLabel[ag.label] || ag.label) + (ag.ratio ? ' (' + fmt(ag.ratio) + 'x)' : '');
  
  const box = $('#how');
  if (!box) return;
  box.innerHTML = `<div class="fig-h"><span class="n">${h(COPY.how.meaning.toUpperCase())}</span><span class="t">method ${h(r.method_version)}</span><span class="who">${h(state.label)}</span></div>
    <div class="res">
      <div>
        <p class="caveat">${h(COPY.result.caveat)}</p>
        <p class="meta">${h(r.display.headline)} · ${h(COPY.result.confidenceLabel[r.confidence] || r.confidence)}</p>
        ${r.display.status === 'output_only' ? `<p class="meta">${h(COPY.result.noEehAsk)}</p>` : r.display.unchecked ? `<p class="meta">${h(COPY.result.uncheckedLine(r.display.unchecked, r.display.unchecked_band))}</p>` : ''}
        <p class="meta">${h(COPY.result.agreement)} · ${h(agText)}</p>
        <p class="meta">${h(COPY.result.confidenceCap)}</p>
        <p class="meta">${h(COPY.result.ceilingNote(r.display.ceiling, r.display.time_only))}</p>
        <p class="meta">${h(COPY.result.window(r.window.days, r.window.from, r.window.to))} · ${h(r.window.fte_hours_year.toLocaleString('en-US'))} ${h(COPY.result.hoursYear)}</p>
        <p class="meta">${h(COPY.result.tokens)}</p>
      </div>
      <div class="side">
        ${state.note ? `<p class="meta">${h(state.note)}</p>` : ''}
        ${flags.length ? `<h3>${h(COPY.result.flagsTitle)}</h3><ul class="flags">${flags.join('')}</ul>` : ''}
        <details class="src"><summary>${h(COPY.result.sources)} (${r.sources.length})</summary><ul>${r.sources.map(s => `<li>${h(s)}${claimText(s)}</li>`).join('')}</ul></details>
      </div>
    </div>
    <h3 class="how-h">${h(COPY.how.title)}</h3>
    <ol>${COPY.how.points.map(p => `<li>${h(p)}</li>`).join('')}</ol>
    <p class="how-v">${h(COPY.how.focused)} <a href="${h(COPY.how.focusedUrl)}" rel="noopener noreferrer">${h(COPY.how.focusedSource)}</a></p>
    <p class="how-v">${h(COPY.how.versionNote)}</p>
    <p class="how-v">${h(COPY.how.disclosure)}</p>
    <p class="how-v">${h(COPY.how.versionNote12)}</p>
    <div class="links"><a href="${h(PATHS.methodCompanies)}" rel="noopener">${h(COPY.how.method)}</a><a href="${h(PATHS.privacy)}" rel="noopener">${h(COPY.how.privacy)}</a>${isPublic() ? `<a href="${h(BRAND.repo)}" rel="noopener">${h(COPY.how.code)}</a>` : ''}</div>`;
}

function claimText(id) {
  const c = ((state.baselines && state.baselines.claims) || []).find(x => x.id === id);
  if (!c) return '';
  const label = c.claim || c.definition || c.label || c.title || '';
  return label ? ` · ${h(String(label).slice(0, 160))}` : '';
}

// ---------- org chart + share
function chart() {
  return orgChart(state.result, { measured: state.measured, humansByDept: state.humansByDept, gaps: state.gaps, width: 1040 });
}
// Up to 820 px wide the page draws its own chart: one column on phones, two columns between 641 and 820 px,
// with text sized so no label renders under 16 px. Wider screens and the share cards use the full chart.
const mq = q => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q) : null);
const narrow = mq('(max-width: 640px)'), medium = mq('(max-width: 820px)');
export function chartFit(avail, cols) {
  const W = cols === 1 ? 480 : 720;
  const minFont = Math.ceil(16 * W / Math.max(240, avail));
  return { width: W, perRow: cols, textScale: Math.max(cols === 1 ? 1.35 : 1.2, minFont / 14), minFont };
}
function pageChart() {
  if (medium && medium.matches) {
    const box = document.getElementById('org');
    const avail = box && box.clientWidth ? box.clientWidth - 32 : 300;
    const fit = chartFit(avail, narrow && narrow.matches ? 1 : 2);
    return orgChart(state.result, { measured: state.measured, humansByDept: state.humansByDept, gaps: state.gaps, ...fit });
  }
  // on a wide screen the chart draws at about its own size, so the small labels go up to 16 px. The share cards keep chart().
  return orgChart(state.result, { measured: state.measured, humansByDept: state.humansByDept, gaps: state.gaps, width: 1040, textScale: 1.15, minFont: 17 });
}
for (const m of [narrow, medium]) if (m) m.addEventListener('change', () => { if (state.result) renderOrg(); });

function renderOrg() {
  const oc = pageChart();
  const wasOpen = !!(document.getElementById('compare') || {}).open;
  $('#org').innerHTML = `<div class="fig-h"><span class="n">${h(COPY.org.figure)}</span></div>
    <h2>${h(COPY.org.heading(!['demo', 'example'].includes(state.source)))}</h2>
    ${heroLine(state.result, state.source, false, state.label)}
    <div id="org-svg">${oc.svg}</div>
    <div class="actions">
      <button class="btn" id="sh-tall" type="button">${h(COPY.share.png)}<small>${h(COPY.share.pngHint)}</small></button>
      <button class="btn ghost" id="sh-wide" type="button">${h(COPY.share.wide)}<small>${h(COPY.share.wideHint)}</small></button>
      <button class="btn ghost" id="sh-link" type="button">${h(COPY.share.link)}<small>${h(COPY.share.linkHint)}</small></button>
    </div>
    <p class="status" id="sh-status" role="status"></p>
    <details class="perdept" id="compare"><summary>${h(COPY.diy.perDept)}</summary><div id="compare-body"></div></details>`;
  renderCompare();
  if (wasOpen) $('#compare').open = true;
  $('#sh-tall').addEventListener('click', () => doExport('tall'));
  $('#sh-wide').addEventListener('click', () => doExport('wide'));
  $('#sh-link').addEventListener('click', copyLink);
}

/** Inner drawing plus options for the org chart share card. Exposed for tests and the OG image. */
export function cardOptions(result, chartOut, size, source = 'demo') {
  const conf = COPY.result.confidenceLabel[result.confidence] || result.confidence;
  const note = '';
  const d = result.display;
  if (d.status === 'output_only') {
    // No EEH on the card. The output-only reading shows as unchecked and the big number is replaced by words.
    const sub = COPY.share.cardSubNoEeh(source === 'manual', result.window.days);
    return {
      size, innerW: chartOut.w, innerH: chartOut.h,
      headline: size === 'wide' ? COPY.share.cardHeadlineWide(result.humans) : COPY.share.cardHeadlineNoEeh(d.unchecked_reading, d.unchecked_reading_band),
      sub,
      big: 'No EEH', bigSize: 120,
      bigSub: sub,
      bigLabel: COPY.result.uncheckedTag(d.unchecked_reading),
      figure: COPY.share.cardFigure,
      note
    };
  }
  return {
    size, innerW: chartOut.w, innerH: chartOut.h,
    headline: size === 'wide' ? COPY.share.cardHeadlineWide(result.humans) : COPY.share.cardHeadline(result.display.eeh, result.humans),
    sub: COPY.share.cardSub(result.display.band, conf, source === 'manual', result.window.days),
    big: result.display.eeh,
    bigSub: COPY.share.cardSubShort(result.display.band, conf, result.window.days),
    bigLabel: COPY.hero.people,
    figure: COPY.share.cardFigure,
    note
  };
}

async function doExport(size) {
  const btn = size === 'tall' ? $('#sh-tall') : $('#sh-wide'), st = $('#sh-status');
  btn.disabled = true; st.textContent = COPY.share.busy;
  try {
    const oc = chart();
    const out = await exportCard(oc.inner, cardOptions(state.result, oc, size, state.source));
    download(out.blob, `eeh-org-chart-${size === 'tall' ? '1200x1500' : '1200x630'}.png`);
    st.textContent = '';
  } catch (e) {
    st.textContent = COPY.share.fail;
    console.warn(e);
  } finally { btn.disabled = false; }
}

// share link: the profile (numbers and enums only) in the URL hash, base64url. No names, no paths.
const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => { const b = s.replace(/-/g, '+').replace(/_/g, '/'); return decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))); };
export function encodeShare(profile, humansByDept) {
  let s = 'p=' + b64e(JSON.stringify(profile));
  if (humansByDept) s += '&hd=' + DEPARTMENTS.map(k => humansByDept[k] || 0).join('.');
  return s;
}
export function decodeShare(hash) {
  const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const p = q.get('p');
  if (!p || p.length > 20000) return null;
  const out = { profile: JSON.parse(b64d(p)), humansByDept: null };
  const hd = q.get('hd');
  if (hd && /^[0-9.]{1,80}$/.test(hd)) {
    const v = hd.split('.').map(Number);
    out.humansByDept = {};
    DEPARTMENTS.forEach((k, i) => { out.humansByDept[k] = Math.min(10000, Math.max(0, Math.round(v[i] || 0))); });
  }
  return out;
}

async function copyLink() {
  const st = $('#sh-status');
  const url = location.origin + location.pathname + '#' + encodeShare(state.profile, state.humansByDept);
  history.replaceState(null, '', url);
  try { await navigator.clipboard.writeText(url); st.textContent = COPY.share.copied; }
  catch { st.textContent = COPY.share.copyFail; }
}

// ---------- one human next to your agents
function renderCompare() {
  const r = state.result, p = state.params, fteWin = r.window.fte_hours_window;
  const rows = DEPARTMENTS.filter(k => r.departments[k].ee.mid > 0 || r.departments[k].unchecked).map(k => {
    const d = r.departments[k];
    // An output-only department shows its unchecked output reading, labelled as such, never the 0 it adds to EEH.
    const shown = d.unchecked ? fmt(d.unchecked.mid) : d.display.mid;
    const tag = d.unchecked ? COPY.compare.uncheckedLabel : COPY.result.range + ' ' + d.display.band;
    const top = d.A.available ? d.A.drivers[0] : null;
    let vs = `<span>${h(COPY.compare.timeOnly(fmt(d.B.active_hours)))}</span>`;
    if (top) {
      const cat = p.artifacts[top.key];
      vs = `<span>${h(COPY.compare.oneHuman)} ${h(fmt(fteWin / cat.hours.mid))} ${h(COPY.compare.unitPlural(cat.unit))}</span><br><span>${h(COPY.compare.yourAgents)} <b>${h(fmt(top.count))}</b></span>`;
    }
    return `<tr><td><strong>${h(d.label)}</strong><small>${h(COPY.result.confidenceLabel[d.confidence] || '')}</small></td>
      <td class="n">${h(shown)}<small>${h(tag)}</small></td>
      <td><div class="vs">${vs}</div><p class="why">${h(d.explanation)}</p></td></tr>`;
  });
  $('#compare-body').innerHTML = `<div class="fig-h"><span class="n">${h(COPY.compare.figure)}</span><span class="t">${h(COPY.compare.title)}</span></div>
    <p class="lede">${h(COPY.compare.intro(r.window.days))}</p>
    <table class="cmp"><thead><tr><th scope="col">${h(COPY.compare.colDept)}</th><th scope="col">EEH</th><th scope="col">${h(COPY.compare.colVs)}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

// ---------- measure yours: the command, the result file, or rough numbers typed in.
function manualForm() {
  const p = state.params;
  const countries = Object.keys(p.fte_hours_by_country.values).sort();
  const deptFields = DEPARTMENTS.filter(k => k !== 'unclassified').map((k, i) => {
    const arts = Object.entries(p.artifacts).filter(([, c]) => c.home === k && !c.modifier);
    return `<details class="dept"${i === 0 ? ' open' : ''}><summary>${h(DEPARTMENT_LABELS[k])}</summary><div class="body">
      <div class="fields">
        <div><label for="m-${k}-humans">${h(COPY.input.humans)}</label><input type="number" min="0" max="10000" step="1" id="m-${k}-humans" value="${i === 0 ? 1 : 0}" inputmode="numeric"></div>
        <div><label for="m-${k}-hours">${h(COPY.input.activeHours)}</label><input type="number" min="0" max="1000000" step="1" id="m-${k}-hours" value="0" inputmode="numeric"><span class="hint">${h(COPY.input.activeHoursHint)}</span></div>
      </div>
      <p class="meta">${h(COPY.input.artifacts)}</p>
      <div class="fields">${arts.map(([key, c]) => `<div><label for="m-${k}-${key}">${h(COPY.input.artifactLabel(key, c.unit))}</label><input type="number" min="0" step="1" id="m-${k}-${key}" data-dept="${k}" data-key="${key}" value="0" inputmode="numeric"><span class="hint">${h(COPY.input.perUnit(c.hours.low, c.hours.high))}</span></div>`).join('')}</div>
    </div></details>`;
  }).join('');
  return `<details class="manual" id="manual"><summary>${h(COPY.diy.manualTitle)}</summary><div class="body">
      <p>${h(COPY.input.manualLead)}</p>
      <div class="grid2">
        <div><label for="m-days">${h(COPY.input.days)}</label><input type="number" id="m-days" min="1" max="3650" step="1" value="90" inputmode="numeric"></div>
        <div><label for="m-country">${h(COPY.input.country)}</label><select id="m-country"><option value="">${h(COPY.input.countryDefault)}</option>${countries.map(c => `<option value="${c}">${c} (${p.fte_hours_by_country.values[c].toLocaleString('en-US')} h)</option>`).join('')}</select><span class="hint">${h(COPY.input.countryNote)}</span></div>
      </div>
      ${deptFields}
      <div class="row"><button class="btn ghost" id="run-manual" type="button">${h(COPY.input.run)}</button></div>
      <div class="msg" id="msg-manual" role="status"></div>
    </div></details>${waysHtml(isPublic())}`;
}

/** The action box next to the example. Pure. pub false leaves only the form where numbers are typed in. */
export function measureHtml(pub) {
  const manual = `<a class="btn${pub ? ' ghost' : ''} open-manual" href="#manual">${h(COPY.diy.manual)}</a>`;
  if (!pub) return `<div class="act" id="measure"><h2>${h(COPY.diy.title)}</h2><p>${h(COPY.diy.manualOnly)}</p><div class="act-row">${manual}</div></div>`;
  return `<div class="act" id="measure"><h2>${h(COPY.diy.title)}</h2>
      <p>${h(COPY.diy.sub)}</p>
      <div class="team"><label for="team">${h(COPY.diy.team)}</label><input type="number" id="team" min="1" step="1" value="${teamSize()}" inputmode="numeric" autocomplete="off" aria-describedby="team-msg"><span id="team-msg" role="status"></span></div>
      <div class="cmd"><code id="cli-cmd" data-cmd="scan">${commandHtml(scanCommand())}</code><button class="copy" id="cli-copy" type="button">${h(COPY.diy.copy)}</button></div>
      <div class="act-row"><label class="file"><input type="file" id="upload" accept="application/json,.json">${h(COPY.diy.upload)}</label>${manual}</div>
      <p class="small">${h(COPY.diy.uploadNote)}</p>
      <div class="msg" id="msg-file" role="status"></div></div>`;
}

/** Tips, the paste box and the way back to the example, in the disclosure under the form. */
export function waysHtml(pub) {
  return `<details class="manual" id="ways"><summary>${h(COPY.diy.moreTitle)}</summary><div class="body">
      ${pub ? `<p class="tips"><code>${h(COPY.diy.tipExclude)}</code><a href="${h(BRAND.skill)}" rel="noopener">${h(COPY.diy.tipAgent)}</a></p>
      <label for="paste">${h(COPY.diy.paste)}</label>
      <textarea id="paste" spellcheck="false" placeholder="${h(COPY.input.pastePlaceholder)}"></textarea>
      <div class="row"><button class="btn ghost" id="run-paste" type="button">${h(COPY.input.run)}</button></div>` : ''}
      <p><button class="linkish" id="run-demo" type="button">${h(COPY.diy.demo)}</button></p></div></details>`;
}

function openManual() {
  const d = $('#manual'); d.open = true; scrollTo(d);
  const first = d.querySelector('input'); if (first) first.focus({ preventScroll: true });
}

function bindMeasure() {
  document.querySelectorAll('.open-manual').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openManual(); }));
  $('#run-manual').addEventListener('click', runManual);
  $('#run-demo').addEventListener('click', () => { history.replaceState(null, '', location.pathname); loadDemo().then(() => scrollTo($('#org'))); });
  if (!isPublic()) return;
  $('#cli-copy').addEventListener('click', copyCommand);
  // a half typed or wrong number keeps the last good command. Leaving the field puts that number back.
  const team = $('#team'), note = ok => { team.setAttribute('aria-invalid', String(!ok)); $('#team-msg').textContent = ok ? '' : COPY.diy.teamBad; };
  team.addEventListener('input', () => note(setTeam(team.value)));
  team.addEventListener('change', () => { if (!setTeam(team.value)) { team.value = teamSize(); note(true); } });
  $('#run-paste').addEventListener('click', () => loadText($('#paste').value, '#msg-file'));
  $('#upload').addEventListener('change', async e => { const file = e.target.files[0]; if (file) loadText(await file.text(), '#msg-file'); });
  const drop = $('#measure');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', async e => {
    e.preventDefault(); drop.classList.remove('over');
    const file = e.dataTransfer && e.dataTransfer.files[0];
    if (file) loadText(await file.text(), '#msg-file');
  });
}

// copy the scanner command. Falls back to selecting the text when the clipboard is blocked.
async function copyCommand() {
  const btn = $('#cli-copy'), code = $('#cli-cmd');
  try { await navigator.clipboard.writeText(scanCommand()); btn.textContent = COPY.diy.copied; }
  catch {
    const range = document.createRange(); range.selectNodeContents(code);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
    btn.textContent = COPY.diy.copyFail;
  }
  setTimeout(() => { btn.textContent = COPY.diy.copy; }, 2500);
}

function showErrors(sel, title, errors = []) {
  $(sel).className = 'msg err';
  $(sel).innerHTML = `${h(title)}${errors.length ? `<ul>${errors.slice(0, 8).map(e => `<li>${h(e)}</li>`).join('')}</ul>` : ''}`;
}

function loadText(text, sel) {
  let prof;
  try { prof = JSON.parse(text); } catch { return showErrors(sel, COPY.input.badJson); }
  const v = validate(state.schema, prof);
  if (!v.ok) return showErrors(sel, COPY.input.invalid, v.errors);
  const sealed = !!prof.integrity && check(prof);
  $(sel).className = 'msg';
  $(sel).textContent = sealed ? COPY.input.sealed : COPY.input.edited;
  setProfile(prof, { label: COPY.demo.yours, note: sealed ? '' : COPY.input.edited, source: 'yours' });
  scrollTo($('#org'));
}

/** Build a sealed eeh.profile/1 from the manual form. Every typed number is self reported. */
export function buildManualProfile(values, params, now = new Date()) {
  const days = Math.min(3650, Math.max(1, Math.round(values.days || 90)));
  const to = now.toISOString().slice(0, 10);
  const from = new Date(now.getTime() - days * 864e5).toISOString().slice(0, 10);
  const departments = {};
  const humansByDept = {};
  let humans = 0, hours = 0;
  for (const k of DEPARTMENTS) {
    const d = values.depts[k] || {};
    humansByDept[k] = Math.min(10000, Math.max(0, Math.round(d.humans || 0)));
    humans += humansByDept[k];
    const dep = {}, evidence = {}, artifacts = {};
    if (d.active_hours > 0) { dep.active_hours = Math.min(1e6, d.active_hours); evidence.active_hours = 'self_reported'; hours += dep.active_hours; }
    for (const [key, n] of Object.entries(d.artifacts || {})) if (n > 0 && params.artifacts[key]) { artifacts[key] = Math.min(1e9, n); evidence[key] = 'self_reported'; }
    if (Object.keys(artifacts).length) dep.artifacts = artifacts;
    if (Object.keys(evidence).length) { dep.evidence = evidence; departments[k] = dep; }
  }
  const profile = {
    schema: 'eeh.profile/1',
    generator: { ...GENERATOR, version: '0.1.0' },
    method_version: params.method_version,
    window: { from, to, days },
    humans: Math.max(1, humans),
    sources: { claude_code: { used: false }, codex: { used: false }, git: { used: false }, self_report: { used: true } },
    agents: hours > 0 ? { active_hours: hours } : {},
    departments
  };
  if (values.country && params.fte_hours_by_country.values[values.country]) profile.fte_country = values.country;
  return { profile: seal(profile), humansByDept };
}

function runManual() {
  const values = { days: +$('#m-days').value, country: $('#m-country').value, depts: {} };
  for (const k of DEPARTMENTS.filter(x => x !== 'unclassified')) {
    const d = { humans: +$('#m-' + k + '-humans').value || 0, active_hours: +$('#m-' + k + '-hours').value || 0, artifacts: {} };
    document.querySelectorAll(`input[data-dept="${k}"]`).forEach(inp => { d.artifacts[inp.dataset.key] = +inp.value || 0; });
    values.depts[k] = d;
  }
  const { profile, humansByDept } = buildManualProfile(values, state.params);
  const v = validate(state.schema, profile);
  if (!v.ok) return showErrors('#msg-manual', COPY.input.invalid, v.errors);
  $('#msg-manual').className = 'msg'; $('#msg-manual').textContent = '';
  setProfile(profile, { label: COPY.demo.manual, note: '', humansByDept, source: 'manual' });
  scrollTo($('#org'));
}

// ---------- empty desks as ghost cubes. Uses the gap finder in ../core/gaps.js, skipped quietly when absent.
let gapMod;
async function loadGaps() {
  if (gapMod !== undefined) return gapMod;
  try {
    const [m, ref] = await Promise.all([import('../core/gaps.js'), getJSON(PATHS.referenceOrg)]);
    gapMod = { m, ref };
  } catch { gapMod = null; }
  return gapMod;
}
/** Count empty desks (no signal, not optional) per department from a findGaps() result. */
export function ghostCounts(out) {
  const list = Array.isArray(out) ? out : (out && (out.gaps || out.roles)) || [];
  const counts = {};
  for (const g of list) {
    const dep = g && g.department;
    if (!dep || g.status !== 'no_signal' || g.relevance === 'optional' || g.mark) continue;
    counts[dep] = (counts[dep] || 0) + 1;
  }
  return counts;
}
async function computeGaps() {
  const gm = await loadGaps();
  if (!gm || typeof gm.m.findGaps !== 'function') return null;
  try { return ghostCounts(gm.m.findGaps(state.profile, state.result, gm.ref)); } catch { return null; }
}

// ---------- closed disclosures at the end of the companies view. A module loads when its disclosure first opens.
/** id = the disclosure and its mount point. mod = the module that fills it (gaps.js fills #raise and #gaps). */
export const MORE = [['raise', 'gaps'], ['gaps', 'gaps'], ['bench', 'bench'], ['leaderboard', 'leaderboard'], ['how', null]];
/** The leaderboard stays out of the page until it has this many entries. */
export const LEADERBOARD_MIN = 3;
export function moreHtml() {
  return `<h2>${h(COPY.more.title)}</h2>` + MORE.map(([id]) => `<details class="more" id="more-${id}"${id === 'leaderboard' ? ' hidden' : ''}><summary><span><b>${h(COPY.more[id][0])}</b><small>${h(COPY.more[id][1])}</small></span><svg class="chev" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg></summary><div id="${id}"></div></details>`).join('');
}
const mounted = {};
async function mountMore(id) {
  const [, mod] = MORE.find(m => m[0] === id);
  if (!mod) return renderHow();
  // gaps.js draws both of its blocks in one go, so the second disclosure finds its content there already
  const key = mod, el = document.getElementById(mod);
  if (mounted[key] === state.result) return;
  mounted[key] = state.result;
  try { await (await import('./' + mod + '.js')).mount(el, state.result, state.profile); }
  catch (e) { mounted[key] = null; el.textContent = COPY.errors.part; console.warn(mod, e); }
}
function renderMore() {
  $('#more').innerHTML = moreHtml();
  for (const [id] of MORE) document.getElementById('more-' + id).addEventListener('toggle', e => { if (e.target.open) mountMore(id); });
  getJSON('data/leaderboard.json').then(b => { if ((b.entries || []).length >= LEADERBOARD_MIN) $('#more-leaderboard').hidden = false; }).catch(() => {});
}
const refreshMore = () => { for (const [id] of MORE) if (document.getElementById('more-' + id).open) mountMore(id); };

// ---------- state
function setProfile(profile, o = {}) {
  state.profile = profile;
  state.label = o.label || '';
  state.note = o.note || '';
  state.source = o.source || 'demo';
  state.humansByDept = o.humansByDept || null;
  state.result = compute(profile, state.params, state.baselines);
  state.measured = compute(profile, state.params, state.baselines, { measuredOnly: true });
  state.gaps = null;
  renderOrg();
  computeGaps().then(g => { if (g && Object.keys(g).length && state.profile === profile) { state.gaps = g; renderOrg(); } });
  refreshMore();
  listeners.forEach(fn => { try { fn(state); } catch { /* listener errors stay local */ } });
}

// ---------- first screen examples: profiles from web/data/examples.json, numbers computed here with the same core
async function loadExamples() {
  try {
    const data = await getJSON('data/examples.json');
    const items = [];
    for (const ex of data.examples || []) {
      if (ex.tag === 'real' && !PATHS.founderScan) continue;
      let profile = ex.profile;
      if (!profile) { try { profile = await getJSON(PATHS.example(ex.src)); } catch { continue; } }
      items.push({ ex, profile, result: compute(profile, state.params, state.baselines) });
    }
    return items;
  } catch (e) { console.warn('examples', e); return []; }
}

async function loadDemo() {
  if (PATHS.founderScan) {
    setProfile(await getJSON(PATHS.example('schema/examples/david-real.json')), { label: COPY.demo.label, note: COPY.demo.note });
  } else {
    setProfile(await getJSON(PATHS.example('schema/examples/solo-builder.json')), { label: COPY.demo.illustrative, note: COPY.demo.illustrativeNote, source: 'example' });
  }
}

let views = null, core = null;
const loadCore = () => core || (core = Promise.all([getJSON(PATHS.params), getJSON(PATHS.baselines), getJSON(PATHS.schema)])
  .then(([p, b, s]) => { state.params = p; state.baselines = b; state.schema = s; }));

async function bootCompanies() {
  await loadCore();
  // the company figures: the chart, plus the one line the data adds to the definition
  loadAgents().then(data => {
    $('#defn').innerHTML = definitionHtml(state.params.fte_hours_year.value, { note: data.meta && data.meta.floors });
    return mountAgents($('#companies'), { data });
  }).catch(e => { $('#companies').textContent = COPY.errors.part; console.warn(e); });
  $('#defn').innerHTML = definitionHtml(state.params.fte_hours_year.value);
  state.examples = await loadExamples();
  renderHero(); renderMore();
  let shared = null;
  try { shared = decodeShare(location.hash); } catch { shared = null; }
  if (shared && validate(state.schema, shared.profile).ok) setProfile(shared.profile, { label: COPY.demo.shared, note: COPY.demo.sharedNote, humansByDept: shared.humansByDept, source: 'shared' });
  else await loadDemo();
}

async function bootCountries() {
  await loadCore();
  const m = await import('./countries.js');
  await m.mount($('#view-countries'), { hours: state.params.fte_hours_year.value, scroll: scrollTo });
}

const BOOT = { companies: bootCompanies, countries: bootCountries }, booted = {};
function showView(v) {
  if (!booted[v]) booted[v] = BOOT[v]().catch(e => { document.getElementById('view-' + v).textContent = COPY.errors.load; console.warn(e); });
  return booted[v];
}

function boot() {
  renderShell();
  views = initViews(showView);
  views.start();
  $('#nav-measure').addEventListener('click', e => {
    e.preventDefault();
    views.show('companies', { push: true });
    booted.companies.then(() => scrollTo($('#measure')));
  });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__EEH_NO_BOOT) boot();
