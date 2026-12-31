#!/usr/bin/env node
// Employee Equivalent Headcount CLI
// Scans your local Claude Code, Codex and git history read only, then writes an eeh.profile/1 file of counts.
// Nothing leaves your machine. This program imports no network module and starts no process other than git.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { compute, fmt, DEPARTMENTS, DEPARTMENT_LABELS } from '../core/ee.js';
import { validate } from '../core/validate.js';
import { seal } from '../core/integrity.js';
import { scanClaude, listClaudeFiles } from './scan-claude.js';
import { scanCodex } from './scan-codex.js';
import { GitScanner } from './scan-git.js';
import { assemble, ordered } from './assemble.js';
import { countSkills } from './scan-skills.js';
import { renderReport } from './report.js';
import { LEDGER_PRIVACY } from './ledger.js';
import { buildLedger, mergeLedgers, readPair, mergeWindow, defaultHumans } from './merge.js';
import { ledgerPathFor } from './ledger.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const readJSON = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const VERSION = readJSON('package.json').version;
const BANNER = 'Employee Equivalent Headcount';

const HELP = `${BANNER}

Usage: eeh [options]
       eeh merge <profile.json> <profile.json> ... [--out <file>] [--humans <n>]

  --days <n>          window in days back from today (default 90)
  --now <date>        last day of the window, like 2026-12-30 (default today). Use the same --now and --days
                      on every machine you want to merge
  --humans <n>        people on the team (default 1, in a merge the largest one in the profiles)
  --archetype <a>     solo_builder, agency or saas_startup
  --country <ISO3>    use that country's OECD hours per worker (default OECD average)
  --out <file>        profile output (default eeh-profile.json)
  --report [file]     also write a local HTML report (default eeh-report.html)
  --ledger [file]     also write a local merge ledger for eeh merge (default next to --out, eeh-profile.ledger.json)
  --include-tmp       include temp folder projects (skipped by default)
  --exclude <word>    skip projects and repos whose folder contains this word (repeatable)
  --no-git            skip git
  --no-codex          skip Codex logs
  --quiet             no progress on stderr
  --help              this text

Reads ~/.claude/projects, ~/.codex/sessions and the git repos your agents worked in.
Keeps counts only. Nothing leaves your machine.

eeh merge combines scans from several machines. Scan every machine over the same dates with --ledger, copy
each profile with its .ledger.json file to one machine, then run eeh merge on the profiles. Profiles that cover
different windows are refused. Sessions, subagent runs, tool calls, commits and pull requests count once. A page
written in an agent session counts once by its hashed path, so two folder paths count as two pages. Bulk page counts from git travel with their commit.
Give the team size with --humans. Without it the merge uses the largest one in the profiles and says so.
It writes eeh-merged.json and eeh-merged.ledger.json.`;

export function parseArgs(argv) {
  const o = { days: 90, humans: 1, humansGiven: false, out: 'eeh-profile.json', report: null, ledger: null, includeTmp: false, exclude: [], git: true, codex: true, quiet: false,
    claudeDir: null, codexDir: null, home: null, now: null, threads: null, archetype: null, country: null, help: false, blameBudget: 100 };
  const need = (i, f) => { if (i + 1 >= argv.length) throw new Error(f + ' needs a value'); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--days': o.days = +need(i, a); i++; break;
      case '--humans': o.humans = +need(i, a); o.humansGiven = true; i++; break;
      case '--archetype': o.archetype = need(i, a); i++; break;
      case '--country': o.country = need(i, a).toUpperCase(); i++; break;
      case '--out': o.out = need(i, a); i++; break;
      case '--report': o.report = (argv[i + 1] && !argv[i + 1].startsWith('--')) ? argv[++i] : 'eeh-report.html'; break;
      case '--ledger': o.ledger = (argv[i + 1] && !argv[i + 1].startsWith('--')) ? argv[++i] : true; break;
      case '--include-tmp': o.includeTmp = true; break;
      case '--exclude': o.exclude.push(need(i, a).toLowerCase()); i++; break;
      case '--no-git': o.git = false; break;
      case '--no-codex': o.codex = false; break;
      case '--quiet': o.quiet = true; break;
      case '--claude-dir': o.claudeDir = need(i, a); i++; break;
      case '--codex-dir': o.codexDir = need(i, a); i++; break;
      case '--home': o.home = need(i, a); i++; break;
      case '--now': o.now = need(i, a); i++; break;
      case '--threads': o.threads = +need(i, a); i++; break;
      case '--blame-budget': o.blameBudget = +need(i, a); i++; break;
      case '-h': case '--help': o.help = true; break;
      default: throw new Error('Unknown option ' + a.slice(0, 40) + '. Run eeh --help.');
    }
  }
  if (!(o.days >= 1 && o.days <= 3650)) throw new Error('--days must be between 1 and 3650');
  if (!(Number.isInteger(o.humans) && o.humans >= 1)) throw new Error('--humans must be a whole number, 1 or more');
  return o;
}

