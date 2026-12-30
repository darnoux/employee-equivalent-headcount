// Page and artifact tally for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Turns artifact events from the Claude and Codex scanners plus git bulk page adds into artifact counts.
// Pages: one page per folder an agent created HTML in. A folder with 25 or more agent created HTML files
// is a programmatic set (one template). Git commits that add 25 or more HTML files at once count the same way.
// Ids used for dedupe (paths) live in memory only and never reach the output.

const BULK = 25;
const PAGE_KEYS = new Set(['pages_published', 'decks', 'proposals', 'dashboards']);

function dirOf(fp) { const i = String(fp).lastIndexOf('/'); return i > 0 ? fp.slice(0, i) : fp; }

/**
 * tally(events, git) -> { counts: { key: n }, evidence: { key: 'measured'|'inferred' } }
 * events: [{ key, mode, id, n, ev }]
 */
export function tally(events, git) {
  const counts = {}, evidence = {};
  const note = (k, ev) => { evidence[k] = evidence[k] === 'inferred' || ev === 'inferred' ? 'inferred' : 'measured'; };
  const add = (k, n, ev) => { if (!n) return; counts[k] = (counts[k] || 0) + n; note(k, ev); };
  const distinct = new Map(), maxes = new Map(), pageDirs = new Map();
  for (const e of events) {
    if (!e || !e.key) continue;
    if (e.mode === 'sum' || !e.id) { add(e.key, e.n || 1, e.ev); continue; }
    if (e.mode === 'distinct') {
      if (!distinct.has(e.key)) distinct.set(e.key, new Map());
      distinct.get(e.key).set(e.id, e.ev);
      continue;
    }
    if (e.mode === 'max') {
      if (!maxes.has(e.key)) maxes.set(e.key, new Map());
      const m = maxes.get(e.key);
      m.set(e.id, Math.max(m.get(e.id) || 0, e.n || 0));
      note(e.key, e.ev);
      continue;
    }
    if (e.mode === 'page' && PAGE_KEYS.has(e.key)) {
      const d = dirOf(e.id);
      if (!pageDirs.has(d)) pageDirs.set(d, { key: e.key, files: new Set() });
      pageDirs.get(d).files.add(e.id);
    }
  }
  for (const [k, m] of distinct) for (const ev of m.values()) add(k, 1, ev);
  for (const [k, m] of maxes) { let s = 0; for (const v of m.values()) s += v; if (s) counts[k] = (counts[k] || 0) + s; }
  for (const { key, files } of pageDirs.values()) {
    if (key === 'pages_published' && files.size >= BULK) { add('programmatic_pages', files.size, 'inferred'); add('programmatic_templates', 1, 'inferred'); }
    else add(key, 1, 'inferred');
  }
  if (git && git.pages) { add('programmatic_pages', git.pages, 'measured'); add('programmatic_templates', git.templates, 'measured'); }
  return { counts, evidence };
}
