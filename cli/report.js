// Local HTML report for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Built only from the profile counts and the compute() result. No external files, fonts or scripts.
import { DEPARTMENTS, DEPARTMENT_LABELS, fmt } from '../core/ee.js';

const PAPER = '#f4eedf', INK = '#1d1c1a', PEN = '#1f3a73', MUTED = '#5d5950', LINE = '#cfc6b2';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function cube(x, y, s, fill, stroke) {
  const h = s / 2;
  return `<g stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round">`
    + `<path d="M${x},${y} l${s},${-h} l${s},${h} l${-s},${h}z" fill="${fill}"/>`
    + `<path d="M${x},${y} l${s},${h} v${s} l${-s},${-h}z" fill="${fill}" opacity="0.82"/>`
    + `<path d="M${x + s},${y + h} l${s},${-h} v${s} l${-s},${h}z" fill="${fill}" opacity="0.64"/></g>`;
}

/** Isometric floor of cubes, one cube per full-time equivalent (capped at 60). */
function floor(mid) {
  const n = Math.min(60, Math.round(mid));
  const s = 12, cols = 10;
  const cubes = [];
  for (let k = 0; k < n; k++) {
    const c = k % cols, r = Math.floor(k / cols);
    const x = 20 + c * s - r * s, y = 30 + c * s / 2 + r * s / 2;
    cubes.push([x + 60, y, r + c]);
  }
  cubes.sort((a, b) => a[2] - b[2]);
  const body = cubes.map(([x, y]) => cube(x, y, s, PEN, INK)).join('');
  const frac = mid > 0 && mid < 1 ? cube(80, 30, Math.max(4, s * mid), PEN, INK) : '';
  return `<svg viewBox="0 0 280 140" width="280" height="140" role="img" aria-label="${esc(fmt(mid))} full-time equivalents">${body}${frac}</svg>`;
}

/** The top of the report. Output-only status shows one output-only reading and no EEH figure anywhere. */
export function heroBlock(result, ranked) {
  const d = result.display;
  if (d.status === 'output_only') {
    return `<div class="hero"><div class="big">No EEH yet</div>
<div><p><strong>Output-only reading ${esc(d.unchecked_reading)}</strong>, range ${esc(d.unchecked_reading_band)}, unchecked</p>
<p>No agent time was scanned over ${esc(result.window.days)} days. Run a scan that includes your agent logs to get an EEH.</p>
<p>Confidence ${esc(result.confidence)} · no ranking number, the rankings take EEH only</p></div></div>`;
  }
  const rankTxt = ranked.display.status === 'eeh' ? 'ranking number ' + esc(ranked.display.eeh) + ' (measured inputs only)' : 'no ranking number, the rankings take EEH only';
  return `<div class="hero"><div class="big">${esc(d.eeh)}</div>
<div><p><strong>EEH ${esc(d.eeh)}</strong>, range ${esc(d.band)}</p>
<p>${esc(result.humans)} human${result.humans > 1 ? 's' : ''} plus agents worth ${esc(fmt(result.agent_ee.mid))} full-time people over ${esc(result.window.days)} days</p>
${d.unchecked ? `<p>Departments with output but no scanned agent time add an output-only reading of ${esc(d.unchecked)}, range ${esc(d.unchecked_band)}. Unchecked, outside EEH and the rankings.</p>` : ''}
<p>Leverage ${esc(d.leverage)} · confidence ${esc(result.confidence)} · ${rankTxt}</p></div></div>`;
}