const iso = t => new Date(t).toISOString().slice(0, 10);
const r1 = x => Math.round(x * 10) / 10;

/** Read the first 64 KB of each session file for its working folder and start time. Used to start git early. */
function prepass(files) {
  const dirs = new Set();
  let first = 0;
  const buf = Buffer.alloc(65536);
  for (const f of files) {
    if (f.sub) continue;
    let fd;
    try {
      fd = fs.openSync(f.file, 'r');
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      const s = buf.toString('utf8', 0, n);
      const m = s.match(/"cwd":"((?:[^"\\]|\\.)*)"/);
      if (m) dirs.add(JSON.parse('"' + m[1] + '"'));
      const t = s.match(/"timestamp":"([0-9T:.\-Z]+)"/);
      if (t) { const v = Date.parse(t[1]); if (v && (!first || v < first)) first = v; }
    } catch {} finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  }
  return { dirs, first };
}

export async function run(o, io = { out: s => process.stdout.write(s), err: s => process.stderr.write(s) }) {
  const t0 = Date.now();
  const home = o.home || os.homedir();
  const claudeDir = o.claudeDir || path.join(home, '.claude', 'projects');
  const codexDir = o.codexDir || path.join(home, '.codex', 'sessions');
  const now = o.now ? Date.parse(o.now + 'T23:59:59Z') : Date.now();
  const cutoff = now - o.days * 864e5;
  // With --now the window is pinned to [now - days, now] and nothing after now counts, so scans of the same dates merge.
  const until = o.now ? now : Infinity;
  const params = readJSON('core/params.json');
  const baselines = readJSON('core/baselines.json');
  const schema = readJSON('schema/profile.schema.json');
  const notes = [];
  const say = s => { if (!o.quiet) io.err(s); };
  const tty = !o.quiet && process.stderr.isTTY;

  say(BANNER + '\nScanning locally, read only. Nothing leaves this machine.\n');

  // Start git early on the folders sessions started in, so it runs while the logs stream.
  const listed = listClaudeFiles(claudeDir, { includeTmp: o.includeTmp, exclude: o.exclude, cutoff });
  const pre = prepass(listed.files);
  const sinceT = Math.max(cutoff, pre.first || cutoff);
  let gitScan = null;
  if (o.git) {
    gitScan = new GitScanner({ since: new Date(sinceT).toISOString(), until: o.now ? new Date(now).toISOString() : null, exclude: o.exclude, includeTmp: o.includeTmp, home, blameBudgetMs: o.blameBudget * 1e3 });
    gitScan.add(pre.dirs);
  }

  let lastPct = -1;
  const claude = await scanClaude({ root: claudeDir, cutoff, until, includeTmp: o.includeTmp, exclude: o.exclude, threads: o.threads, ledger: !!o.ledger,
    onProgress: (db, tb, df, tf) => {
      const pct = tb ? Math.floor(db / tb * 100) : 100;
      if (pct === lastPct) return;
      lastPct = pct;
      if (tty) io.err(`\r  Claude Code logs ${pct}% (${df} of ${tf} files)   `);
      else if (pct % 25 === 0) say(`  Claude Code logs ${pct}%\n`);
    } });
  if (tty) io.err('\n');
  say(`  Claude Code: ${claude.sessions} sessions, ${claude.subagentRuns} subagent runs, ${(claude.bytes / 1e9).toFixed(1)} GB in ${((Date.now() - t0) / 1e3).toFixed(0)}s\n`);

  let codex = null;
  if (o.codex) {
    codex = scanCodex({ root: codexDir, cutoff, until, exclude: o.exclude, ledger: !!o.ledger });
    if (codex.root_found) say(`  Codex: ${codex.sessions} sessions\n`);
    if (codex.filesSkippedZst) notes.push(`${codex.filesSkippedZst} compressed Codex files skipped. This Node has no zstd. Node 22.15 or newer reads them.`);
  }

  let git = null;
  if (gitScan) {
    gitScan.add(claude.cwds);
    gitScan.add(claude.writeDirs);
    if (codex) gitScan.add(codex.cwds);
    say(`  Git: reading ${gitScan.repos.size} repos your agents worked in\n`);
    git = await gitScan.finish();
    if (git.gitMissing) notes.push('git was not found, so code lines come from agent writes and are marked inferred.');
    say(`  Git: ${git.commits} commits, ${git.blameFiles} files checked at HEAD\n`);
  }

  // Window
  const firsts = [claude.first, codex && codex.first].filter(Boolean);
  const lasts = [claude.last, codex && codex.last].filter(Boolean);
  const logFrom = Math.max(cutoff, firsts.length ? Math.min(...firsts) : cutoff);
  // --now pins the window to the dates asked for, whatever day the first log falls on, so machines scanned with the
  // same --days and --now share one window and can merge. Without --now the window starts at the first log.
  const from = o.now ? cutoff : logFrom;
  const to = o.now ? now : (lasts.length ? Math.max(now, ...lasts) : now);
  const days = o.now ? o.days : Math.max(1, Math.min(o.days, Math.ceil((to - from) / 864e5)));
  const logDays = Math.max(1, Math.min(o.days, Math.ceil((to - logFrom) / 864e5)));
  if (logDays < o.days) notes.push(o.now
    ? `Your logs go back ${logDays} days. The window stays at the ${o.days} days you asked for, so scans from other machines over the same dates can merge.`
    : `Your logs go back ${days} days, so the window is ${days} days out of the ${o.days} you asked for.`);

  // Agents
  const minuteCounts = new Map(claude.minuteCounts);
  if (codex) for (const ms of codex.minuteSets) for (const mm of ms) minuteCounts.set(mm, (minuteCounts.get(mm) || 0) + 1);
  const conc = [...minuteCounts.values()].sort((a, b) => a - b);
  const peak = conc.length ? conc[Math.min(conc.length - 1, Math.floor(conc.length * 0.99))] : 0;
  let outTok = 0; for (const v of claude.usage.values()) outTok += v;
  if (codex) outTok += codex.outputTokens;
  const activeMs = claude.activeMs + (codex ? codex.activeMs : 0);
  const agents = {
    sessions: claude.sessions + (codex ? codex.sessions : 0),
    subagent_runs: claude.subagentRuns,
    active_hours: r1(activeMs / 36e5),
    peak_parallel: peak,
    output_tokens: outTok,
    tool_calls: claude.toolCalls + (codex ? codex.toolCalls : 0)
  };

  // Artifacts
  const events = claude.artifacts.concat(codex ? codex.artifacts : []);
  if (git && git.used && !git.blame_complete) notes.push('Some files were too slow or not on the current branch to check line by line. Their surviving lines use the share seen in the checked files and are marked inferred.');

  // Skills
  const roots = new Set([home]);
  for (const c of claude.cwds) roots.add(c);
  if (codex) for (const c of codex.cwds) roots.add(c);
  if (gitScan) for (const r of gitScan.repos.keys()) roots.add(r);
  const skills = countSkills([...roots].filter(r => !o.exclude.some(k => r.toLowerCase().includes(k))));

  // Departments
  const deptMs = {};
  for (const src of [claude.deptMs, codex ? codex.deptMs : {}]) for (const [d, v] of Object.entries(src)) deptMs[d] = (deptMs[d] || 0) + v;
  const { departments } = assemble({ events, git, prs: claude.prLinks.size, codeLines: claude.codeLines + (codex ? codex.codeLines : 0), deptMs, skillsByDept: skills.byDept }, params);

  // Coverage
  const cov = {};
  if (claude.root_found && claude.filesTotal) cov.claude_code = claude.filesOk / claude.filesTotal;
  if (codex && codex.root_found && codex.filesTotal) cov.codex = codex.filesOk / codex.filesTotal;
  if (git && git.used) {
    const blameShare = git.blameNet + git.unblamedNet > 0 ? git.blameNet / (git.blameNet + git.unblamedNet) : 1;
    cov.git = git.coverage * (0.5 + 0.5 * blameShare);
  }
  const covVals = Object.values(cov);
  const coverage = covVals.length ? covVals.reduce((a, b) => a + b, 0) / covVals.length : 0;
  const rc = x => Math.round(Math.min(1, Math.max(0, x)) * 100) / 100;

  let profile = {
    schema: 'eeh.profile/1',
    generator: { name: 'Employee Equivalent Headcount', url: 'https://github.com/darnoux/employee-equivalent-headcount', version: VERSION },
    method_version: params.method_version,
    window: { from: iso(from), to: iso(to), days },
    humans: o.humans,
    sources: {
      claude_code: cov.claude_code !== undefined ? { used: true, coverage: rc(cov.claude_code) } : { used: false },
      codex: cov.codex !== undefined && codex.sessions ? { used: true, coverage: rc(cov.codex) } : { used: false },
      git: cov.git !== undefined ? { used: true, coverage: rc(cov.git) } : { used: false },
      self_report: { used: false }
    },
    agents,
    departments,
    coverage: rc(coverage)
  };
  if (o.archetype) profile.archetype = o.archetype;
  if (o.country) profile.fte_country = o.country;
  // Stable key order for readers
  profile = ordered(profile);

  const v = validate(schema, profile);
  if (!v.ok) {
    io.err('The profile did not pass the schema check, so nothing was written.\n' + v.errors.slice(0, 10).join('\n') + '\n');
    return { ok: false, errors: v.errors };
  }
  profile = seal(profile);
  const result = compute(profile, params, baselines);
  const ranked = compute(profile, params, baselines, { measuredOnly: true });

  if (o.out) fs.writeFileSync(o.out, JSON.stringify(profile, null, 2) + '\n');
  let ledgerPath = null;
  if (o.ledger) {
    ledgerPath = o.ledger === true ? ledgerPathFor(o.out || 'eeh-profile.json') : o.ledger;
    fs.writeFileSync(ledgerPath, JSON.stringify(buildLedger({ profile, claude, codex, git, skillsByDept: skills.byDept })) + '\n');
  }
  let reportPath = null;
  if (o.report) { fs.writeFileSync(o.report, renderReport(profile, result, ranked)); reportPath = o.report; }

  const secs = (Date.now() - t0) / 1e3;
  // Show where files went without echoing folders outside the current one.
  const shown = f => { const r = path.relative(process.cwd(), path.resolve(f)); return r && !r.startsWith('..') && !path.isAbsolute(r) ? r : path.basename(f); };
  const lines = [];
  lines.push('');
  lines.push(BANNER);
  lines.push('');
  lines.push(...headLines(result, o.humans, days));
  lines.push('');
  lines.push('  Org chart (full-time equivalents, mid and range)');
  for (const d of DEPARTMENTS) {
    const r = result.departments[d];
    if (r.blend === 'none') continue;
    lines.push(`    ${DEPARTMENT_LABELS[d].padEnd(26)} ${r.display.mid.padStart(6)}   ${r.display.band.padEnd(18)} ${r.confidence}`);
  }
  lines.push('');
  lines.push(rankingLine(result, ranked));
  lines.push(`  Agent work: ${agents.sessions} sessions, ${agents.subagent_runs} subagent runs, ${fmt(agents.active_hours)} active hours, up to ${agents.peak_parallel} agents at once.`);
  lines.push(`  Output tokens ${fmt(agents.output_tokens)} (shown for context only, they add nothing to the headcount).`);
  lines.push(`  Coverage ${Math.round(profile.coverage * 100)}%. Scan took ${secs.toFixed(0)}s.`);
  for (const f of result.flags) lines.push('  Note: ' + f.message);
  for (const n of notes) lines.push('  Note: ' + n);
  lines.push('');
  if (o.out) lines.push(`  Profile written to ${shown(o.out)}. It holds counts only. Open it to see every field.`);
  if (reportPath) lines.push(`  Report written to ${shown(reportPath)}.`);
  if (ledgerPath) lines.push(`  Merge ledger written to ${shown(ledgerPath)}, for eeh merge. ${LEDGER_PRIVACY}`);
  lines.push('  Nothing was sent anywhere.');
  if (!o.humansGiven) lines.push('  Team size is 1, because --humans was not given. For a team, run again with --humans <n>.');
  lines.push('');
  io.out(lines.join('\n') + '\n');
  return { ok: true, profile, result, ranked, secs, debug: { claude: { files: claude.filesTotal, ok: claude.filesOk, bytes: claude.bytes, skippedTmp: claude.skippedTmp, skippedBig: claude.skippedBig }, git: git && Object.fromEntries(Object.entries(git).filter(([, x]) => typeof x !== 'object')), codex: codex && { sessions: codex.sessions, files: codex.filesTotal } } };
}

