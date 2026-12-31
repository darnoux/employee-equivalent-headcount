// CLI tests for Employee Equivalent Headcount
// Builds a synthetic home folder with Claude Code, Codex and git data full of canary strings, runs the scanner,
// then checks the counts and that no canary reaches the profile, the report, stdout or stderr.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validate } from '../core/validate.js';
import { check } from '../core/integrity.js';
import { parsePatch } from '../cli/scan-codex.js';
import { tally } from '../cli/scan-pages.js';
import { classifyTool, deptFromWords } from '../cli/classify.js';
import { scanFile } from '../cli/scan-claude.js';
import { GitScanner } from '../cli/scan-git.js';
import { scanTmp } from '../scripts/lib/scan-tmp.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test', 'fixtures');
const CLI = path.join(ROOT, 'cli', 'index.js');
const CANARIES = JSON.parse(fs.readFileSync(path.join(FIX, 'CANARIES.json'), 'utf8'));
const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'profile.schema.json'), 'utf8'));

function sh(cmd, args, opts) {
  const r = spawnSync(cmd, args, Object.assign({ encoding: 'utf8' }, opts));
  if (r.status !== 0) throw new Error(cmd + ' ' + args.join(' ') + ' failed: ' + r.stderr);
  return r.stdout;
}

function buildHome() {
  const real = scanTmp('eeh-home-');
  const repo = path.join(real, 'CanaryRepoZeta');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'test'), { recursive: true });
  fs.writeFileSync(path.join(real, '.gitconfig'), '[user]\n\temail = canary.person@example.com\n\tname = Canary Person\n[init]\n\tdefaultBranch = main\n');
  const env = Object.assign({}, process.env, { HOME: real, GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_DATE: '2026-12-10T10:30:00Z', GIT_COMMITTER_DATE: '2026-12-10T10:30:00Z' });
  sh('git', ['init', '-q'], { cwd: repo, env });
  fs.writeFileSync(path.join(repo, 'src', 'canary_secret_module.js'), '// CANARY_PROMPT_7f3a\nconst k="sk-ant-CANARYKEY0000000000000000";\nexport const a=1;\n');
  fs.writeFileSync(path.join(repo, 'test', 'canary.test.js'), "test('CanaryClientCorp works', () => {});\ntest('second', () => {});\n");
  fs.writeFileSync(path.join(repo, 'package-lock.json'), '{\n"a": 1\n}\n');
  sh('git', ['add', '-A'], { cwd: repo, env });
  sh('git', ['commit', '-q', '-m', 'CanaryClientCorp work for canary.person@example.com'], { cwd: repo, env });
  // Three commits that only touch notes: two bug fixes by subject, one that only looks like one.
  for (const [i, msg] of [[1, 'fix(ui): canary button'], [2, 'Hotfix for the CanaryClientCorp export'], [3, 'fixtures for later']]) {
    fs.writeFileSync(path.join(repo, 'notes-' + i + '.md'), 'note ' + i + '\n');
    sh('git', ['add', '-A'], { cwd: repo, env });
    sh('git', ['commit', '-q', '-m', msg], { cwd: repo, env });
  }
  fs.writeFileSync(path.join(repo, 'src', 'synced.js'), 'x\n'.repeat(50));
  sh('git', ['add', '-A'], { cwd: repo, env });
  sh('git', ['commit', '-q', '-m', 'Brain autosync 2026-12-10'], { cwd: repo, env });

  const fill = f => fs.readFileSync(path.join(FIX, f), 'utf8').split('__REPO__').join(repo);
  const proj = path.join(real, '.claude', 'projects', '-Users-canaryuser-CanaryRepoZeta');
  fs.mkdirSync(path.join(proj, 's-1', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(proj, 's-1.jsonl'), fill('claude-session.jsonl'));
  fs.writeFileSync(path.join(proj, 's-1', 'subagents', 'agent-a1.jsonl'), fill('claude-subagent.jsonl'));
  // The subagent is the research-scout spawned by tool call tu_10 in the main session.
  fs.writeFileSync(path.join(proj, 's-1', 'subagents', 'agent-a1.meta.json'), JSON.stringify({ agentType: 'research-scout', toolUseId: 'tu_10', description: 'CANARY_PROMPT_7f3a' }));
  const tmpProj = path.join(real, '.claude', 'projects', '-private-tmp-canary');
  fs.mkdirSync(tmpProj, { recursive: true });
  fs.writeFileSync(path.join(tmpProj, 't.jsonl'), fill('claude-tmp.jsonl'));
  const cx = path.join(real, '.codex', 'sessions', '2026', '12', '10');
  fs.mkdirSync(cx, { recursive: true });
  fs.writeFileSync(path.join(cx, 'rollout-canary.jsonl'), fill('codex-rollout.jsonl'));
  fs.mkdirSync(path.join(real, '.claude', 'skills', 'linkedin-post-writer'), { recursive: true });
  fs.mkdirSync(path.join(real, '.claude', 'commands'), { recursive: true });
  fs.writeFileSync(path.join(real, '.claude', 'commands', 'invoice-chaser.md'), 'CANARY_PROMPT_7f3a');
  // File times inside the window
  const t = new Date('2026-12-10T12:00:00Z');
  for (const f of [path.join(proj, 's-1.jsonl'), path.join(proj, 's-1', 'subagents', 'agent-a1.jsonl'), path.join(tmpProj, 't.jsonl'), path.join(cx, 'rollout-canary.jsonl')]) fs.utimesSync(f, t, t);
  return { home: real, env };
}

