// Claude Code log scanner for Employee Equivalent Headcount
// Reads ~/.claude/projects/**/*.jsonl line by line, read only. Keeps counts only.
// Files are spread over worker threads. Each worker streams its files with readline and returns numbers,
// department keys and dedupe ids. Paths seen in tool calls stay in memory to find git repos and are never written.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { classifyTool, isResearchAgent, researchRunKey, RESEARCH_RUN_DROPS } from './classify.js';

const BIG = 2e6;
const GAP_MS = 5 * 60e3;

/** Subagent metadata next to agent-<id>.jsonl: agent type and the parent's spawn tool id. Only those two fields are kept. */
export function readMeta(file) {
  try {
    const m = JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8'));
    return { agentType: typeof m.agentType === 'string' ? m.agentType : null, toolUseId: typeof m.toolUseId === 'string' ? m.toolUseId : null };
  } catch { return null; }
}

/** List session files. Main files are <project>/<session>.jsonl, subagent files sit under <session>/subagents/. */
export function listClaudeFiles(root, { includeTmp = false, exclude = [], cutoff = 0 } = {}) {
  const out = { files: [], skippedTmp: 0, skippedExcluded: 0, skippedOld: 0 };
  let projects = [];
  try { projects = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()); } catch { return out; }
  for (const p of projects) {
    if (!includeTmp && /^-private-tmp-|^-tmp-/.test(p.name)) { out.skippedTmp++; continue; }
    if (exclude.some(k => p.name.toLowerCase().includes(k))) { out.skippedExcluded++; continue; }
    const dir = path.join(root, p.name);
    (function walk(d, depth) {
      let ents = [];
      try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        const f = path.join(d, e.name);
        if (e.isDirectory()) { if (depth < 6) walk(f, depth + 1); continue; }
        if (!e.name.endsWith('.jsonl')) continue;
        let st; try { st = fs.statSync(f); } catch { continue; }
        if (st.mtimeMs < cutoff) { out.skippedOld++; continue; }
        const sub = f.includes(path.sep + 'subagents' + path.sep);
        out.files.push({ file: f, size: st.size, sub, meta: sub ? readMeta(f) : null });
      }
    })(dir, 0);
  }
  return out;
}

