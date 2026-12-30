// Builds method.html, the plain English method page for O-1.2.0, from data/countries-eeh.json,
// data/inputs.json (block o120) and data/source-register.json. Prints fields of those files. Computes no model value.
// Re-run after any data change: node build-method.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const J = p => JSON.parse(fs.readFileSync(path.join(DIR, p), 'utf8'));
const D = J('data/countries-eeh.json'), IN = J('data/inputs.json'), REG = J('data/source-register.json');
const L = D.meta.labels, H = D.headline, X = D.exhibits;
const GL = Object.entries(IN.o120.globals).map(([k, v]) => ({ k, ...v }));
const G = Object.fromEntries(GL.map(g => [g.k, g]));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// text from the data files: identifiers with an underscore go in code, a spaced hyphen in a formula becomes a minus sign
const escd = s => esc(s).replace(/ - /g, ' \u2212 ').replace(/\b([A-Za-z0-9]+_[A-Za-z0-9_]+)\b/g, '<code>$1</code>');
const M = v => (v / 1e6).toFixed(2) + 'M';
const M1 = v => (v / 1e6).toFixed(1) + 'M';
const k = v => { const a = Math.abs(v); return a >= 1e6 ? M(v) : a >= 1e4 ? Math.round(v / 1e3) + 'k' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : String(Math.round(v)); };
const n0 = v => Math.round(v).toLocaleString('en-US');
const p2 = v => v == null ? 'n/a' : v >= 1 ? v.toFixed(2) : v.toFixed(3);
const pc = v => (v * 100).toFixed(1) + '%';
const sp = s => s ? (s[0] === s[1] ? String(s[0]) : `${s[0]} to ${s[1]}`) : '';
const disp = (c, key, raw, f) => { const d = c.display; if (d) { if (d[key] != null) return String(d[key]); const [a, b] = key.split('_'); if (b && d[a] && d[a][b] != null) return String(d[a][b]); } return f(raw); };
const byIso = Object.fromEntries(D.countries.map(c => [c.iso3, c]));
// headline strings come from headline.display. The raw format is a fallback only.
const HD = H.display || {}, HC = HD.sum36_conditional || {};
const hd = (key, raw) => HD[key] != null ? String(HD[key]) : M1(raw);
const hc = (key, raw) => HC[key] != null ? String(HC[key]) : M1(raw);
// copy rule rewrites applied at print time to prose that comes from the data files. The data files are unchanged.
const PROSE = [[/[^.]*two uses of one figure, not two shares added[^.]*\.?/g, ' One figure is used in two places. It is never added twice.'], [/\s{2,}/g, ' '], [/Inference, not a published previous week rate/g, 'This is an inferred previous week rate'], [/([^\d\s]):\s+/g, '$1, ']];
// note scrub: sentences that name the internal build pipeline never print
const SCRUB = /method notes|inputs\.json|E-3\.\d\.\d/i;
const preScrub = s => String(s ?? '').replace(/\s*\([^)]*\b(method notes)\b[^)]*\)/gi, '');
const scrub = s => preScrub(s).split(/(?<=[.!?])\s+/).filter(x => !SCRUB.test(x)).join(' ');
const prose = s => PROSE.reduce((a, [r, b]) => a.replace(r, b), scrub(s));
// the label beside a claim comes from evidence.status
const evLabel = c => { const st = c.evidence && c.evidence.status; if (c.print_ok === false || st === 'pending') return 'pending source verification'; if (st === 'supported') return 'sourced fact'; if (st === 'method_statement') return 'method definition'; if (st === 'model_conditional') return c.scope === 'all34' ? 'scenario test' : c.scope === 'base' ? 'base calculation' : 'model result on the stated basis'; return st || ''; };
const vstat = g => g.verification && g.verification.status ? g.verification.status : '';
const pc3 = v => (v * 100).toFixed(3) + '%';
const MA = X.mass_accounting, HF = D.diagnostics && D.diagnostics.hours_filled, HG = D.diagnostics && D.diagnostics.holdout_with_gdp_candidates;
const KEYN = { s_auto: 'Base key, geometric mean of capped OpenRouter and the usage and revenue key, renormalised', or_capped: 'OpenRouter agentic spend after the hub cap, renormalised', s_rec: 'Allocation key from usage and revenue data', alt_key: 'Second allocation key, built separately', outkey: 'AI science and code output', hub_unalloc: 'Hub mass left unallocated', compute: 'Where the servers run', owner: 'Where the model owner sits' };
const med = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
const sig2k = x => x >= 1e6 ? (x / 1e6).toPrecision(2) + 'M' : String(Math.round(Number((x / 1e3).toPrecision(2)))) + 'k';
const MED_TOTAL = sig2k(med(D.countries.filter(c => c.kind === 'estimate').map(c => c.eeh.mid)));
const MED_AGENTS = String(+Number(D.exhibits.quadrant.median_y).toPrecision(2));
const est = (D.order?.rank24 || D.countries.filter(c => c.kind === 'estimate').sort((a, b) => a.rank24 - b.rank24).map(c => c.iso3)).map(i => byIso[i]);
const rng = (D.order?.range_alpha || D.countries.filter(c => c.kind === 'range').sort((a, b) => a.name.localeCompare(b.name)).map(c => c.iso3)).map(i => byIso[i]);
const showFig = c => !(c.card_show_figure === false || c.adoption_status === 'no national adoption data');
const TIE = D.per100_tie_group || D.order?.per100_tie_group || ['ARE', 'KOR', 'SGP'];
const SCEN_NOTE = '34 scenarios, one assumption changed at a time.';