/**
 * The top lines of the terminal summary. Output-only status prints the one output-only reading (in the headline) and
 * no EEH figure that contradicts it.
 */
export function headLines(result, humans, days) {
  const d = result.display, out = [`  ${d.headline}   (confidence ${result.confidence})`];
  if (d.status === 'output_only') {
    out.push(`  No agent time was scanned over ${days} days, so there is no EEH yet. Run a scan that includes your agent logs to get one.`);
    return out;
  }
  out.push(`  ${humans} human${humans > 1 ? 's' : ''} plus agents worth ${fmt(result.agent_ee.mid)} full-time people over ${days} days. Leverage ${d.leverage}.`);
  if (d.unchecked) out.push(`  Departments with output but no scanned agent time add an output-only reading of ${d.unchecked}, range ${d.unchecked_band}. Unchecked, outside EEH and the rankings.`);
  return out;
}

/** The ranking line: the measured-only EEH, or none when there is no EEH to rank. */
export function rankingLine(result, ranked) {
  return result.display.status !== 'eeh' || ranked.display.status !== 'eeh'
    ? '  Ranking number: none. The rankings take EEH only.'
    : `  Ranking number (measured inputs only): EEH ${ranked.display.eeh}, range ${ranked.display.band}`;
}

/** eeh merge <profile.json> ... : one merged profile from several machines. */
export function parseMergeArgs(argv) {
  const o = { files: [], out: 'eeh-merged.json', humans: null, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') { if (i + 1 >= argv.length) throw new Error('--out needs a value'); o.out = argv[++i]; }
    else if (a === '--humans') { o.humans = +argv[++i]; if (!(Number.isInteger(o.humans) && o.humans >= 1)) throw new Error('--humans must be a whole number, 1 or more'); }
    else if (a === '--quiet') o.quiet = true;
    else if (a.startsWith('--')) throw new Error('Unknown option ' + a.slice(0, 40) + '. Run eeh --help.');
    else o.files.push(a);
  }
  if (o.files.length < 2) throw new Error('eeh merge needs two or more profile files.');
  return o;
}

