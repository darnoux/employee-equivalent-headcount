// Git scanner for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Starts `git` only, with fixed arguments and no shell. Repos come from the folders agents worked in.
// Keeps counts only: commits, code lines still alive at HEAD, bulk page adds. Commit text is matched in memory and dropped.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { CODE_EXT } from './classify.js';

const BOT = /autosync|auto-sync|auto sync|autosave|\[bot\]|dependabot|renovate|github-actions|^merge (branch|pull request)/i;
const SKIP = /(^|\/)(node_modules|dist|build|out|vendor|third_party|\.next|coverage|__generated__|generated)(\/|$)|\.min\.|\.map$|\.lock$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb|cargo\.lock|poetry\.lock|go\.sum|composer\.lock|gemfile\.lock)$|\.(generated|pb)\.|_pb2\.py$/i;
const BULK_PAGES = 25;
// A commit subject that starts with fix, bugfix or hotfix (fix:, fix(scope):, Fixes, Hotfix ...) counts as one bug fixed. Inferred.
const FIX = /^\s*(bug|hot)?[- ]?fix(e[sd])?\b/i;

/** Run git with fixed args. Resolves { code, out }. Never uses a shell. */
export function git(args, { cwd, timeoutMs = 60e3, maxBytes = 256e6 } = {}) {
  return new Promise(resolve => {
    let out = '', bytes = 0, done = false;
    let p;
    try { p = spawn('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'], env: Object.assign({}, process.env, { GIT_PAGER: 'cat', LC_ALL: 'C' }) }); }
    catch { resolve({ code: -1, out: '' }); return; }
    const timer = setTimeout(() => { if (!done) { done = true; try { p.kill('SIGKILL'); } catch {} resolve({ code: -2, out: '' }); } }, timeoutMs);
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => { bytes += d.length; if (bytes > maxBytes) { try { p.kill('SIGKILL'); } catch {} return; } out += d; });
    p.on('error', () => { if (!done) { done = true; clearTimeout(timer); resolve({ code: -1, out: '' }); } });
    p.on('close', code => { if (!done) { done = true; clearTimeout(timer); resolve({ code, out }); } });
  });
}

/** Walk up from a folder to the nearest repo root (a folder holding .git). */
export function repoRoot(dir, cache) {
  let d = dir;
  const seen = [];
  for (let k = 0; k < 40 && d && d !== path.dirname(d); k++) {
    if (cache.has(d)) { const r = cache.get(d); seen.forEach(s => cache.set(s, r)); return r; }
    seen.push(d);
    let ok = false;
    try { ok = fs.existsSync(path.join(d, '.git')); } catch {}
    if (ok) { seen.forEach(s => cache.set(s, d)); return d; }
    d = path.dirname(d);
  }
  seen.forEach(s => cache.set(s, null));
  return null;
}

class Pool {
  constructor(n) { this.n = n; this.live = 0; this.q = []; }
  run(fn) {
    return new Promise((res, rej) => {
      const go = () => { this.live++; fn().then(res, rej).finally(() => { this.live--; const nx = this.q.shift(); if (nx) nx(); }); };
      if (this.live < this.n) go(); else this.q.push(go);
    });
  }
}

export class GitScanner {
  constructor({ since, until = null, exclude = [], includeTmp = false, blameBudgetMs = 100e3, concurrency = 6, home = os.homedir() } = {}) {
    this.since = since; this.until = until; this.exclude = exclude; this.includeTmp = includeTmp; this.home = home;
    this.deadline = Date.now() + blameBudgetMs;
    this.repoPool = new Pool(Math.max(2, Math.ceil(concurrency / 2)));
    this.pool = new Pool(concurrency);
    this.cache = new Map();
    this.repos = new Map(); // root -> promise
    this.identity = null;
    this.shas = new Set();
    // Per commit counts for `eeh --ledger`: sha -> { surv, unbl, bug, pages, templates }. The sha is hashed before it is written.
    this.perCommit = new Map();
    this.stats = { reposFound: 0, reposOk: 0, reposFailed: 0, reposExcluded: 0, commits: 0, botCommits: 0, dupCommits: 0,
      added: 0, deleted: 0, netAdded: 0, bugsFixed: 0, pages: 0, templates: 0, blameFiles: 0, blameSkipped: 0, blameNet: 0, surviving: 0, unblamedNet: 0, gitMissing: false };
  }

  async ident() {
    if (this.identity) return this.identity;
    const [e, n] = await Promise.all([git(['config', '--global', 'user.email']), git(['config', '--global', 'user.name'])]);
    if (e.code === -1 && n.code === -1) this.stats.gitMissing = true;
    this.identity = { email: e.out.trim(), name: n.out.trim() };
    return this.identity;
  }