// plain English for each scenario row. Values in brackets come from data/inputs.json.
const gv = (key, f = 'mid') => { const g = G[key]; if (!g) return '?'; return g.value != null ? g.value : g[f]; };
const SC = {
  base: 'The base calculation.',
  cd_m1: 'Range economies valued by the people reading alone. Survey savings carried over at full strength.',
  cd_output_only: 'Range economies valued by the output reading alone (AI science papers and developer activity).',
  cd_index: 'Range economies valued by the index reading of an earlier method version.',
  cd_form_sci: 'Output reading built from AI science papers only.',
  cd_form_code: 'Output reading built from developer activity only.',
  cd_form_geo: 'Output reading built as the geometric mean of papers and developer activity, without the clip.',
  CN_a_floor: `China's work adoption at the low end of its range (${pc(gv('cn_a_floor'))}).`,
  CN_a_high: `China's work adoption at the high end of its range (${pc(gv('cn_a_high'))}).`,
  CN_hours_2000: "China's annual hours set to 2,000.",
  CN_a_floor_hours_2000: "China's adoption at the low end of its range and its hours at 2,000.",
  CN_rho_01: 'Chinese cost per accepted hour at a tenth of the Western cost.',
  CN_rho_05_D8: `Chinese cost per accepted hour at half the Western cost, with China's domestic inference revenue at ${gv('cn_domestic_D', 'low') / 1e9}B USD.`,
  alloc_alt: 'Agent work shared out with a second allocation key built separately.',
  alloc_output_key: 'Agent work shared out by AI science and code output in place of spend.',
  alloc_or_capped: 'Agent work shared out by OpenRouter agentic spend after the hub cap.',
  alloc_s_rec: 'Agent work shared out by the allocation key from usage and revenue data.',
  alloc_hub_unallocated: 'The mass removed by the hub cap is left unallocated.',
  loc_compute: 'Agent work counted where the servers run.',
  loc_owner: 'Agent work counted where the model owner sits.',
  no_A: 'No agent term at all.',
  no_lab: 'No internal agent output at the AI labs.',
  o_02: `Overlap between assisted and agent work at ${gv('overlap_o', 'low')}.`,
  o_05: `Overlap between assisted and agent work at ${gv('overlap_o', 'high')}.`,
  dec_run_rate: `This scenario assumes December spending runs at ${gv('dec_run_rate_multiplier')} times the calendar average.`,
  A_low: 'World agent work at the low end of its band.',
  A_high: 'World agent work at the high end of its band.',
  new_work: `Assisted work includes new work as well (P divided by ${(1 - gv('new_work_share')).toFixed(2)}).`,
  t_q4: 'The US savings rate and use rate of Q4 2026 in place of Q2 2026.',
  b_strict: `Stricter calibration of the Microsoft adoption figures (b = ${gv('b_strict')}).`,
  Wk_44: 'Hours built from weekly data use 44 working weeks a year.',
  Wk_48: 'Hours built from weekly data use 48 working weeks a year.',
  m_half: 'Savings per AI user outside the US at half the US rate.',
  m_double: 'Savings per AI user outside the US at twice the US rate.',
  CN_a_floor_fixed_m: 'As CN_a_floor with the China scenario factor held at its base value.',
  CN_hours_2000_fixed_m: 'As CN_hours_2000 with the China scenario factor held at its base value.',
  CN_a_floor_hours_2000_fixed_m: 'As CN_a_floor_hours_2000 with the China scenario factor held at its base value.',
  CN_a_high_fixed_m: 'As CN_a_high with the China scenario factor held at its base value.',
  t_q4_fixed_m: 'As t_q4 with all scenario factors held at their base values.'
};
// plain English names for the parameter table
const PN = {
  unit_hours: 'One AI employee, hours a year', oecd_average_hours_raw: 'OECD average annual hours, unrounded', q_us: 'US share of all work hours saved by generative AI', a_us: 'US share of employed people using generative AI for work',
  q_us_q4: 'US hours saved, Q4 2026 (scenario t_q4)', a_us_q4: 'US use rate, Q4 2026 (scenario t_q4)', us_hours_in_use: 'US annual hours used in the anchor', b: 'Calibration of Microsoft user shares to official work use',
  b_strict: 'Stricter calibration (scenario b_strict)', class_b_adoption_band: 'Adoption band for modelled economies (x b x Microsoft)', cn_genai_user_share: 'China, share of people using generative AI', cn_work_share_of_users: 'China, work share of those users',
  cn_a_floor: 'China work adoption, low end', cn_a_high: 'China work adoption, high end', ru_a: 'Russia work adoption', cn_weekly_hours: 'China weekly hours, enterprise employees', m_band: 'Savings transfer outside the US (m)', cd_clip: 'Clip on the range economy scenario factor',
  S_usd: 'World model inference revenue, calendar 2026, USD', g_agentic: 'Agentic share of that spend', eta: 'Accepted human hours per agent runtime hour', k_usd_per_hour: 'USD per agent runtime hour', r_value_cost: 'Value to cost ratio of agent spend', w_usd_per_hour: 'Hourly cost of the labour replaced, USD',
  overlap_o: 'Overlap of agent work with assisted work', route_gate_ratio: 'Largest allowed gap between the two agent routes', s_cnw: "China's share of the world pool outside its own stack", cn_domestic_D: 'China domestic inference revenue, December run rate, USD', cn_growth_G: 'China growth through 2026, used for calendarisation', cn_cal: 'Calendarisation factor',
  cn_rho: 'Chinese cost per accepted hour relative to Western', lab_L: 'World lab internal agent output, full time equivalents', lab_L_disc: 'Disclosed US lab internal output', loc_compute: 'Spend by serving location', loc_owner: 'Spend by model owner', index_s_scale: 'Index reading scale', index_s_us: 'Index reading, US share',
  index_cn_west_spend_bn: 'Western spend in the index reading, USD bn', korea_regular_use: 'Korea, regular work use', korea_any_work_use: 'Korea, any work use', korea_saving_prev_week_users: 'Korea, hours saved by previous week users', korea_respondents: 'Korea, survey respondents', korea_prev_week_use: 'Korea, previous week use',
  us_prev_week_use: 'US previous week work use', us_any_work_use: 'US any work use', cn_chip_share: "China's share of AI chips", v9_multiplier: 'Chip check multiplier (diagnostic)', new_work_share: 'New work share (scenario new_work)', dec_run_rate_multiplier: 'December run rate over the yearly average',
  anthropic_agents_concurrent: 'Anthropic agents running at once', anthropic_employees: 'Anthropic employees', openai_agent_workdays_per_human_workday: 'OpenAI agent workdays per human workday', openrouter_us_served_share: 'OpenRouter spend served in the US', openrouter_us_requester_share: 'OpenRouter spend requested from the US', korea_saving_all_workers: 'Korea, hours saved over all workers (press relay)', denmark_humlum_saving: 'Denmark, hours saved reported by workers (Humlum and Vestergaard)', denmark_us_reference_saving: 'US reference saving for the Denmark comparison', ifr_world_stock_2025: 'Industrial robots in operation worldwide (IFR)', maths_overlay_fte: 'Maths overlay, full time equivalents (diagnostic)'
};
const fv = v => v == null ? 'n/a' : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a} ${b}`).join(', ') : typeof v === 'number' ? (Math.abs(v) >= 1e9 ? (v / 1e9) + 'B' : v.toLocaleString('en-US', { maximumFractionDigits: 7 })) : String(v);
const gval = g => g.value !== undefined ? fv(g.value) : [g.low, g.mid, g.high].filter(x => x !== undefined).map(fv).join(' / ');

// claims
const claimLine = c => { if (c.render === 'method page only') return ''; let t = c.text; if (c.id === 12 && !/India would pass/.test(t)) t += " At the top of its range India would pass China's scenario value."; const note = c.scenario_note || (c.scope === 'all34' ? SCEN_NOTE : ''); const lab = evLabel(c); return `<li><span class="cid">${c.id}</span> ${esc(t)}${note ? ` <small>${esc(note)}</small>` : ''}${lab ? ` <small class="scope">${esc(lab)}</small>` : ''}</li>`; };

const Q = X.quadrant, V = X.validation, HO = X.holdout, TT = X.transfer_test, AT = X.adoption_test;
const yes = b => b ? 'passes' : 'fails';

const estRows = est.map(c => `<tr><td>${c.rank24}</td><td>${esc(c.name)}</td><td>${esc(c.class)}</td><td class="n">${disp(c, 'eeh_low', c.eeh.low, k)}</td><td class="n"><b>${disp(c, 'eeh_mid', c.eeh.mid, k)}</b></td><td class="n">${disp(c, 'eeh_high', c.eeh.high, k)}</td><td class="n">${disp(c, 'P_mid', c.P.mid, k)}</td><td class="n">${disp(c, 'A_mid', c.A.mid, k)}</td><td class="n">${disp(c, 'per100_mid', c.per100.mid, p2)}</td><td>${sp(c.rank24_span)}</td><td>${TIE.includes(c.iso3) ? 'tied group' : c.rank24_per100}</td><td>${sp(c.rank24_per100_span)}</td><td>${sp(c.place36_scenario_span)}</td></tr>`).join('');
const rngRows = rng.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.class)}</td><td>${esc(c.adoption_status)}</td><td class="n">${disp(c, 'eeh_low', c.eeh.low, k)}</td><td class="n">${disp(c, 'eeh_mid', c.eeh.mid, k)}</td><td class="n">${disp(c, 'eeh_high', c.eeh.high, k)}</td><td class="n">${k(c.P.S)}</td><td class="n">${k(c.P.O)}</td><td class="n">${k(c.P.at_m1)}</td><td class="n">${p2(c.P.factor)}</td><td class="n">${disp(c, 'A_mid', c.A.mid, k)}</td><td>${showFig(c) ? '' : 'Card shows no figure. '}Across the 34 scenarios I ran, ${esc(c.name)} places ${c.place36_scenario_span[0]} to ${c.place36_scenario_span[1]} of the 36.</td></tr>`).join('');
const scenRows = D.meta.scenario_names.map(n => { const r = D.scenarios[n]; return `<tr><td><code>${esc(n)}</code></td><td>${escd(SC[n] || '')}</td><td class="n">${M1(r.sum24)}</td><td class="n">${M1(r.sum36)}</td></tr>`; }).join('');
const fixedRows = D.meta.fixed_m_names.map(n => { const r = D.scenarios[n]; return `<tr><td><code>${esc(n)}</code></td><td>${escd(SC[n] || '')}</td><td class="n">${r ? M1(r.sum24) : ''}</td><td class="n">${r ? M1(r.sum36) : ''}</td></tr>`; }).join('');
const paramRows = GL.map(g => `<tr><td>${esc(PN[g.k] || g.k)}<br><code>${esc(g.k)}</code></td><td class="n">${esc(gval(g))}</td><td>${esc(g.period || '')}</td><td>${esc(g.evidence || '')}</td><td>${esc(vstat(g))}</td><td><small>${escd(prose(g.note))}</small></td></tr>`).join('');
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u ? 'link' : ''; } };
const vin = v => { if (v && typeof v === 'object') return fv(v); if (typeof v === 'string' && /^\{/.test(v)) { try { return fv(JSON.parse(v)); } catch { } } return v; };
const UNV = /unverified|unresolved|press|differs/;
const shareFmt = v => typeof v === 'number' && v > 0 && v < 1 ? (v * 100).toFixed(1) + '%' : v;
const vinU = (r) => { let v = r.value_in_use; if (!UNV.test(r.status || '')) return vin(v); if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return v; } } if (v && typeof v === 'object') return Object.entries(v).map(([a, b]) => `${a} ${b == null ? 'n/a' : shareFmt(b)}`).join(', '); return String(shareFmt(v)); };
const regLabel = r => { const s = r.input.replace(/^O-1\.2\.0 /, ''); const m = s.match(/^global (\w+)$/); return m && PN[m[1]] ? `${esc(PN[m[1]])}<br><code>${esc(m[1])}</code>` : escd(prose(s)); };
const regRow = (r, noNote) => `<tr><td>${regLabel(r)}</td><td>${escd(prose(vinU(r)))}</td><td>${esc(prose(r.period || ''))}</td><td>${esc(stName(r.status || ''))}</td><td>${/^https?:/.test(r.primary_url || '') ? `<a href="${esc(r.primary_url)}">${esc(host(r.primary_url))}</a>` : (r.primary_url ? 'research note (unpublished)' : '')}${!noNote && r.note && prose(r.note).trim() ? `<br><small>${escd(prose(r.note))}</small>` : ''}</td></tr>`;
const LEGACY_KEEP = /^FRED |Microsoft AI Diffusion Q2 2026|CNNIC|NBS average weekly hours|Official employed work use of genAI|Bank of Korea work-use|2025 labour force and unemployment/;
const regNew = REG.filter(r => r.o120), regOld = REG.filter(r => !r.o120 && LEGACY_KEEP.test(r.input));
const shownReg = [...regNew, ...regOld];
const stName = s => String(s).replace(/, /g, ' ');
const statusCount = Object.entries(shownReg.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {})).map(([s, n]) => `${n} ${stName(s)}`).join(', ').replace(/, ([^,]*)$/, ' and $1');

