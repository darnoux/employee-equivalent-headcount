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
/** Version of the company figures. Scans have their own version in core/params.json. */
export const COMPANY_METHOD = '1.3.0';
/** The images print the reason under the company name, the page prints it under the bar. */
export const UNRANKED_NOTE = '* No rank. The reason is printed under the name.';
export const UNRANKED_NOTE_PAGE = '* No rank. The reason is printed under the bar.';
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
/** A count in words, digits from 21 on. */
export const word = n => WORDS[n] || String(n);
export const subtitle = n => word(n) + ' companies with a public statement about an agent program, 2025 and 2026.';
/** Mid hours for one merged agent pull request, company figures only. The low and the high come from core/params.json, which stays as it is. */
export const PR_MID = 6.85;
/** The images hold this many rows at a readable size. They keep every ranked row and fill up with the largest rows without a rank. */
export const IMAGE_ROWS = 14;
export const PR_NOTE = 'The hours per merged agent pull request are assumptions. The low is the hours of a commit (4.163). The mid (6.85) is our division of an estimate by one company, Delivery Hero, 250,000 hours over 100 merges a day x 365. The high (20.865) is a human rate derived from LinearB data.';
export const TICKET_NOTE = 'The hours per ticket come from 25, 20 and 13 tickets per agent per day, which is our assumption.';
export const YEAR_NOTE = '1,736 hours is our convention. A full time figure given by a company is taken as stated, its own working year can differ.';
/** Set on 31 Dec 2026, after the first version of these figures was public. */
export const SOURCE_RULES = [
  'R1. A cumulative count is annualised over its own window (count x 365 / days).',
  'R2. Staff is the count closest to the date of the statement, from the cited source. A target is no count. A statement with no date gets no rank. An undated page takes the date of the company\'s own dated post that links it.',
  'R3. A ranked row needs a statement by the company, or a readable direct report of it, that credits agents. A figure published only by a supplier does not qualify. Without such a statement the row has no rank and the reason is printed.',
  'R4. Code share rows use the registered engineering range only. No hidden factors.'
];
/** The unit, one line each. The chart prints both, the README and the method docs carry the same words. */
export const DEFINITION = ['One AI employee is 1,736 hours of accepted work a year, the average hours a worker puts in (OECD 2025).', 'EEH is people plus AI employees.'];
export const FLOORS = 'Each figure covers one agent program or one function. Other AI work at the company is left out. The range comes from our assumptions.';
const HOURS = {
  prs_merged: a => ({ low: a.commits.hours.mid, mid: PR_MID, high: a.prs_merged.hours.mid }),
  tickets_resolved: a => a.tickets_resolved.hours
};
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
    const span = r.window ? days(r.window) : r.window_days, perYear = span ? 365 / span : r.times_a_year;
    const n = r.quantity * perYear * (r.accepted_share ?? 1), h = HOURS[r.unit](artifacts);
    return {
      low: n * h.low / year, mid: n * h.mid / year, high: n * h.high / year,
      how: amount(n >= 100 ? Math.round(n) : n) + ' ' + UNIT_TEXT[r.unit][0] + ' a year' + (span ? ' (a count over ' + num(span) + ' days x 365 / ' + num(span) + ')' : '')
        + ' x ' + num(h.mid) + ' h per ' + UNIT_TEXT[r.unit][1] + ' / ' + num(year),
      lowText: r.unit === 'prs_merged' ? 'The low end prices each pull request as a commit (' + num(h.low) + ' h), the high end at the human rate (' + num(h.high) + ' h).' : 'The low end uses ' + num(h.low) + ' h per ticket.'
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
  const why = [c.readings.some(r => r.share_covers) && 'rate covers only ' + c.readings.find(r => r.share_covers).share_covers, c.readings.some(r => !r.date) && 'no date', c.report === 'secondhand' && 'secondhand report', c.report === 'supplier' && 'figure published by its supplier', !c.credits_agents && 'credits AI in general'].filter(Boolean);
  return why.length ? cap(why.join(', ')) : null;
}