export function runMerge(o, io = { out: s => process.stdout.write(s), err: s => process.stderr.write(s) }) {
  const params = readJSON('core/params.json');
  const baselines = readJSON('core/baselines.json');
  const schema = readJSON('schema/profile.schema.json');
  let entries;
  try { entries = o.files.map(f => readPair(f, schema, params)); }
  catch (e) { io.err(e.message + ' Nothing was written.\n'); return { ok: false, error: e.message }; }
  try { mergeWindow(entries.map(e => e.profile.window)); }
  catch (e) { io.err(e.message + ' Nothing was written.\n'); return { ok: false, error: e.message }; }
  // Team size: --humans, or the largest one in the profiles. Without --humans the CLI says which number it used and asks.
  if (!o.humans) io.err('No --humans given, so the merge uses ' + defaultHumans(entries.map(e => e.profile)) + ', the largest team size in the profiles. Is that your team? If not, run the merge again with --humans <n>.\n');
  const { profile, ledger, machines } = mergeLedgers(entries, params, { humans: o.humans });
  const v = validate(schema, profile);
  if (!v.ok) { io.err('The merged profile did not pass the schema check, so nothing was written.\n' + v.errors.slice(0, 10).join('\n') + '\n'); return { ok: false, errors: v.errors }; }
  fs.writeFileSync(o.out, JSON.stringify(profile, null, 2) + '\n');
  const lp = ledgerPathFor(o.out);
  fs.writeFileSync(lp, JSON.stringify(ledger) + '\n');
  const result = compute(profile, params, baselines);
  const lines = ['', BANNER, '', `  ${result.display.headline}   (confidence ${result.confidence})`, ''];
  for (const m of machines) lines.push(`  ${m.label.padEnd(11)} ${m.sessions} sessions, ${m.subagent_runs} subagent runs, ${m.commits} commits, ${m.prs_merged} pull requests kept, ${m.duplicates} duplicates dropped`);
  lines.push('', `  Merged profile written to ${path.basename(o.out)}, its ledger to ${path.basename(lp)}. Nothing was sent anywhere.`, '');
  if (!o.quiet) io.out(lines.join('\n') + '\n');
  return { ok: true, profile, ledger, machines, result };
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv[2] === 'merge') {
    let m;
    try { m = parseMergeArgs(process.argv.slice(3)); }
    catch (e) { process.stderr.write(e.message + '\n'); process.exit(2); }
    process.exit(runMerge(m).ok ? 0 : 1);
  }
  let o;
  try { o = parseArgs(process.argv.slice(2)); }
  catch (e) { process.stderr.write(e.message + '\n'); process.exit(2); }
  if (o.help) { process.stdout.write(HELP + '\n'); process.exit(0); }
  run(o).then(r => {
    if (process.env.EEH_DEBUG && r.debug) process.stderr.write(JSON.stringify(r.debug) + '\n');
    process.exit(r.ok ? 0 : 1);
  }).catch(e => { process.stderr.write('eeh failed: ' + (e && e.message ? e.message.slice(0, 200) : 'unknown error') + '\n'); process.exit(1); });
}