const css = `@font-face{font-family:"Young Serif";src:url(_kit/book/fonts/young-serif.woff2) format("woff2")}@font-face{font-family:"Space Grotesk";src:url(_kit/book/fonts/space-grotesk.woff2) format("woff2");font-weight:300 700}@font-face{font-family:"Geist Mono";src:url(_kit/book/fonts/geist-mono.woff2) format("woff2");font-weight:100 900}
*{box-sizing:border-box}body{margin:0;background:#FBF8F2;color:#141210;font:400 18px/1.6 "Space Grotesk",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1040px;margin:0 auto;padding:48px 24px 64px}h1{font:400 48px/1.1 "Young Serif",Georgia,serif;margin:0 0 16px}h1 u{text-decoration:none;background:linear-gradient(transparent 82%,#F0287F 82%,#F0287F 92%,transparent 92%)}
h2{font:400 28px/1.2 "Young Serif",Georgia,serif;margin:56px 0 16px;padding-top:16px;border-top:1.5px solid #CFC6B6}h3{font-size:20px;margin:32px 0 8px}
p,li{max-width:760px}.lede{font-size:20px;color:#4A453D}.basis{font:500 16px/1.5 "Geist Mono",monospace;color:#5E584F}
code,.mono{font:500 15px "Geist Mono",monospace;color:#1C2B6B}pre{font:500 16px/1.6 "Geist Mono",monospace;background:#FFFDF9;border:1.5px solid #CFC6B6;padding:16px;overflow-x:auto;white-space:pre}
a{color:#1C2B6B;text-decoration-thickness:1.5px;text-underline-offset:3px}a:hover{color:#B8125E}
.tw{overflow-x:auto;margin:16px 0}table{border-collapse:collapse;font-size:16px;min-width:100%}th,td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid #E6DECF}th{font-weight:700;color:#4A453D;background:#F4EFE6}td.n{text-align:right;white-space:nowrap}small{color:#5E584F;font-size:15px}
.box{background:#FFFDF9;border:1.5px solid #CFC6B6;padding:16px 24px;margin:24px 0}.big{font:400 40px/1.1 "Young Serif",Georgia,serif}.cid{display:inline-block;min-width:28px;font:600 15px "Geist Mono",monospace;color:#B8125E}
ul.claims{list-style:none;padding:0}ul.claims li{margin:8px 0}.scope{background:#F4EFE6;padding:0 6px}details{margin:16px 0}summary{cursor:pointer;min-height:44px;line-height:44px;font-weight:600;color:#1C2B6B}
nav a{display:inline-block;min-height:44px;line-height:44px;margin-right:16px}footer{margin-top:64px;color:#5E584F;font-size:16px;border-top:1.5px solid #CFC6B6;padding-top:16px}`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Method. ${esc(L.title)}</title><style>${css}</style></head><body><main>
<p class="mono">METHOD ${esc(D.meta.method)}</p>
<h1>How many <u>AI employees</u> does your country have? The method</h1>
<p class="lede">${esc(L.subtitle)} This page says how each number is made, where every input comes from, what I tested, what failed and what is still open.</p>
<p class="basis">${esc(L.basis)}<br>${esc(L.unit)}</p>
<p>Assisted work comes from the time people say they save with AI. Autonomous work is a spend scenario, so read it as an order of magnitude. The data is Q2 2026 for savings, 2025 for employment and 2026 for agent spend.</p>
<div class="box"><b>Download the model.</b> Everything is open source. If you find a mistake, send a pull request.<ul><li><a href="https://github.com/darnoux/employee-equivalent-headcount/blob/main/countries/data/inputs.json">inputs.json</a>, every input with its period and status, including the allocation weights</li><li><a href="https://github.com/darnoux/employee-equivalent-headcount/blob/main/countries/data/source-register.json">source-register.json</a>, where each input comes from</li><li><a href="https://github.com/darnoux/employee-equivalent-headcount/blob/main/countries/data/countries-eeh.json">countries-eeh.json</a>, the results with the worker denominators and the plot medians</li><li><a href="https://github.com/darnoux/employee-equivalent-headcount/blob/main/countries/compute.mjs">compute.mjs</a>, the whole calculation. Run it with node.</li><li><a href="https://github.com/darnoux/employee-equivalent-headcount/archive/refs/heads/main.zip">The whole repository as a zip</a></li></ul></div>
<nav><a href="ranking/card.html">Ranking</a><a href="ranking-per-worker/card.html">Per worker</a><a href="quadrant/card.html">The 2x2</a><a href="country/index.html">One page per economy</a></nav>