function runCli(home, env, extra = []) {
  const out = path.join(home, 'out', 'profile.json');
  const rep = path.join(home, 'out', 'report.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync(process.execPath, [CLI, '--home', home, '--now', '2026-12-19', '--days', '90', '--out', out, '--report', rep, '--threads', '2', ...extra],
    { encoding: 'utf8', env: Object.assign({}, env, { HOME: home }) });
  return { r, out, rep };
}

const H = buildHome();
const RUN = runCli(H.home, H.env);
const P = RUN.r.status === 0 ? JSON.parse(fs.readFileSync(RUN.out, 'utf8')) : null;

test('the CLI runs, prints the banner and writes a valid sealed profile', () => {
  assert.equal(RUN.r.status, 0, RUN.r.stderr);
  assert.match(RUN.r.stdout, /Employee Equivalent Headcount/);
  assert.match(RUN.r.stdout, /EEH [0-9.,]+, range [0-9.,]+ to [0-9.,]+/);
  const v = validate(schema, P);
  assert.equal(v.ok, true, v.errors.join('; '));
  assert.equal(check(P), true);
  assert.equal(P.generator.url, 'https://github.com/darnoux/employee-equivalent-headcount');
  assert.ok(fs.readFileSync(RUN.rep, 'utf8').includes('https://github.com/darnoux/employee-equivalent-headcount'));
});

test('CANARY: no planted prompt, path, repo, email, key or client name leaks anywhere', () => {
  const surfaces = {
    profile: fs.readFileSync(RUN.out, 'utf8'),
    report: fs.readFileSync(RUN.rep, 'utf8'),
    stdout: RUN.r.stdout,
    stderr: RUN.r.stderr
  };
  for (const [name, text] of Object.entries(surfaces)) {
    const low = text.toLowerCase();
    for (const c of CANARIES) assert.equal(low.includes(c.toLowerCase()), false, `${name} leaks ${c}`);
    assert.equal(low.includes(H.home.toLowerCase()), false, `${name} leaks the home path`);
  }
});

test('counts: sessions, subagents, tokens deduped, temp project skipped', () => {
  assert.equal(P.agents.sessions, 2); // one Claude main file plus one Codex session
  assert.equal(P.agents.subagent_runs, 1);
  // Claude main 250 (streamed chunk and repeated id counted once, old record outside window dropped) + subagent 130 + Codex 77
  assert.equal(P.agents.output_tokens, 457);
  assert.equal(P.sources.codex.used, true);
  assert.ok(P.agents.active_hours > 0);
  assert.ok(P.agents.peak_parallel >= 1);
});

