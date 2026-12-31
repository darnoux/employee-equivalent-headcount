// Builds the company benchmarks from companies/data/statements.json.
//   node scripts/build-agents.mjs          writes web/data/agents.json, companies/data/companies.js and the README tables
//   node scripts/build-agents.mjs --check  writes nothing, exits 1 when a file is out of date
// Rules apply by statement type. No rule reads a company name.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url);
const readText = p => fs.readFileSync(new URL(p, root), 'utf8');
const readJ = p => JSON.parse(readText(p));

export const INPUT = 'companies/data/statements.json';
export const LOW_SHARE = 0.5; // assumption: a company's own figure can be twice the accepted work
export const UNRANKED_NOTE = '* No rank. The figure rests on something the company did not say itself, for example how many of its staff are engineers.';
export const SUBTITLE = 'Thirteen companies with a public statement about an agent program, 2025 and 2026.';
/** Set on 31 Dec 2026, after the first version of these figures was public. */
export const SOURCE_RULES = [
  'R1. A cumulative count is annualised over its own window (count x 365 / days).',
  'R2. Staff is the figure closest to the date of the statement, from the cited source.',
  'R3. A ranked row needs a statement by the company, or a readable direct report of it, that credits agents. Otherwise it has no rank and the reason is printed.',
  'R4. Code share rows use the registered engineering range only. No hidden factors.'
];
/** The unit, one line each. The chart prints both, the README and the method docs carry the same words. */
export const DEFINITION = ['One AI employee is 1,736 hours of accepted work a year, the average hours a worker puts in (OECD 2025).', 'EEH is people plus AI employees.'];
export const FLOORS = 'Each figure covers one agent program or one function. Other AI work at the company is left out. The range comes from our assumptions.';
const LOW_HOURS = { prs_merged: a => a.commits.hours.mid, tickets_resolved: a => a.tickets_resolved.hours.low };
const UNIT_TEXT = { prs_merged: ['merged pull requests', 'pull request'], tickets_resolved: ['resolved tickets', 'ticket'] };