/** Scan one file. Returns a plain object of numbers and ids. */
export async function scanFile(file, cutoff, exclude = [], meta = null, until = Infinity) {
  // A research subagent run counts as one research brief. Files it writes add no research or document count of their own.
  const research = !!(meta && isResearchAgent(meta.agentType));
  const r = {
    ok: true, lines: 0, badLines: 0, skippedBig: 0, first: 0, last: 0,
    activeMs: 0, minutes: [], votes: {}, usage: [], tools: [], prLinks: [], toolCount: 0, cwds: [], writeDirs: [], spawns: 0
  };
  const ts = [];
  const usage = new Map();
  const cwds = new Set(), writeDirs = new Set(), prs = new Set();
  let excludedFile = false;
  try {
    const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
    for await (const l of rl) {
      r.lines++;
      if (!l) continue;
      const isAsst = l.includes('"type":"assistant"');
      if (l.length > BIG && !isAsst) { r.skippedBig++; continue; }
      if (l.includes('"type":"pr-link"')) {
        try { const o = JSON.parse(l); const t = Date.parse(o.timestamp); if (!t || (t >= cutoff && t <= until)) { const u = o.prUrl || o.url; if (u) prs.add(String(u)); } } catch { r.badLines++; }
        continue;
      }
      if (!isAsst && !l.includes('"type":"user"')) continue;
      let o;
      try { o = JSON.parse(l); } catch { r.badLines++; continue; }
      const t = Date.parse(o.timestamp);
      if (!t || t < cutoff || t > until) continue;
      if (exclude.length && o.cwd && exclude.some(k => String(o.cwd).toLowerCase().includes(k))) { excludedFile = true; break; }
      ts.push(t);
      if (o.cwd && cwds.size < 50) cwds.add(String(o.cwd));
      if (o.type !== 'assistant') continue;
      const m = o.message || {};
      if (m.id && m.usage) {
        const prev = usage.get(m.id) || 0;
        const out = Number(m.usage.output_tokens) || 0;
        if (out > prev || !usage.has(m.id)) usage.set(m.id, Math.max(prev, out));
      }
      const content = Array.isArray(m.content) ? m.content : [];
      for (const b of content) {
        if (!b || b.type !== 'tool_use') continue;
        r.toolCount++;
        const c = classifyTool(b.name, b.input, o.cwd, b.id || null);
        if (research && c.arts.length) c.arts = c.arts.filter(a => !RESEARCH_RUN_DROPS.has(a.key));
        if (b.name === 'Agent' || b.name === 'Task') r.spawns++;
        if (c.dept) r.votes[c.dept] = (r.votes[c.dept] || 0) + 1;
        const fp = b.input && (b.input.file_path || b.input.path);
        if (fp && typeof fp === 'string' && fp.startsWith('/') && writeDirs.size < 400 && /^(Write|Edit|MultiEdit)$/.test(b.name)) writeDirs.add(path.dirname(fp));
        // Compact tool record: [toolUseId, artifacts, codeLines]. Calls without output stay in the list, so an id seen twice counts once.
        if (b.id || c.arts.length || c.codeLines) r.tools.push([b.id || null, c.arts, c.codeLines]);
      }
    }
  } catch { r.ok = false; }
  if (excludedFile) return { ok: true, excluded: true };
  ts.sort((a, b) => a - b);
  const mins = new Set();
  for (let k = 1; k < ts.length; k++) {
    const g = ts[k] - ts[k - 1];
    if (g >= 0 && g < GAP_MS) {
      r.activeMs += g;
      for (let mm = Math.floor(ts[k - 1] / 6e4); mm <= Math.floor(ts[k] / 6e4); mm++) mins.add(mm);
    }
  }
  r.first = ts[0] || 0; r.last = ts[ts.length - 1] || 0;
  if (research && r.first) r.tools.push([null, [{ key: 'research_reports', mode: 'distinct', id: researchRunKey(meta.toolUseId || path.basename(file, '.jsonl')), n: 1, ev: 'inferred' }], 0]);
  r.minutes = [...mins];
  r.usage = [...usage];
  r.prLinks = [...prs];
  r.cwds = [...cwds];
  r.writeDirs = [...writeDirs];
  return r;
}

// Worker entry
if (!isMainThread && workerData && workerData.eehClaudeWorker) {
  const { cutoff, exclude } = workerData;
  const until = workerData.until == null ? Infinity : workerData.until;
  parentPort.on('message', async msg => {
    if (msg === 'exit') { process.exit(0); }
    const res = await scanFile(msg.file, cutoff, exclude, msg.meta || null, until);
    parentPort.postMessage({ idx: msg.idx, res });
  });
  parentPort.postMessage({ ready: true });
}

/**
 * Scan all Claude Code logs. Returns an aggregate (numbers, sets of in-memory ids) for index.js.
 * onProgress(doneBytes, totalBytes, doneFiles, totalFiles)
 */