test('counts: artifacts land in their home departments with evidence', () => {
  const d = P.departments;
  assert.equal(d.product_eng.artifacts.commits, 4, 'autosync commit filtered');
  assert.equal(d.product_eng.artifacts.bugs_fixed, 2, 'fix( and Hotfix count, fixtures does not');
  assert.equal(d.product_eng.evidence.bugs_fixed, 'inferred');
  assert.equal(d.product_eng.artifacts.code_lines_surviving, 5, 'lockfile excluded, survival by blame');
  assert.equal(d.product_eng.evidence.code_lines_surviving, 'measured');
  assert.equal(d.product_eng.artifacts.tests_written, 2);
  assert.equal(d.product_eng.artifacts.prs_merged, 1);
  assert.equal(d.marketing.artifacts.newsletters, 1, 'beehiiv save and edit on one post count once');
  assert.equal(d.marketing.evidence.newsletters, 'measured');
  assert.equal(d.marketing.artifacts.posts, 1);
  assert.equal(d.marketing.artifacts.articles, 1);
  assert.equal(d.sales.artifacts.emails_sent, 1);
  assert.equal(d.ops_finance.artifacts.invoices, 1, 'repeated tool_use id counted once');
  assert.equal(d.ops_finance.artifacts.automations, 1);
  assert.equal(d.ops_finance.artifacts.research_reports, 1, 'the research spawn and the brief its run writes count once, at the subagent');
  assert.equal(d.marketing.skills_count, 1);
  assert.equal(d.ops_finance.skills_count, 1);
});

test('--exclude drops a project and its repo', () => {
  const r = runCli(H.home, H.env, ['--exclude', 'canaryrepozeta', '--no-codex']);
  assert.equal(r.r.status, 0, r.r.stderr);
  const p = JSON.parse(fs.readFileSync(r.out, 'utf8'));
  assert.equal(p.agents.sessions || 0, 0);
  assert.equal(p.sources.git.used, false);
});

test('--include-tmp reads temp projects', () => {
  const r = runCli(H.home, H.env, ['--include-tmp', '--no-git', '--no-codex']);
  assert.equal(r.r.status, 0, r.r.stderr);
  const p = JSON.parse(fs.readFileSync(r.out, 'utf8'));
  assert.equal(p.agents.sessions, 2);
});