  /** Add folders agents worked in. Each maps to its repo root, scanned once. */
  add(dirs) {
    for (const d of dirs) {
      if (!d || typeof d !== 'string' || !d.startsWith('/')) continue;
      if (!this.includeTmp && /^\/(private\/)?tmp\//.test(d)) continue;
      const root = repoRoot(d, this.cache);
      if (!root || this.repos.has(root)) continue;
      if (root === this.home || root === '/') { this.repos.set(root, Promise.resolve()); continue; }
      this.stats.reposFound++;
      if (this.exclude.some(k => root.toLowerCase().includes(k))) { this.stats.reposExcluded++; this.repos.set(root, Promise.resolve()); continue; }
      this.repos.set(root, this.repoPool.run(() => this.scanRepo(root)).catch(() => { this.stats.reposFailed++; }));
    }
  }

  async scanRepo(root) {
    const id = await this.ident();
    if (this.stats.gitMissing) { this.stats.reposFailed++; return; }
    const local = await git(['-C', root, 'config', 'user.email']);
    const authors = [...new Set([id.email, id.name, local.out.trim()].filter(Boolean))];
    if (!authors.length) { this.stats.reposFailed++; return; }
    const args = ['-C', root, 'log', '--all', '--no-merges', '--no-renames', '--since=' + this.since, '--numstat', '--summary',
      '--fixed-strings', '--pretty=format:%x01%H%x09%an%x09%s'];
    if (this.until) args.push('--until=' + this.until);
    for (const a of authors) args.push('--author=' + a);
    const r = await git(args, { timeoutMs: 90e3 });
    if (r.code !== 0) { this.stats.reposFailed++; return; }
    this.stats.reposOk++;
    const mine = new Set();
    const touched = new Map(); // file -> net added by my commits
    const bySha = new Map(); // file -> Map(sha -> net added by that commit)
    for (const block of r.out.split('\x01')) {
      if (!block) continue;
      const nl = block.indexOf('\n');
      const head = nl < 0 ? block : block.slice(0, nl);
      const [sha, an, subj] = head.split('\t');
      if (!/^[0-9a-f]{40}$/.test(sha || '')) continue;
      if (BOT.test(subj || '') || /\[bot\]|bot$/i.test(an || '')) { this.stats.botCommits++; continue; }
      if (this.shas.has(sha)) { this.stats.dupCommits++; continue; }
      this.shas.add(sha); mine.add(sha);
      this.stats.commits++;
      const rec = { surv: 0, unbl: 0, bug: 0, pages: 0, templates: 0 };
      this.perCommit.set(sha, rec);
      if (FIX.test(subj || '')) { this.stats.bugsFixed++; rec.bug = 1; }
      let htmlCreates = 0;
      const body = nl < 0 ? '' : block.slice(nl + 1);
      for (const line of body.split('\n')) {
        if (!line) continue;
        const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
        if (m) {
          if (m[1] === '-') continue;
          const f = m[3];
          if (SKIP.test(f)) continue;
          const e = path.extname(f).toLowerCase();
          if (!CODE_EXT.has(e)) continue;
          const a = +m[1], dl = +m[2];
          this.stats.added += a; this.stats.deleted += dl;
          const net = Math.max(0, a - dl);
          this.stats.netAdded += net;
          touched.set(f, (touched.get(f) || 0) + net);
          if (net) { if (!bySha.has(f)) bySha.set(f, new Map()); const m = bySha.get(f); m.set(sha, (m.get(sha) || 0) + net); }
          continue;
        }
        const c = line.match(/^ create mode \d+ (.+)$/);
        if (c && /\.html?$/i.test(c[1]) && !/(^|\/)(node_modules|test|tests|fixtures)\//.test(c[1])) htmlCreates++;
      }
      if (htmlCreates >= BULK_PAGES) { this.stats.pages += htmlCreates; this.stats.templates++; rec.pages = htmlCreates; rec.templates = 1; }
    }
    // Survival at HEAD by blame, within the time budget.
    const files = [...touched.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    await Promise.all(files.map(([f, net]) => this.blame(root, f, net, mine, bySha.get(f))));
  }

  /** Lines of a file blame could not reach, booked per commit so the ledger can share them out like the total. */
  unblamed(shaNet) {
    if (shaNet) for (const [sha, n] of shaNet) { const rec = this.perCommit.get(sha); if (rec) rec.unbl += n; }
  }

  async blame(root, f, net, mine, shaNet) {
    if (Date.now() > this.deadline) { this.stats.blameSkipped++; this.stats.unblamedNet += net; this.unblamed(shaNet); return; }
    let st;
    try { st = fs.statSync(path.join(root, f)); } catch { this.stats.blameFiles++; this.stats.blameNet += net; return; } // deleted at HEAD: nothing survives
    if (st.size > 3e6) { this.stats.blameSkipped++; this.stats.unblamedNet += net; this.unblamed(shaNet); return; }
    const r = await this.pool.run(() => git(['-C', root, 'blame', '--incremental', '-w', 'HEAD', '--', f], { timeoutMs: 20e3 }));
    if (r.code !== 0) {
      // Not tracked at HEAD (other branch, or removed): count as not surviving only when the file is absent from HEAD.
      this.stats.blameSkipped++; this.stats.unblamedNet += net; this.unblamed(shaNet); return;
    }
    let surv = 0;
    for (const line of r.out.split('\n')) {
      const m = line.match(/^([0-9a-f]{40}) \d+ \d+ (\d+)$/);
      if (m && mine.has(m[1])) { surv += +m[2]; const rec = this.perCommit.get(m[1]); if (rec) rec.surv += +m[2]; }
    }
    this.stats.blameFiles++; this.stats.blameNet += net; this.stats.surviving += surv;
  }

  async finish() {
    let size = -1;
    while (size !== this.repos.size) { size = this.repos.size; await Promise.all([...this.repos.values()]); }
    const s = this.stats;
    // Survival share from blamed files applies to the files blame could not reach. Those lines are inferred.
    const share = s.blameNet > 0 ? Math.min(1, s.surviving / s.blameNet) : 0.7;
    const estimated = Math.round(s.unblamedNet * share);
    return Object.assign({}, s, {
      used: s.reposOk > 0,
      coverage: s.reposFound ? s.reposOk / Math.max(1, s.reposFound - s.reposExcluded) : 0,
      code_lines_surviving: s.surviving + estimated,
      survival_share: share,
      blame_complete: s.unblamedNet === 0,
      // [sha, surviving lines (blamed plus the inferred share of unblamed lines), bug fix 0 or 1, bulk pages, templates]
      perCommit: [...this.perCommit].map(([sha, r]) => [sha, r.surv + r.unbl * share, r.bug, r.pages, r.templates])
    });
  }
}