const num = x => x.toLocaleString('en-US', { maximumFractionDigits: 3 });
const amount = x => (x >= 1e6 ? (x / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' million' : num(x));
const pair = x => (Array.isArray(x) ? x : [x, x]);
const mean = ([a, b]) => (a + b) / 2;
const cap = s => s[0].toUpperCase() + s.slice(1);

/** Days between two dates, for a count that ran up over a known window. */
export const days = ([from, to]) => (Date.parse(to) - Date.parse(from)) / 864e5;

/** One statement to a band of AI employees. */
export const RULES = {
  stated_fte: r => ({
    low: r.quantity * LOW_SHARE, mid: r.quantity, high: r.quantity,
    how: num(r.quantity) + ' stated FTE, taken as given', half: true
  }),
  stated_hours: (r, { year }) => ({
    low: r.quantity * LOW_SHARE / year, mid: r.quantity / year, high: r.quantity / year,
    how: amount(r.quantity) + ' stated hours / ' + num(year) + ' hours a year', half: true
  }),
  output_count: (r, { year, artifacts }) => {
    const perYear = r.window ? 365 / days(r.window) : r.times_a_year;
    const n = r.quantity * perYear * (r.accepted_share ?? 1), h = artifacts[r.unit].hours, low = LOW_HOURS[r.unit](artifacts);
    return {
      low: n * low / year, mid: n * h.mid / year, high: n * h.high / year,
      how: amount(n) + ' ' + UNIT_TEXT[r.unit][0] + ' a year' + (r.window ? ' (a count over ' + num(days(r.window)) + ' days x 365 / ' + num(days(r.window)) + ')' : '')
        + ' x ' + num(h.mid) + ' h per ' + UNIT_TEXT[r.unit][1] + ' / ' + num(year),
      lowText: r.unit === 'prs_merged' ? 'The low end prices each pull request as a commit (' + num(low) + ' h).' : 'The low end uses ' + num(low) + ' h per ticket.'
    };
  },
  code_share: (r, ctx) => {
    const staff = r.staff ? r.staff.value : ctx.staff; // a second statement can carry the staff of its own date
    const q = pair(r.quantity), eng = r.engineers ? pair(r.engineers) : r.engineering_share.map(s => s * staff);
    const share = q[0] === q[1] ? num(q[0]) : num(q[0]) + ' to ' + num(q[1]);
    return {
      low: q[0] * eng[0], mid: mean(q) * mean(eng), high: q[1] * eng[1],
      how: share + ' x ' + (r.engineers ? num(r.engineers) + ' ' + r.engineers_note : 'engineers, assumed at ' + num(r.engineering_share[0] * 100) + ' to ' + num(r.engineering_share[1] * 100) + ' percent of ' + num(staff))
    };
  }
};

const COUNT = { 2: 'Two', 3: 'Three', 4: 'Four' };

/** Every reading of a company, then one band. Several readings: the mid is the lowest one, the highest one sets the top. */
export function band(c, params) {
  const ctx = { year: params.fte_hours_year.value, artifacts: params.artifacts, staff: c.staff.value }, R = Math.round;
  const all = c.readings.map(r => ({ type: r.type, upper: r.upper, ...RULES[r.type](r, ctx) })).sort((a, b) => a.mid - b.mid);
  const lead = all[0], top = all[all.length - 1];
  const fte = { low: R(lead.low), mid: R(lead.mid), high: R(top.high) };
  const how = all.length === 1
    ? [cap(lead.how) + '.']
    : [(COUNT[all.length] || all.length) + ' readings.', ...all.map(x => cap(x.how) + (x.type === 'stated_fte' ? '.' : ' = ' + num(R(x.mid)) + '.')), 'The mid is the ' + (all.length > 2 ? 'lowest' : 'lower') + ' one, the band runs to ' + num(fte.high) + '.'];
  how.push(lead.half ? 'The low end is half of the stated figure, our assumption.' : lead.lowText, ...all.map(x => x.upper));
  return { fte, how: how.filter(Boolean).join(' ') };
}

/** Why a row has no rank, or null when it has one. */
export function unrankedReason(c) {
  if (c.readings.some(r => r.engineering_share)) return 'Assumed engineering share';
  if (c.readings.some(r => r.type === 'code_share')) return 'Counts all product R&D staff as engineers';
  const why = [c.report === 'secondhand' && 'secondhand report', !c.credits_agents && 'credits AI in general'].filter(Boolean);
  return why.length ? cap(why.join(', ')) : null;
}

export function buildAgents(input = readJ(INPUT), params = readJ('core/params.json')) {
  const year = num(params.fte_hours_year.value);
  return {
    meta: {
      title: 'Agent FTE at well-known companies',
      built: input.updated,
      method_version: params.method_version,
      formula: 'EEH = humans + agent FTE. Agent FTE converts public statements about one agent program or one function.',
      rules: [
        'Ranked rows follow one rule per type of statement. Unranked code share rows carry an assumed engineering share per company, which is why they have no rank.',
        'A stated FTE or stated hours figure is taken as given for the mid and the high. Stated hours divide by ' + year + ' hours a year. The low end is half of the stated figure, which is an assumption.',
        'A count of agent output (merged pull requests, resolved tickets) is priced at the registered EEH hours per unit and divides by ' + year + '. The low end prices a pull request as a commit and a ticket at its registered low.',
        'A share of code, or a stated output uplift, is multiplied by the number of engineers. Where no engineer count is published, a registered range for the engineering share sets the band.',
        'Where a company has two or more readings, the mid is the lowest reading and the highest reading sets the top of the band. The scan blend rule does not apply.',
        ...SOURCE_RULES,
        'Code shares said at different dates each use the staff of their own date. The per 100 figure and both ends of its range use one staff count, that of the statement that sets the mid.',
        'The chart sorts by AI employees in total or per 100 staff. Rank numbers count only the rows without an asterisk.'
      ],
      floors: FLOORS,
      unranked_note: UNRANKED_NOTE,
      input: INPUT,
      research: 'docs/research/agents-famous.md',
      dropped: input.dropped
    },
    companies: input.companies.map(c => {
      const { fte, how } = band(c, params), reason = unrankedReason(c);
      const src = [...c.readings.map(r => r.url), ...c.readings.map(r => r.window_url), c.also, c.staff.url, ...c.readings.map(r => r.staff && r.staff.url), c.flag && c.flag.url].filter(Boolean);
      return {
        id: c.id, name: c.name, program: c.program,
        humans: c.staff.value, humans_note: c.staff.note,
        agent_fte: fte, statement: c.statement, how, confidence: c.confidence,
        ranked: !reason, assumed_engineering_share: c.readings.some(r => r.type === 'code_share'),
        ...(reason && { unranked_reason: reason }),
        ...(c.readings.some(r => r.upper) && { upper_reading: true }),
        ...(c.chart_note && { chart_note: c.chart_note }),
        ...(c.flag && { flag: { code: c.flag.code, text: c.flag.text } }),
        src: [...new Set(src)],
        ...(c.logo && { logo: c.logo })
      };
    })
  };
}

const sig2 = x => (x >= 100 ? num(Math.round(x)) : x.toPrecision(2));

/** The two orders of the chart. The page and both images use the same names. */
export const ORDERS = { total: r => r.fte.mid, per100: r => r.per100.mid };

/** Rows for the charts and the README, largest first in the asked order. A row with a reason keeps its place and gets no rank. */
export function rows(agents, order = 'total') {
  const all = agents.companies.map(c => {
    const k = 100 / c.humans, f = c.agent_fte, per100 = { low: f.low * k, mid: f.mid * k, high: f.high * k };
    return {
      id: c.id, name: c.name, program: c.program, note: c.chart_note || null, reason: c.unranked_reason || null, fte: f, staff: c.humans, per100,
      display: { fte: num(f.mid), fte_low: num(f.low), fte_high: num(f.high), staff: num(c.humans), per100: sig2(per100.mid), per100_low: sig2(per100.low), per100_high: sig2(per100.high) }
    };
  });
  let n = 0;
  return all.sort((a, b) => ORDERS[order](b) - ORDERS[order](a)).map(r => ({ rank: r.reason ? null : ++n, ...r }));
}

export const chartJs = agents => '// Generated by scripts/build-agents.mjs from the same rows as web/data/agents.json. Do not edit.\nwindow.COMPANIES = '
  + JSON.stringify({ built: agents.meta.built, subtitle: SUBTITLE, unranked_note: UNRANKED_NOTE, definition: DEFINITION, floors: FLOORS, total: rows(agents, 'total'), per100: rows(agents, 'per100') }, null, 1) + ';\n';

export function readmeTables(agents) {
  const all = rows(agents), ranked = all.filter(r => r.rank), unranked = all.filter(r => !r.rank);
  const nums = r => [r.display.fte, r.display.fte_low + ' to ' + r.display.fte_high, r.display.staff, r.display.per100].join(' | ') + ' |';
  return {
    ranked: ['| Rank | Company | Agent program | AI employees | Range | Staff | Per 100 staff |', '|---|---|---|---|---|---|---|',
      ...ranked.map(r => '| ' + r.rank + ' | ' + r.name + ' | ' + r.program + (r.note ? '. ' + r.note : '') + ' | ' + nums(r))].join('\n'),
    unranked: ['| Company | Why it has no rank | AI employees | Range | Staff | Per 100 staff |', '|---|---|---|---|---|---|',
      ...unranked.map(r => '| ' + r.name + ' | ' + r.reason + ' | ' + nums(r))].join('\n')
  };
}

/** README text with both generated tables in place. */
export function readmeWith(text, agents) {
  const t = readmeTables(agents);
  for (const k of Object.keys(t)) {
    const re = new RegExp('(<!-- companies ' + k + ' start[^>]*-->\\n)[\\s\\S]*?(<!-- companies ' + k + ' end -->)');
    if (!re.test(text)) throw new Error('README has no block for the ' + k + ' company table');
    text = text.replace(re, (_, a, b) => a + '\n' + t[k] + '\n\n' + b);
  }
  return text;
}

/** Every generated file, as { path: text }. */
export function outputs() {
  const agents = buildAgents();
  return {
    'web/data/agents.json': JSON.stringify(agents, null, 1) + '\n',
    'companies/data/companies.js': chartJs(agents),
    'README.md': readmeWith(readText('README.md'), agents)
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check');
  for (const [p, text] of Object.entries(outputs())) {
    const same = fs.existsSync(new URL(p, root)) && readText(p) === text;
    if (!same && !check) fs.writeFileSync(new URL(p, root), text);
    if (!same && check) process.exitCode = 1;
    console.log((same ? 'same     ' : check ? 'stale    ' : 'written  ') + p);
  }
}