<div class="box"><div class="big">${hd('sum24_mid', H.sum24.mid)}</div><p>${esc(L.total)} The ${esc(L.sum24)}, low ${hd('sum24_low', H.sum24.low)} to high ${hd('sum24_high', H.sum24.high)}. Assisted work ${hd('sum24_P', H.sum24.P)}. Agents working on their own ${hd('sum24_A', H.sum24.A)} (${hd('sum24_A_low', H.sum24.A_low)} to ${hd('sum24_A_high', H.sum24.A_high)}). Over the 34 scenarios the sum runs from ${hd('sum24_scenario_min', H.sum24.scenario_min)} to ${hd('sum24_scenario_max', H.sum24.scenario_max)}.</p>
<p><b>${esc(L.sum36)}.</b> ${hc('cd_geo', H.sum36_conditional.cd_geo)} under the scenario <code>cd_geo</code>. The same sum is ${hc('cd_m1', H.sum36_conditional.cd_m1)} under the people reading alone and ${hc('cd_output_only', H.sum36_conditional.cd_output_only)} under the output reading alone. The 12 range economies supply ${M1(H.sum12_conditional.cd_geo)} of it, so this sum never prints without its companions.</p>
<p><b>${esc(L.jobs_line || '')}</b></p></div>
<p><small>Tables below carry one more digit.</small></p>

