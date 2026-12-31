// Codex log scanner for Employee Equivalent Headcount
// Reads every .jsonl and .jsonl.zst under ~/.codex/sessions (up to 6 folders deep), read only, one whole file at a time. Keeps counts only.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { classifyTool, classifyWrite } from './classify.js';

const GAP_MS = 5 * 60e3;

function list(root, cutoff) {
  const out = [];
  (function walk(d, depth) {
    let ents = [];
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 6) walk(f, depth + 1); continue; }
      if (!/\.jsonl(\.zst)?$/.test(e.name)) continue;
      let st; try { st = fs.statSync(f); } catch { continue; }
      if (st.mtimeMs < cutoff) continue;
      out.push(f);
    }
  })(root, 0);
  return out;
}

/** Split an apply_patch body into per file chunks: [{ fp, kind, added }] with added = the '+' lines joined. */
export function parsePatch(s) {
  const files = [];
  let cur = null;
  for (const x of String(s || '').split('\n')) {
    const h = x.match(/^\*\*\* (Add|Update|Delete) File: (.+)$/);
    if (h) { cur = { fp: h[2].trim(), kind: h[1] === 'Add' ? 'create' : 'edit', added: [], removed: 0 }; files.push(cur); continue; }
    if (!cur) continue;
    if (x.startsWith('+') && !x.startsWith('+++')) cur.added.push(x.slice(1));
    else if (x.startsWith('-') && !x.startsWith('---')) cur.removed++;
  }
  return files.map(f => ({ fp: f.fp, kind: f.kind, text: f.added.join('\n'), removed: f.removed }));
}

export function scanCodex({ root, cutoff, until = Infinity, exclude = [], ledger = false } = {}) {
  const agg = {
    root_found: fs.existsSync(root), filesTotal: 0, filesOk: 0, filesSkippedZst: 0, filesFailed: 0, filesExcluded: 0,
    sessions: 0, activeMs: 0, deptMs: {}, first: 0, last: 0, minuteSets: [], outputTokens: 0, toolCalls: 0,
    artifacts: [], codeLines: 0, cwds: new Set(), zstd: typeof zlib.zstdDecompressSync === 'function',
    items: ledger ? [] : null
  };
  if (!agg.root_found) return agg;
  const files = list(root, cutoff);
  agg.filesTotal = files.length;
  const callIds = new Set();
  for (const f of files) {
    let txt;
    try {
      const buf = fs.readFileSync(f);
      if (f.endsWith('.zst')) {
        if (!agg.zstd) { agg.filesSkippedZst++; continue; }
        txt = zlib.zstdDecompressSync(buf).toString('utf8');
      } else txt = buf.toString('utf8');
    } catch { agg.filesFailed++; continue; }
    const ts = [];
    const votes = {};
    const fileArts = [];
    const fileIds = [];
    let fileLines = 0, fileCalls = 0, sessionId = '';
    let lastUsage = null, cwd = '', excluded = false, any = false;
    for (const l of txt.split('\n')) {
      if (!l) continue;
      let r; try { r = JSON.parse(l); } catch { continue; }
      const p = r.payload || {};
      if (r.type === 'session_meta') {
        cwd = String(p.cwd || '');
        if (typeof p.id === 'string') sessionId = p.id;
        if (exclude.some(k => cwd.toLowerCase().includes(k))) { excluded = true; break; }
        if (cwd) agg.cwds.add(cwd);
        continue;
      }
      const t = Date.parse(r.timestamp);
      if (!t || t < cutoff || t > until) continue;
      any = true;
      ts.push(t);
      if (p.type === 'token_count' && p.info && p.info.total_token_usage) { lastUsage = p.info.total_token_usage; continue; }
      if (p.type !== 'function_call' && p.type !== 'custom_tool_call') continue;
      agg.toolCalls++; fileCalls++;
      if (p.call_id) { fileIds.push('codex:' + p.call_id); if (callIds.has(p.call_id)) agg.toolCalls--; else callIds.add(p.call_id); }
      const name = String(p.name || '');
      let input = p.input;
      if (input === undefined && typeof p.arguments === 'string') { try { input = JSON.parse(p.arguments); } catch { input = p.arguments; } }
      if (name === 'apply_patch' || (typeof input === 'string' && input.startsWith('*** Begin Patch'))) {
        const body = typeof input === 'string' ? input : (input && (input.input || input.patch)) || '';
        for (const ch of parsePatch(body)) {
          const fp = ch.fp.startsWith('/') ? ch.fp : path.join(cwd || '/', ch.fp);
          const c = classifyWrite(fp, ch.kind, ch.text, null);
          const d = c.dept || 'product_eng';
          votes[d] = (votes[d] || 0) + 1;
          if (c.codeExt) { const n = Math.max(0, (ch.text ? ch.text.split('\n').length : 0) - ch.removed); agg.codeLines += n; fileLines += n; }
          for (const a of c.arts) { agg.artifacts.push(a); fileArts.push(a); }
        }
        continue;
      }
      const c = classifyTool(name, input, cwd);
      if (c.dept) votes[c.dept] = (votes[c.dept] || 0) + 1;
      for (const a of c.arts) { agg.artifacts.push(a); fileArts.push(a); }
      agg.codeLines += c.codeLines; fileLines += c.codeLines;
    }
    if (excluded) { agg.filesExcluded++; continue; }
    agg.filesOk++;
    if (!any) continue;
    agg.sessions++;
    if (lastUsage) agg.outputTokens += Number(lastUsage.output_tokens) || 0;
    ts.sort((a, b) => a - b);
    let act = 0;
    const mins = new Set();
    for (let k = 1; k < ts.length; k++) {
      const g = ts[k] - ts[k - 1];
      if (g >= 0 && g < GAP_MS) { act += g; for (let mm = Math.floor(ts[k - 1] / 6e4); mm <= Math.floor(ts[k] / 6e4); mm++) mins.add(mm); }
    }
    agg.minuteSets.push([...mins]);
    agg.activeMs += act;
    if (!agg.first || ts[0] < agg.first) agg.first = ts[0];
    if (ts[ts.length - 1] > agg.last) agg.last = ts[ts.length - 1];
    const tot = Object.values(votes).reduce((a, b) => a + b, 0);
    const fileMs = {};
    if (!tot) fileMs.unclassified = act;
    else for (const [d, v] of Object.entries(votes)) fileMs[d] = act * v / tot;
    for (const [d, v] of Object.entries(fileMs)) agg.deptMs[d] = (agg.deptMs[d] || 0) + v;
    // The session id from session_meta, else the file name. Kept in memory, hashed before the ledger is written.
    if (agg.items) agg.items.push({ kind: 'codex', rawId: 'codex:' + (sessionId || path.basename(f).replace(/\.jsonl(\.zst)?$/, '')), sub: false, deptMs: fileMs, tokens: lastUsage ? Number(lastUsage.output_tokens) || 0 : 0, toolCalls: fileCalls, tools: [[null, fileArts, fileLines], ...fileIds.map(id => [id, [], 0])] });
  }
  return agg;
}