export function buildAgents(input = readJ(INPUT), params = readJ('core/params.json')) {
  const year = num(params.fte_hours_year.value);
  return {
    meta: {
      title: 'Agent FTE at well-known companies',
      built: input.updated,
      method_version: COMPANY_METHOD,
      formula: 'EEH = humans + agent FTE. Agent FTE converts public statements about one agent program or one function.',
      rules: [
        'Ranked rows follow one rule per type of statement. Unranked code share rows carry an assumed engineering share per company, which is why they have no rank.',
        'A stated FTE or stated hours figure is taken as given for the mid and the high. Stated hours divide by ' + year + ' hours a year. The low end is half of the stated figure, which is an assumption.',
        'A count of agent output (merged pull requests, resolved tickets) is multiplied by hours per unit and divides by ' + year + '. The resolved share has to cover the whole count, otherwise the row has no rank.',
        PR_NOTE,
        TICKET_NOTE,
        YEAR_NOTE,
        'A share of code, or a stated output uplift, is multiplied by the number of engineers. Where no engineer count is published, a registered range for the engineering share sets the band.',
        'Where a company has two or more readings, the mid is the lowest reading and the highest reading sets the top of the band. The scan blend rule does not apply.',
        ...SOURCE_RULES,
        'Code shares said at different dates each use the staff of their own date. The per 100 figure and both ends of its range use one staff count, that of the statement that sets the mid.',
        'The chart sorts by AI employees in total or per 100 staff. Rank numbers count only the rows without an asterisk.'
      ],
      floors: FLOORS,
      unranked_note: UNRANKED_NOTE_PAGE,
      input: INPUT,
      research: 'docs/research/agents-famous.md',
      dropped: input.dropped
    },
    companies: input.companies.map(c => {
      const { fte, how } = band(c, params), reason = unrankedReason(c);
      const src = [...c.readings.map(r => r.url), ...c.readings.map(r => r.window_url), ...c.readings.map(r => r.date_url), c.also, c.staff.url, ...c.readings.map(r => r.staff && r.staff.url), c.flag && c.flag.url].filter(Boolean);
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
  + JSON.stringify({ built: agents.meta.built, subtitle: subtitle(agents.companies.length), image_rows: IMAGE_ROWS, unranked_note: UNRANKED_NOTE, definition: DEFINITION, floors: FLOORS, total: rows(agents, 'total'), per100: rows(agents, 'per100') }, null, 1) + ';\n';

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

/** Sentences in the README that carry a count. */
export function readmeCounts(agents) {
  const n = agents.companies.length, k = agents.companies.filter(c => c.ranked).length;
  return {
    alt: `Companies by number of AI employees. ${word(k)} with a rank and the ${word(Math.min(n, IMAGE_ROWS) - k).toLowerCase()} largest of the ${word(n - k).toLowerCase()} without one`,
    caption: '<b>Companies.</b> ' + subtitle(n),
    norank: `${word(n - k)} more companies have no rank. The table gives the reason for each. The charts mark them with an asterisk.`
  };
}

/** README text with the generated tables and counts in place. */
export function readmeWith(text, agents) {
  const t = readmeTables(agents), n = readmeCounts(agents);
  const put = (re, to, what) => { if (!re.test(text)) throw new Error('README has no place for the ' + what); text = text.replace(re, to); };
  for (const k of Object.keys(t)) put(new RegExp('(<!-- companies ' + k + ' start[^>]*-->\\n)[\\s\\S]*?(<!-- companies ' + k + ' end -->)'), (_, a, b) => a + '\n' + t[k] + '\n\n' + b, k + ' company table');
  put(/(<img src="companies\/png\/ranking-total-1200x1500\.png" alt=")[^"]*/, (_, a) => a + n.alt, 'alt text');
  put(/<b>Companies\.<\/b> \w+ companies with [^.]*\./, () => n.caption, 'caption');
  put(/^\w+ more companies have no rank.*$/m, () => n.norank, 'count without a rank');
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