<h2>1. What is counted</h2>
<p>One AI employee is ${n0(D.meta.unit_hours)} hours of accepted work in a year. That is the OECD average for a worker in 2025. The target is the human hours a piece of accepted work would have taken, minus the human hours still spent on it, divided by ${n0(D.meta.unit_hours)}.</p>
<p>The total has three parts. Assisted work is what people save when they use AI in their own job. Autonomous work is what agents do on their own, net of what the assisted part already counts. Physical work by robots is part of the definition but it is not sized, so it is never added. The total is labelled software work.</p>
<p>The figure is a scenario on the basis line. It makes no claim about work delivered during a calendar year. A claim of that kind would need the savings rate of every quarter. The method does not do that calculation.</p>
<p>Work is counted in the country of the establishment whose work it is.</p>

<h2>2. The formula</h2>
<pre>AI employees  = P + A + K          K, physical, is not sized
P  (assisted)  = employed x share using AI at work x tau x m x hours / ${D.meta.unit_hours}
tau            = US hours saved / US use rate      = ${G.q_us.value} / ${G.a_us.value}
A  (autonomous)= world agent pool x the economy's share + lab internal output
world pool     = sqrt(runtime route x cost parity route) / ${D.meta.unit_hours} x (1 - overlap)</pre>
<h3>Assisted work, P</h3>
<p>The anchor is one US survey, the St. Louis Fed's Real Time Population Survey (<a href="https://fred.stlouisfed.org/series/RPSGENAITSALL">savings series</a>, <a href="https://fred.stlouisfed.org/series/RPSGENAIUSAGESHAREWORK">use series</a>). Among employed US adults aged 18 to 64, reported AI savings represented ${pc(G.q_us.value)} of work hours in Q2 2026. In the same survey, ${pc(G.a_us.value)} reported using generative AI for work. Applying these rates to the broader employment totals is a model assumption. Dividing one rate by the other gives tau, the hours saved per hour worked by a user. Each economy then gets its employed people from World Bank and ILO data, its share of workers using AI at work, tau, its annual hours and a transfer factor m.</p>
<p>Work adoption comes from official surveys where they exist (class A). Elsewhere it is modelled from Microsoft's AI diffusion figures, scaled by a calibration factor b = ${G.b.value} (classes B, C and D). In a leave one out test over ${AT.leave_one_out.length} official cells the median factor error of that model is ${AT.median_factor.toFixed(2)}.</p>
<p>m is the weakest link. It says that a work user outside the US saves the same fraction of hours as a US work user. No survey tests that. The band m = ${G.m_band.low} to ${G.m_band.high} is a stress assumption for every economy outside the US. It sets the low and high ends of each estimate. The US uses its Q4 2026 rate for its low end and has no upside on P.</p>
<h3>Autonomous work, A</h3>
<p>A converts what is spent on agents into hours. Two routes convert spend into hours. The runtime route takes spend, the agentic share, the hours of human work accepted per agent runtime hour and the cost per runtime hour. The cost parity route takes spend, the agentic share, the value to cost ratio and the hourly cost of the labour replaced. The two routes share inputs, so their agreement is internal consistency and nothing more. The world pool is their geometric mean less the overlap with assisted work.</p>
<p>World pool ${n0(H.world_pool.low)} / <b>${n0(H.world_pool.mid)}</b> / ${n0(H.world_pool.high)} full time equivalents. The band factor is ${H.world_pool.f.toFixed(3)} (sigma ${H.world_pool.sigma.toFixed(4)}), widened for the shared calibration. Every A figure carries the label "${esc(L.A)}"</p>
<p>The pool is shared out by spend keys. Outside China the base key is a renormalised geometric mean of capped OpenRouter agentic spend and the allocation key from usage and revenue data. Its US weight is ${pc3(MA.us_share.s_auto)}. Capped OpenRouter alone gives ${pc3(MA.us_share.or_capped)} and is a separate scenario (<code>alloc_or_capped</code>). The base key leaves ${pc(MA.rows.s_auto.residual)} for the rest of the world. China's domestic stack gets its own term from its domestic inference revenue. The AI labs' internal agent output is added where the labs sit. For the 11 range economies outside China the spend key carries no checked information, so their A is small and flagged.</p>
<pre>outside China   A_c  = world pool x (1 \u2212 s_CNw) x key_c + lab_c
China           A_CN = world pool x ((D x cal / rho) / S + s_CNw) + lab_CN
base key_c      = sqrt(or_capped_c x s_rec_c), renormalised over the 35</pre>
<p>Every key is a share of the world market pool outside China's domestic stack. Located shares plus residual equal 1 for every key.</p>
<div class="tw"><table><thead><tr><th>Key</th><th>Located over the 35</th><th>Residual</th><th>What the residual is</th><th>US share</th></tr></thead><tbody>${Object.entries(MA.rows).map(([kk, r]) => `<tr><td>${esc(KEYN[kk] || kk)}<br><code>${esc(kk)}</code></td><td class="n">${r.located.toFixed(4)}</td><td class="n">${r.residual.toFixed(4)}</td><td><small>${esc(prose(r.note || ''))}</small></td><td class="n">${MA.us_share[kk] != null ? pc3(MA.us_share[kk]) : ''}</td></tr>`).join('')}</tbody></table></div>
<p>The hub cap in full. Raw OpenRouter agentic spend puts ${MA.hub.raw_sum_36_pct.toFixed(2)}% in the 36 economies. The cap binds on ${MA.hub.capped_economies.map(e => `${byIso[e.iso3].name} (${e.raw_pct.toFixed(2)}% to ${e.pre_renormalisation_pct.toFixed(2)}%)`).join(' and ')} and removes ${MA.hub.removed_mass_pts.toFixed(1)} points. Renormalisation by ${MA.hub.renormalisation_factor.toFixed(4)} hands that mass back pro rata, so the US returns to ${MA.hub.capped_economies.find(e => e.iso3 === 'USA').after_renormalisation_pct.toFixed(3)}%. The row <code>alloc_hub_unallocated</code> leaves the removed mass unlocated.</p>
<h3>The 12 range economies</h3>
<p>For classes C and D I cannot check the survey transfer. Each gets a range and no rank. Three readings build it.</p>
<pre>P1_c     = Hfte_c x a_c x tau, with m = 1                 the people reading
O_sci_c  = P_AB x sci_c / sum over the 24 of sci           P_AB = assisted total of the 24
O_code_c = P_AB x code_c / sum over the 24 of code
O_c      = sqrt(O_sci_c x O_code_c)                        China uses O_sci alone
S_c      = N_US x s_rec_c x 0.791 / 0.485                  the index reading
S_CN     = N_US x ((D / rho) / (190B x 0.485) + s_CNw x 0.791 / 0.485)     China, D 13B, rho 0.25
factor_c = clip( sqrt(O_c / P1_c), ${G.cd_clip.low}, ${G.cd_clip.high} )
Pmid_c   = P1_c x factor_c                                 scenario cd_geo
Plow_c   = min(S_c, O_c, Pmid_c)                           endpoint guard
Phigh_c  = max(P at the high adoption value with m = 1, Pmid_c)   endpoint guard
tick_c   = Pmid_c + A_c,  low_c = Plow_c + A_low_c,  high_c = Phigh_c + A_high_c</pre>
<p>sci is the economy's share of AI science papers and code its share of developer activity. China's code reading is left out because GitHub misses Gitee. N_US is the US anchor, employed x q_US x hours / ${n0(D.meta.unit_hours)}. Every input of every range economy is in the table of section 4 and in the data file. The tick is a scenario value. It is used to draw the tick and for the conditional 36 economy sum. Nigeria and Ethiopia have no national adoption data. Their adoption is a regional imputation and their cards print no figure.</p>