export async function scanClaude({ root, cutoff, until = Infinity, includeTmp = false, exclude = [], threads, onProgress, ledger = false } = {}) {
  const list = listClaudeFiles(root, { includeTmp, exclude, cutoff });
  const files = list.files.sort((a, b) => b.size - a.size);
  const total = files.reduce((s, f) => s + f.size, 0);
  const agg = {
    root_found: fs.existsSync(root), filesTotal: files.length, filesOk: 0, filesFailed: 0, filesExcluded: 0, bytes: total,
    skippedTmp: list.skippedTmp, skippedOld: list.skippedOld, skippedBig: 0, badLines: 0, lines: 0,
    sessions: 0, subagentRuns: 0, activeMs: 0, deptMs: {}, first: 0, last: 0,
    minuteCounts: new Map(), usage: new Map(), toolIds: new Set(), toolCalls: 0, spawns: 0,
    artifacts: [], codeLines: 0, prLinks: new Set(), cwds: new Set(), writeDirs: new Set(),
    // per file items for `eeh --ledger`, kept in memory and hashed before anything is written (cli/ledger.js)
    items: ledger ? [] : null
  };
  if (!files.length) return agg;
  let doneBytes = 0, doneFiles = 0;
  const merge = (f, r) => {
    doneBytes += f.size; doneFiles++;
    if (onProgress) onProgress(doneBytes, total, doneFiles, files.length);
    if (!r || !r.ok) { agg.filesFailed++; return; }
    if (r.excluded) { agg.filesExcluded++; return; }
    agg.filesOk++;
    agg.lines += r.lines; agg.badLines += r.badLines; agg.skippedBig += r.skippedBig;
    if (!r.first) return; // nothing in the window
    if (f.sub) agg.subagentRuns++; else agg.sessions++;
    if (!agg.first || r.first < agg.first) agg.first = r.first;
    if (r.last > agg.last) agg.last = r.last;
    agg.activeMs += r.activeMs;
    const tot = Object.values(r.votes).reduce((a, b) => a + b, 0);
    const fileMs = {};
    if (!tot) fileMs.unclassified = r.activeMs;
    else for (const [d, v] of Object.entries(r.votes)) fileMs[d] = r.activeMs * v / tot;
    for (const [d, v] of Object.entries(fileMs)) agg.deptMs[d] = (agg.deptMs[d] || 0) + v;
    if (agg.items) {
      // A session is its file name (the session id). A subagent run is the parent's spawn call id when its meta file has one.
      const base = path.basename(f.file, '.jsonl');
      const rawId = f.sub ? (f.meta && f.meta.toolUseId ? 'spawn:' + f.meta.toolUseId : 'agent:' + base) : 'session:' + base;
      agg.items.push({ kind: 'claude', rawId, sub: f.sub, deptMs: fileMs, tokens: r.usage.reduce((a, [, v]) => a + v, 0), toolCalls: r.toolCount, tools: r.tools });
    }
    for (const mm of r.minutes) agg.minuteCounts.set(mm, (agg.minuteCounts.get(mm) || 0) + 1);
    for (const [id, out] of r.usage) { const p = agg.usage.get(id); if (p === undefined || out > p) agg.usage.set(id, out); }
    agg.toolCalls += r.toolCount; agg.spawns += r.spawns;
    for (const [id, arts, lines] of r.tools) {
      if (id) { if (agg.toolIds.has(id)) { agg.toolCalls--; continue; } agg.toolIds.add(id); }
      agg.codeLines += lines;
      for (const a of arts) agg.artifacts.push(a);
    }
    for (const u of r.prLinks) agg.prLinks.add(u);
    for (const c of r.cwds) agg.cwds.add(c);
    for (const d of r.writeDirs) agg.writeDirs.add(d);
  };

  const n = Math.max(1, Math.min(threads || Math.max(1, os.cpus().length - 2), 10, files.length));
  if (n === 1) {
    for (const f of files) merge(f, await scanFile(f.file, cutoff, exclude, f.meta, until));
    return agg;
  }
  await new Promise((resolve, reject) => {
    let next = 0, live = 0;
    const workers = [];
    const feed = w => {
      if (next >= files.length) { w.postMessage('exit'); live--; if (!live) resolve(); return; }
      const idx = next++;
      w.postMessage({ idx, file: files[idx].file, meta: files[idx].meta });
    };
    for (let k = 0; k < n; k++) {
      const w = new Worker(new URL(import.meta.url), { workerData: { eehClaudeWorker: true, cutoff, until: Number.isFinite(until) ? until : null, exclude } });
      live++;
      workers.push(w);
      w.on('message', m => {
        if (m.ready) { feed(w); return; }
        merge(files[m.idx], m.res);
        feed(w);
      });
      w.on('error', reject);
    }
  });
  return agg;
}