test('repos under /tmp stay out of the scan unless --include-tmp is set', { skip: !fs.existsSync('/tmp') }, () => {
  const repo = fs.mkdtempSync('/tmp/eeh-skip-');
  try {
    fs.mkdirSync(path.join(repo, '.git'));
    const found = includeTmp => { const g = new GitScanner({ since: new Date(0), includeTmp, exclude: ['eeh-skip-'] }); g.add([repo]); return g.stats.reposFound; };
    assert.equal(found(false), 0);
    assert.equal(found(true), 1);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
});

test('the CLI imports no network module and starts only git', () => {
  const dir = path.join(ROOT, 'cli');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(src, /from\s+['"](node:)?(http|https|http2|net|dns|tls|dgram|undici)['"]/, f);
    assert.doesNotMatch(src, /require\(\s*['"](node:)?(http|https|http2|net|dns|tls|dgram|undici)['"]/, f);
    assert.doesNotMatch(src, /\bfetch\s*\(|WebSocket|XMLHttpRequest/, f);
    for (const m of src.matchAll(/\b(spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\s*\(\s*([^,)]+)/g)) {
      assert.equal(m[2].trim(), "'git'", f + ' starts ' + m[2]);
    }
    if (/child_process/.test(src)) assert.equal(f, 'scan-git.js', f + ' imports child_process');
  }
});

test('helpers: patch parsing, tally modes, keyword matching', () => {
  const p = parsePatch('*** Begin Patch\n*** Add File: a.py\n+x\n+y\n*** Update File: b.js\n-old\n+new\n*** End Patch');
  assert.equal(p.length, 2);
  assert.equal(p[0].text, 'x\ny');
  assert.equal(p[1].removed, 1);
  const t = tally([
    { key: 'posts', mode: 'sum', n: 1, ev: 'measured' },
    { key: 'posts', mode: 'sum', n: 1, ev: 'inferred' },
    { key: 'documents', mode: 'distinct', id: 'a', ev: 'inferred' },
    { key: 'documents', mode: 'distinct', id: 'a', ev: 'inferred' },
    ...Array.from({ length: 30 }, (_, k) => ({ key: 'pages_published', mode: 'page', id: '/s/p/' + k + '.html', ev: 'inferred' })),
    { key: 'pages_published', mode: 'page', id: '/s/q/index.html', ev: 'inferred' }
  ], { pages: 0 });
  assert.equal(t.counts.posts, 2);
  assert.equal(t.evidence.posts, 'inferred');
  assert.equal(t.counts.documents, 1);
  assert.equal(t.counts.programmatic_pages, 30);
  assert.equal(t.counts.programmatic_templates, 1);
  assert.equal(t.counts.pages_published, 1);
  assert.equal(deptFromWords('postgres-tools'), null);
  assert.equal(classifyTool('mcp__supabase__execute_sql', { query: 'select 1' }).dept, 'product_eng');
  assert.equal(classifyTool('Read', { file_path: '/x' }).dept, null);
});

test('research dedupe: one per research run, files inside the run add 0, files outside count distinct', async () => {
  // spawn calls: research types count under the spawn id, general-purpose never counts
  const spawn = classifyTool('Agent', { subagent_type: 'research-scout' }, '/x', 'tu_r1');
  assert.deepEqual(spawn.arts.map(a => [a.key, a.mode, a.id]), [['research_reports', 'distinct', 'research:tu_r1']]);
  assert.equal(classifyTool('Agent', { subagent_type: 'general-purpose' }, '/x', 'tu_g1').arts.length, 0, 'general-purpose stays out');
  assert.equal(classifyTool('Agent', { subagent_type: 'researcher' }, '/x').arts.length, 0, 'no id, no count');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eeh-research-'));
  const brief = fp => ({ type: 'assistant', timestamp: '2026-12-10T10:01:00.000Z', message: { id: 'm-' + fp, content: [{ type: 'tool_use', id: 'tu-' + fp, name: 'Write', input: { file_path: fp, content: 'finding\n'.repeat(60) } }] } });
  const tick = { type: 'user', timestamp: '2026-12-10T10:00:00.000Z', message: { content: 'go' } };
  const write = (name, recs) => { const f = path.join(dir, name); fs.writeFileSync(f, recs.map(r => JSON.stringify(r)).join('\n') + '\n'); return f; };
  const run = await scanFile(write('agent-r.jsonl', [tick, brief('/w/research/market-brief.md'), brief('/w/notes/long-notes.md')]), 0, [], { agentType: 'research-scout', toolUseId: 'tu_r1' });
  const runArts = run.tools.flatMap(t => t[1]);
  assert.deepEqual(runArts.map(a => [a.key, a.id]), [['research_reports', 'research:tu_r1']], 'files written inside the run add 0');
  const main = await scanFile(write('main.jsonl', [tick, brief('/w/research/q4-analysis.md'), brief('/w/research/q4-analysis.md')]), 0, [], null);
  const mainArts = main.tools.flatMap(t => t[1]);
  const t = tally([...spawn.arts, ...runArts, ...mainArts], { pages: 0 });
  assert.equal(t.counts.research_reports, 2, 'spawn + run = 1, one brief written outside a run = 1, written twice still 1');
  fs.rmSync(dir, { recursive: true, force: true });
});