<h2>3. Parameters</h2>
<p>Every global input of this version with its period, evidence class and verification status. Low, mid and high are separated by a slash. An input marked unverified or unresolved is used in the model and is still waiting for its primary check. No card prints it as a fact.</p>
<div class="tw"><table><thead><tr><th>Input</th><th>Value</th><th>Period</th><th>Evidence</th><th>Verification</th><th>Note</th></tr></thead><tbody>${paramRows}</tbody></table></div>

<h2>4. Results</h2>
<h3>The 24 estimated economies</h3>
<p>Spans are the lowest and highest rank over the 34 named scenarios, each fully recomputed. ${TIE.map(i => byIso[i].name).join(', ').replace(/, ([^,]*)$/, ' and $1')} lead per worker and are too close to put in order, so they print as one group.</p>
<div class="tw"><table><thead><tr><th>Rank</th><th>Economy</th><th>Class</th><th>Low</th><th>Base</th><th>High</th><th>Assisted</th><th>Autonomous</th><th>Per 100</th><th>Size rank span</th><th>Per 100 rank</th><th>Per 100 span</th><th>Place among 36, span</th></tr></thead><tbody>${estRows}</tbody></table></div>
<h3>The 12 range economies, A to Z</h3>
<p>${esc(L.range)} The factor is the scenario factor of <code>cd_geo</code>.</p>
<div class="tw"><table><thead><tr><th>Economy</th><th>Class</th><th>Adoption</th><th>Range low</th><th>Tick</th><th>Range high</th><th>S, index</th><th>O, output</th><th>P1, m = 1</th><th>Factor</th><th>Autonomous</th><th>Place among 36</th></tr></thead><tbody>${rngRows}</tbody></table></div>

<h2>5. Scenarios</h2>
<p>Each named scenario changes one assumption or one linked pair. Then everything is recomputed from the inputs. Nothing is held at its base value unless the name ends in <code>_fixed_m</code>. Spans and the scenario claims use the 34 named rows.</p>
<div class="tw"><table><thead><tr><th>Scenario</th><th>What changes</th><th>Sum of 24</th><th>All 36, conditional</th></tr></thead><tbody>${scenRows}</tbody></table></div>
<details><summary>Five rows with a frozen factor, shown for comparison only</summary><div class="tw"><table><thead><tr><th>Row</th><th>What changes</th><th>Sum of 24</th><th>All 36, conditional</th></tr></thead><tbody>${fixedRows}</tbody></table></div></details>
<p>Three more rows change a band and no base value. Under <code>CN_A_chipcap</code> China's high agent figure is ${k(D.band_only.CN_A_chipcap.CHN_A_high)} in place of ${k(byIso.CHN.A.high)}. Under <code>band_independent</code> the routes are treated as unrelated and the pool band factor is ${D.band_only.band_independent.f.toFixed(3)}. <code>KOR_us_freq</code> is a named imputation for Korea that gives ${D.band_only.KOR_us_freq.value.toFixed(2)}.</p>
<p>All 36 conditional sums by reading. ${Object.entries(H.sum36_conditional).map(([a, b]) => `<code>${a}</code> ${M1(b)}`).join('. ')}. Each economy taken at its own low and its own high gives ${M1(H.sum36_envelope.low)} to ${M1(H.sum36_envelope.high)}. Those are separate assumptions and no probability attaches to that spread.</p>