export function renderReport(profile, result, ranked) {
  const rows = DEPARTMENTS.map(d => {
    const r = result.departments[d];
    if (r.blend === 'none') return '';
    const drivers = (r.A.drivers || []).slice(0, 3).map(x => `${esc(fmt(x.count))} ${esc(x.key.replace(/_/g, ' '))}`).join(', ');
    return `<section class="dept"><div class="dh"><h3>${esc(DEPARTMENT_LABELS[d])}</h3><p class="n">${esc(r.display.mid)}<span> FTE</span></p></div>
<p class="band">range ${esc(r.display.band)} · confidence ${esc(r.confidence)}${r.skills_count ? ' · ' + esc(r.skills_count) + ' skills' : ''}</p>
${floor(r.ee.mid)}
<p class="ex">${esc(r.explanation)}</p>${drivers ? `<p class="dr">Counted: ${drivers}</p>` : ''}</section>`;
  }).join('\n');
  const flags = result.flags.map(f => `<li>${esc(f.message)}</li>`).join('');
  const a = profile.agents || {};
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Employee Equivalent Headcount · David Arnoux · heyarnoux.com</title>
<style>
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:${PAPER};color:${INK};font:16px/1.5 Georgia,"Times New Roman",serif}
main{max-width:960px;margin:0 auto;padding:48px 24px 32px}
.kicker{font:600 13px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:${PEN};margin:0 0 8px}
h1{font-size:40px;line-height:1.1;margin:0 0 8px}
h2{font-size:24px;margin:40px 0 16px;border-bottom:1px solid ${LINE};padding-bottom:8px}
.hero{display:flex;gap:32px;align-items:flex-end;flex-wrap:wrap;margin:24px 0 8px}
.big{font-size:96px;line-height:1;font-weight:700;color:${PEN};max-width:100%}
.hero p{margin:0;color:${MUTED}}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}
.dept{border:1px solid ${LINE};padding:16px;background:#faf6ec}
.dh{display:flex;justify-content:space-between;align-items:baseline}
.dept h3{margin:0;font-size:18px}
.n{margin:0;font-size:32px;font-weight:700;color:${PEN}}
.n span{font-size:14px;color:${MUTED};font-weight:400}
.band,.dr{margin:4px 0;color:${MUTED};font-size:14px}
.ex{font-size:14px;margin:8px 0 0}
dl{display:grid;grid-template-columns:max-content 1fr;gap:8px 24px;margin:0}
dt{color:${MUTED}}dd{margin:0}
ul{padding-left:20px}
footer{margin-top:48px;padding-top:16px;border-top:2px solid ${INK};display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:14px}
footer a{color:${PEN}}
@media (max-width:600px){.big{font-size:64px}h1{font-size:30px}}
</style></head>
<body><main>
<p class="kicker">Employee Equivalent Headcount · by David Arnoux · heyarnoux.com</p>
<h1>Your agents add up to a team</h1>
${heroBlock(result, ranked)}
<h2>Org chart</h2>
<div class="grid">${rows}</div>
<h2>Agent work</h2>
<dl><dt>Window</dt><dd>${esc(profile.window.from || '')} to ${esc(profile.window.to || '')} (${esc(profile.window.days)} days)</dd>
<dt>Sessions</dt><dd>${esc(fmt(a.sessions || 0))}</dd><dt>Subagent runs</dt><dd>${esc(fmt(a.subagent_runs || 0))}</dd>
<dt>Active hours</dt><dd>${esc(fmt(a.active_hours || 0))}</dd><dt>Agents at once</dt><dd>up to ${esc(a.peak_parallel || 0)}</dd>
<dt>Output tokens</dt><dd>${esc(fmt(a.output_tokens || 0))}, shown for context only, they add nothing to the headcount</dd>
<dt>Coverage</dt><dd>${esc(Math.round((profile.coverage || 0) * 100))}%</dd></dl>
${flags ? `<h2>Notes</h2><ul>${flags}</ul>` : ''}
<h2>How this was counted</h2>
<p>Two estimates per department, one from what was shipped and one from agent active hours, blended by a fixed rule. Every constant has a public source. Method ${esc(result.method_version)}, sources: ${esc(result.sources.join(', '))}.</p>
<p>This file was made on your machine from counts only. Nothing was sent anywhere.</p>
<footer><span>Employee Equivalent Headcount by David Arnoux · heyarnoux.com</span><a href="https://heyarnoux.com">Make yours at heyarnoux.com/eeh</a></footer>
</main></body></html>
`;
}