<h2>6. What I tested</h2>
<h3>The holdout for the range economies</h3>
<p>The gates were written down before the test ran. I had already seen some calibration figures, so the pre registration is weak. Nobody can verify the order of events.</p>
<div class="tw"><table><thead><tr><th>Test</th><th>Result</th><th>Verdict</th></tr></thead><tbody>
<tr><td>C1. Does the output reading keep China and India in order against the US under three forms?</td><td>India against the US is ${['sci', 'code', 'geo'].map(f => HO.C1.by_economy.IND.ratio_to_us[f].toFixed(2)).join(', ')}. Spread above 1.5x for ${HO.C1.over_1_5x.map(i => byIso[i].name).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</td><td>${yes(HO.C1.pass)}</td></tr>
<tr><td>C2. Does an income slope fitted on 16 rich economies predict the 6 poorest of them?</td><td>Slope ${HO.C2.slope.toFixed(3)}. Median error ${HO.C2.err_slope.toFixed(2)}x with the slope, ${HO.C2.err_const.toFixed(2)}x with a constant.</td><td>${yes(HO.C2.pass)}</td></tr>
<tr><td>C3. Does the output reading say anything the income slope does not?</td><td>The slope predicts a share of ${HO.C3.share.toFixed(2)} of the gap.</td><td>${yes(HO.C3.pass)}</td></tr>
<tr><td>C4. The same rule inside the rich economies (diagnostic)</td><td>Six economies move by more than 1.25x.</td><td>diagnostic</td></tr>
<tr><td>C5. Leave one out inside the rich economies</td><td>Median error ${HO.C5.median.toFixed(2)}x, largest ${HO.C5.max.toFixed(2)}x.</td><td>${yes(HO.C5.pass)}</td></tr>
</tbody></table></div>
<p>Two stories fit these results. Either the output reading leans toward research heavy economies and the survey transfer is right, or savings per user fall with income and the survey transfer is too high for poorer economies. The data cannot choose, which is why those 12 economies get a range.</p>
<h3>Checks on the spend key</h3>
<div class="tw"><table><thead><tr><th>Check</th><th>Value</th><th>Result</th></tr></thead><tbody>
<tr><td>V1. Rank correlation of the spend key with AI science output, 35 economies</td><td class="n">${V.V1.value.toFixed(2)}</td><td>${yes(V.V1.pass)}</td></tr>
<tr><td>V2. The same inside classes A and B</td><td class="n">${V.V2.value.toFixed(2)}</td><td>${yes(V.V2.pass)}</td></tr>
<tr><td>V3. Rank correlation with developer activity, 35 economies</td><td class="n">${V.V3.value.toFixed(2)}</td><td>${yes(V.V3.pass)}</td></tr>
<tr><td>V4. The same inside classes A and B</td><td class="n">${V.V4.value.toFixed(2)}</td><td>${yes(V.V4.pass)}</td></tr>
<tr><td>V5. Per worker, spend key against science output, classes A and B</td><td class="n">${V.V5.value.toFixed(2)}</td><td>${yes(V.V5.pass)}</td></tr>
<tr><td>V6. Typical ratio of spend share to output share</td><td class="n">${V.V6.value.science.toFixed(2)}x, ${V.V6.value.code.toFixed(2)}x</td><td>${yes(V.V6.pass)}</td></tr>
<tr><td>V7. US share of the spend key against its share of output</td><td class="n">${pc(V.V7.value.s_auto)} against ${pc(V.V7.value.science)} and ${pc(V.V7.value.code)}</td><td>${V.V7.flag ? 'flagged' : 'clear'}</td></tr>
<tr><td>V8. Spend key per worker against OECD firm automation, ${V.V8.n} economies</td><td class="n">${V.V8.value.toFixed(2)}</td><td>${yes(V.V8.pass)}, uninformative</td></tr>
<tr><td>V9. China's share of the agent pool against its share of AI chips</td><td class="n">ratio ${V.V9.ratio.toFixed(2)}</td><td>${yes(V.V9.pass)} at the base value</td></tr>
</tbody></table></div>
<p>V7 is the real warning. Science and code output give the US about a fifth of the 35. The spend key gives it about half. The row <code>alloc_output_key</code> uses the output keys and is in the scenario set.</p>
<h3>Korea, the one outside check on savings</h3>
<p>Korea's survey sample size remains pending primary verification. In the Bank of Korea survey ${pc(G.korea_any_work_use.value)} use generative AI for work and users who used it in the previous week saved ${pc(G.korea_saving_prev_week_users.value)} of their hours. Korea's previous week use rate is ${esc(TT.korea.prev_week_status)}. If regular use sits inside previous week use, observed savings over predicted savings lie between ${TT.korea.envelope[0].toFixed(2)} and ${TT.korea.envelope[1].toFixed(2)}. That envelope is conditional. Japan's survey measures a different outcome and is left out. Denmark gives ${Number(TT.denmark.ratio).toFixed(2)} for ${esc(TT.denmark.flag)}.</p>

<h2>7. What the cards may say</h2>
<p>Claims marked scenario test hold in all 34 named scenarios and a test in the code enforces each one. ${SCEN_NOTE} Claims marked base calculation hold for the base calculation and sit beside the basis line.</p>
<ul class="claims">${D.claims.filter(c => c.print_ok !== false).map(claimLine).join('')}</ul>
<p>${['One','Two','Three','Four','Five','Six','Seven','Eight','Nine'][D.claims.filter(c => c.print_ok === false).length - 1] || D.claims.filter(c => c.print_ok === false).length} further statements wait for a primary source. They print nowhere.</p>

<h2>8. What was cut and why</h2>
<ul>
<li>A fixed per worker order for the top five. It changes under the Q4 savings rate and when savings outside the US double, so the cards print the base calculation rank, like #5 of 24. Singapore, the UAE and South Korea show as a tied top 3.</li>
<li>A fixed fourth and fifth place per worker for the Netherlands and the US. It changes in five scenarios.</li>
<li>A comparison of China's high end per worker with the US low end. Once China's agent figure is uncapped the two ends cross.</li>
<li>A fourfold US lead over the next estimate as a scenario claim. It holds in the base calculation only and prints only with that label.</li>
<li>A best to worst place for each range economy with the other economies held still. It is replaced by the place over the 34 scenarios, on this page only.</li>
<li>Any order built on a range economy's tick. The tick is a scenario value, so it supports no order against the US or between China and India.</li>
<li>Headlines built on the conditional 36 economy sum, including shares of it. The headline is the sum of the 24 estimates.</li>
<li>An order of the US and China on autonomous work alone. It flips under two key and cost rows.</li>
<li>The chip share cap on China's agent figure. Chips sit where they are installed while the method counts work where the establishment is. The cap is the named row <code>CN_A_chipcap</code>.</li>
<li>A second scale on top of the 2x2. It held only at m = 1 and misplaced the range economies.</li>
<li>Robots. They are part of the definition and are not sized.</li>
</ul>

<h2>9. Objections I take seriously</h2>
<ol>
<li><b>Self reported savings overstate.</b> Reported savings can misstate actual gains. In <a href="https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/">METR's early 2025 trial</a>, 16 experienced developers believed AI saved them time even though their tasks took 19% longer. That study covers a narrow setting. The savings input comes from survey responses. I have no general correction for reporting bias. The positive scenario bands do not cover zero or negative net gains. A lower savings rate scales every assisted figure down in proportion. If true savings are half of what workers report, the 24 total falls to about ${((H.sum24.P / 2 + H.sum24.A) / 1e6).toFixed(1)}M.</li>
<li><b>Danish administrative data show no earnings or hours effect.</b> <a href="https://bfi.uchicago.edu/working-papers/large-language-models-small-labor-market-effects/">Humlum and Vestergaard</a> found no detectable effects on Danish earnings or recorded hours, ruling out effects larger than 2% two years on. Task savings can coexist with stable paid hours. This model leaves their conversion into additional output unresolved. Danish workers in that study reported saving ${pc(G.denmark_humlum_saving.value)} of their hours, about half the US reference figure of ${pc(G.denmark_us_reference_saving.value)} and inside the m band of ${G.m_band.low} to ${G.m_band.high}.</li>
<li><b>Spend is an input.</b> So A is a conversion of spend into hours. It carries the label of a scenario and an order of magnitude. The 2x2 puts the total number of AI employees on the vertical axis and autonomous AI employees per 100 full time workers on the horizontal axis. Both axes are log scale. Every economy is a solid flag. The horizontal axis uses this spend conversion scenario. The dashed lines are the medians of the 24 estimates, ${MED_TOTAL} AI employees and ${MED_AGENTS} autonomous AI employees per 100 full time workers. Range economies sit at a scenario value and carry a star. The level of accepted agent output stays unverified.</li>
<li><b>One US survey rate is carried to 35 other economies.</b> That is the weakest assumption. The m band from ${G.m_band.low} to ${G.m_band.high} prints on every estimate outside the US and the 12 economies where it cannot be checked get ranges.</li>
<li><b>An hour is counted as an hour across occupations and wages.</b> Each modelled hour receives equal weight. I have not calculated wage weighted results.</li>
<li><b>Why Q2 when Q4 is out.</b> The adoption inputs are from Q2 2026, so the savings rate comes from the same quarter. The Q4 print is lower, ${(G.q_us_q4.value * 100).toFixed(2)}% against ${(G.q_us.value * 100).toFixed(2)}%. It may be revised. On the Q4 rates the 24 economies add up to ${(D.scenarios.t_q4.sum24 / 1e6).toFixed(1)}M and the US has ${(D.scenarios.t_q4.per_country.USA.eeh / 1e6).toFixed(1)}M. The US low end already uses Q4.</li>
</ol>

<h2>10. What stays open</h2>
<ol>
<li>Savings per user outside the rich economies. One national survey of hours saved in China or India would turn a range into an estimate.</li>
<li>Korea's previous week use rate, from the Bank of Korea's primary report.</li>
<li>The level of A. It needs a matched sample of accepted agent work with human baselines.</li>
<li>China's cost per accepted hour relative to the West. It is a guess.</li>
<li>Annual hours for Singapore, Taiwan, Saudi Arabia and Qatar. This version assumes ${n0(D.meta.unit_hours)} annual hours for them. National hours candidates are registered and tested separately because their coverage and definitions need review. ${HF ? `Using the four hours candidates (${Object.entries(HF.by_economy).map(([i, r]) => `${byIso[i].name} ${n0(r.hours)}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}) gives ${(HF.sum24 / 1e6).toFixed(2)}M across the 24 economies, against ${(H.sum24.mid / 1e6).toFixed(2)}M in the base calculation.` : ''}</li>
<li>GDP candidates for the range economies are registered and sit outside the frozen base. ${HG && HG.C3 ? `With them, check C2 ${yes(HG.C2.pass)} and check C3 ${yes(HG.C3.pass)}. The holdout verdict is unchanged.` : ''}</li>
<li>Physical AI. Not sized.</li>
<li>Primary sources for the secondary figures (lab revenue, robot stock relays, agent volumes).</li>
</ol>

<h2>11. Sources</h2>
<p>${shownReg.length} registered inputs. By status, ${esc(statusCount)}. A secondary or estimate status means the figure comes through a relay or a model and still needs its primary check.</p>
<h3>Inputs registered for this version (${regNew.length})</h3>
<div class="tw"><table><thead><tr><th>Input</th><th>Value in use</th><th>Period</th><th>Status</th><th>Source</th></tr></thead><tbody>${regNew.map(r => regRow(r)).join('')}</tbody></table></div>
<details><summary>Inputs registered by earlier versions and still in use (${regOld.length})</summary><div class="tw"><table><thead><tr><th>Input</th><th>Value in use</th><th>Period</th><th>Status</th><th>Source</th></tr></thead><tbody>${regOld.map(r => regRow(r, true)).join('')}</tbody></table></div></details>

<footer>${esc(L.footer)} Method ${esc(D.meta.method)}, data built ${esc(D.meta.built)}.</footer>
</main></body></html>
`;
let out = html.replace(/relayed figures, primary report paid/g, 'figures we could not check at source, the primary report is paid');
fs.writeFileSync(path.join(DIR, 'method.html'), out);
console.log('wrote method.html', html.length, 'bytes');
