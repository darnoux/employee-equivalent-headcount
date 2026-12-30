// Department classifier for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Order (METHOD.md): tool name first, then file path and working folder keywords, then skill or subagent name.
// Everything here runs in memory. Paths, commands and content are matched and dropped. Only department keys,
// artifact keys and numbers leave this module (plus a distinct key used for in-memory dedupe, never written).

export const CODE_EXT = new Set(['.py', '.mjs', '.js', '.ts', '.tsx', '.jsx', '.cjs', '.css', '.scss', '.sh', '.go', '.rs', '.rb',
  '.swift', '.vue', '.svelte', '.java', '.kt', '.c', '.cc', '.cpp', '.h', '.hpp', '.cs', '.php', '.lua', '.dart', '.ex', '.exs', '.zig']);
const DOC_EXT = new Set(['.md', '.mdx', '.txt', '.rst']);
const IMG_EXT = new Set(['.svg']);
const SKIP_PATH = /(^|\/)(node_modules|dist|build\/out|vendor|\.git|__pycache__|\.next|coverage)(\/|$)|\.min\.|\.map$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|cargo\.lock|poetry\.lock)$/i;
const TMP_PATH = /^\/(private\/)?tmp\/|\/scratchpad\/|\/\.cache\//i;

// Keyword sets. Matched against tokens, never substrings, so "postgres" never reads as "post".
const KW = {
  people: ['hiring', 'hire', 'recruit', 'recruiting', 'recruiter', 'interview', 'interviews', 'candidate', 'candidates', 'onboard', 'onboarding', 'roster', 'talent', 'jd', 'jds', 'hr', 'handbook', 'offboarding', 'cv', 'resume', 'resumes', 'people'],
  ops_finance: ['invoice', 'invoices', 'ledger', 'accounting', 'finance', 'financial', 'tax', 'taxes', 'payroll', 'expense', 'expenses', 'budget', 'bank', 'qonto', 'stripe', 'pennylane', 'xero', 'quickbooks', 'spend', 'ops', 'deploy', 'netlify', 'cron', 'launchd', 'memory', 'plans', 'workflows', 'workflow', 'lookout', 'sync', 'wake', 'audit', 'dashboard', 'dashboards', 'report', 'reports', 'metrics', 'analytics', 'automation', 'automations', 'research', 'kanban', 'calendar', 'legal', 'contract', 'contracts', 'docs', 'support', 'ticket', 'tickets', 'helpdesk', 'admin', 'monitor', 'backup', 'cleanup', 'recall', 'relay', 'grow', 'learn', 'memorize', 'retro', 'think', 'chain', 'plan', 'planner', 'work', 'loop', 'cycle', 'idea', 'ideas', 'compare', 'advisor', 'vault', 'organizer', 'attention', 'sweep', 'prios', 'priorities', 'level', 'links', 'architecture', 'os', 'researcher', 'scout', 'recordings', 'notes', 'tasks', 'todo', 'morning', 'standup', 'handoff'],
  sales: ['customers', 'customer', 'client', 'clients', 'proposal', 'proposals', 'deck', 'decks', 'slides', 'outreach', 'crm', 'prospect', 'prospects', 'lead', 'leads', 'cold', 'dm', 'dms', 'sales', 'pipeline', 'heyreach', 'instantly', 'accounts', 'readout', 'roadmap', 'pitch', 'sow', 'quote', 'demo', 'gtm', 'sequence', 'sequences', 'signup', 'signups', 'users', 'scorecard', 'session', 'weekly', 'discovery', 'deal', 'deals', 'consulting', 'contacts', 'contact', 'meeting', 'meetings', 'call', 'calls'],
  marketing: ['seo', 'geo', 'linkedin', 'newsletter', 'newsletters', 'post', 'posts', 'carousel', 'carousels', 'content', 'blog', 'site', 'website', 'landing', 'tweet', 'tweets', 'x', 'meme', 'memes', 'infographic', 'video', 'videos', 'gif', 'gifs', 'brand', 'brandkit', 'book', 'comment', 'comments', 'playbook', 'lead-magnet', 'magnet', 'beehiiv', 'viralbrain', 'higgsfield', 'thumbnail', 'webinar', 'social', 'marketing', 'campaign', 'campaigns', 'copy', 'film', 'motion', 'image', 'images', 'design', 'designs', 'visual', 'visuals', 'sketch', 'whatsapp', 'community', 'genai', 'circle', 'drop', 'fresh', 'pages', 'page', 'og', 'thumbnails', 'animated'],
  product_eng: ['code', 'api', 'app', 'apps', 'engineer', 'engineering', 'dev', 'test', 'tests', 'review', 'simplify', 'schema', 'sql', 'supabase', 'mcp', 'mcps', 'config', 'codex', 'swarm', 'prototype', 'cli', 'src', 'lib', 'server', 'frontend', 'backend', 'db', 'migration', 'migrations', 'sim', 'simulator', 'refit', 'route', 'check', 'update', 'plugin', 'skill', 'sdk', 'bug', 'fix', 'lint', 'cmux', 'vm', 'settings', 'workspace', 'shortcuts', 'keyboard', 'diagnostics', 'markdown', 'browser', 'cua', 'sidebar', 'customization', 'hooks', 'statusline', 'keybindings', 'init', 'security', 'debug', 'deploy-check', 'frontend-design', 'git', 'pr', 'repo', 'docker', 'python', 'typescript', 'react', 'node']
};
const ORDER = ['people', 'ops_finance', 'sales', 'marketing', 'product_eng'];
const KWSET = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v)]));

export function tokens(s) {
  return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

/** Department from free keywords (skill names, the last path segments, a working folder). null when nothing matches. */
export function deptFromWords(s) {
  const t = tokens(s);
  if (!t.length) return null;
  for (const d of ORDER) for (const w of t) if (KWSET[d].has(w)) return d;
  return null;
}

/** Last few segments of a path, the part that carries meaning (folder and file names), lowercased. */
function tail(fp, n = 3) {
  return String(fp || '').split('/').slice(-n).join('/').toLowerCase();
}
function ext(fp) {
  const b = String(fp || '').split('/').pop();
  const i = b.lastIndexOf('.');
  return i > 0 ? b.slice(i).toLowerCase() : '';
}
function dirOf(fp) {
  const s = String(fp || '');
  const i = s.lastIndexOf('/');
  return i > 0 ? s.slice(0, i) : s;
}
export function lineCount(s) {
  if (typeof s !== 'string' || !s.length) return 0;
  let n = 1;
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 10) n++;
  if (s.charCodeAt(s.length - 1) === 10) n--;
  return n;
}
function countTests(s) {
  if (typeof s !== 'string') return 0;
  const m = s.match(/(^|[^\w.])(it|test)\s*\(\s*['"`]|\bdef test_|\bfunc Test[A-Z]|@Test\b/g);
  return m ? m.length : 0;
}

// Artifact event: { key, mode, id, n, ev }
//   mode 'sum' adds n; 'distinct' counts distinct ids once; 'max' keeps the largest n per id then sums.
//   ev is the evidence label for this event.
const art = (key, mode, id, n, ev) => ({ key, mode, id, n, ev });

/** Research subagent types. Kept narrow on purpose: general-purpose workers never count as research. */
export const RESEARCH_AGENT = /research|scout|researcher|analyst/i;
export const isResearchAgent = t => RESEARCH_AGENT.test(String(t || ''));
/** Dedupe key for one research subagent run, shared by the spawn call and the run's own log. */
export const researchRunKey = id => 'research:' + id;
/** Keys a file written inside a research run would add. They add 0: the run already counts once. */
export const RESEARCH_RUN_DROPS = new Set(['research_reports', 'documents']);

/**
 * Classify a file write. kind = 'create' (Write, Add File) or 'edit'.
 * text = new text (content or new_string), oldText = replaced text for edits.
 */
export function classifyWrite(fp, kind, text, oldText) {
  const out = { dept: null, arts: [], codeLines: 0, codeExt: false };
  if (!fp || SKIP_PATH.test(fp)) return out;
  const tmp = TMP_PATH.test(fp);
  const e = ext(fp);
  const t = tail(fp);
  const word = deptFromWords(t);
  const isTest = /(^|[/._-])(test|tests|spec|__tests__)([/._-]|$)/.test(t);
  const autoDir = /(^|\/)(workflows|automations|automation|cron|crons|jobs|launchd|schedules|scheduled)\//.test(t);
  if (CODE_EXT.has(e)) {
    if (autoDir && kind === 'create' && !tmp) out.arts.push(art('automations', 'distinct', dirOf(fp), 1, 'inferred'));
    out.dept = word === 'people' || word === 'ops_finance' && /invoice|ledger|accounting|tax|payroll/.test(t) ? word : 'product_eng';
    out.codeExt = true;
    const added = lineCount(text) - (kind === 'edit' ? lineCount(oldText) : 0);
    out.codeLines = Math.max(0, added);
    if (isTest && !tmp) { const n = countTests(text); if (n) out.arts.push(art('tests_written', 'max', fp, n, 'inferred')); }
    if (/(^|\/)\.github\/workflows\//.test(fp.toLowerCase())) out.arts.push(art('automations', 'distinct', fp, 1, 'measured'));
    return out;
  }
  if (e === '.sql') {
    out.dept = 'product_eng';
    if (!tmp) out.arts.push(art('data_queries', 'distinct', fp, 1, 'measured'));
    return out;
  }
  if (e === '.plist' || /(^|\/)\.github\/workflows\/.*\.ya?ml$/.test(fp.toLowerCase()) || /crontab/.test(t)) {
    out.dept = 'ops_finance';
    if (kind === 'create' && !tmp) out.arts.push(art('automations', 'distinct', fp, 1, 'measured'));
    return out;
  }
  if (e === '.html' || e === '.htm') {
    let key = 'pages_published', dept = 'marketing';
    if (/(^|[/._-])(newsletter|newsletters|beehiiv|issue|issues)([/._-]|$)/.test(t)) {
      out.dept = 'marketing';
      if (kind === 'create' && !tmp) out.arts.push(art('newsletters', 'distinct', fp, 1, 'inferred'));
      return out;
    }
    if (/(^|[/._-])(deck|decks|slides|presentation|readout|pitch)([/._-]|$)/.test(t)) { key = 'decks'; dept = 'sales'; }
    else if (/(^|[/._-])(proposal|proposals|sow|quote)([/._-]|$)/.test(t)) { key = 'proposals'; dept = 'sales'; }
    else if (/(^|[/._-])(dashboard|dashboards|report|reports|metrics|analytics|crm|kanban|board)([/._-]|$)/.test(t)) { key = 'dashboards'; dept = 'ops_finance'; }
    out.dept = dept;
    if (kind === 'create' && !tmp && !isTest) out.arts.push(art(key, 'page', fp, 1, 'inferred'));
    return out;
  }
  if (IMG_EXT.has(e)) {
    out.dept = 'marketing';
    if (kind === 'create' && !tmp) out.arts.push(art('designs', 'distinct', fp, 1, 'inferred'));
    return out;
  }
  if (DOC_EXT.has(e)) {
    out.dept = word || 'ops_finance';
    const lines = lineCount(text);
    const internal = /(^|\/)(\.claude|memory|\.codex)(\/|$)/.test(fp) || /(^|\/)(readme|changelog|claude|agents|skill)\.md$/i.test(fp);
    const isNews = /(^|[/._-])(newsletter|newsletters|beehiiv)([/._-]|$)/.test(t);
    const isArticle = /(^|[/._-])(blog|blogs|article|articles|seo|geo|content|essay|essays|chapter|chapters|longform|long-form)([/._-]|$)/.test(t);
    const isPost = /(^|[/._-])(linkedin|post|posts|tweet|tweets|thread|threads|x-post|x-posts|carousel)([/._-]|$)/.test(t);
    if (kind === 'create' && !tmp && !internal && isNews && lines >= 15) { out.dept = 'marketing'; out.arts.push(art('newsletters', 'distinct', fp, 1, 'inferred')); return out; }
    if (kind === 'create' && !tmp && !internal && isArticle && lines >= 30) { out.dept = 'marketing'; out.arts.push(art('articles', 'distinct', fp, 1, 'inferred')); return out; }
    if (kind === 'create' && !tmp && !internal && isPost && lines >= 3 && lines < 120) { out.dept = 'marketing'; out.arts.push(art('posts', 'distinct', fp, 1, 'inferred')); return out; }
    if (kind === 'create' && lines >= 50 && !tmp && !internal) {
      let key = 'documents';
      if (/(^|[/._-])(jd|jds|job-description|job_description|job-descriptions)([/._-]|$)/.test(t)) key = 'job_descriptions';
      else if (/(^|[/._-])(onboarding|policy|policies|handbook)([/._-]|$)/.test(t)) key = 'onboarding_docs';
      else if (/(^|[/._-])(proposal|proposals|sow)([/._-]|$)/.test(t)) key = 'proposals';
      else if (/(^|[/._-])(research|report|brief|analysis)([/._-]|$)/.test(t)) key = 'research_reports';
      out.arts.push(art(key, 'distinct', fp, 1, 'inferred'));
    }
    return out;
  }
  out.dept = word;
  return out;
}

const BASH = [
  [/\b(netlify|launchctl|crontab|vercel|flyctl|wrangler|terraform|kubectl|docker|ssh|rsync|scp)\b|\bdeploy\b/, 'ops_finance'],
  [/\b(git|npm|npx|node|pnpm|yarn|bun|deno|python3?|pip3?|pytest|tsc|cargo|go|make|gh|jest|vitest|eslint|prettier|uv|ruff)\b/, 'product_eng']
];

/** Classify a shell command. Returns { dept, arts }. */
export function classifyShell(cmd) {
  const c = String(cmd || '');
  const arts = [];
  let dept = null;
  for (const [re, d] of BASH) if (re.test(c)) { dept = d; break; }
  if (/\bcrontab\s+(-e|-l\s*\||[^-\s])|\blaunchctl\s+(load|bootstrap|submit)\b/.test(c)) { dept = 'ops_finance'; arts.push(art('automations', 'distinct', 'sh:' + c.slice(0, 200), 1, 'measured')); }
  if (/\bxq\s+(enqueue|post|push)\b|\btypefully\b.*\bcreate\b/.test(c)) { dept = 'marketing'; arts.push(art('posts', 'sum', null, 1, 'inferred')); }
  if (/\b(psql|sqlite3|mysql|bq\s+query|duckdb|clickhouse-client)\b/.test(c)) { dept = 'product_eng'; arts.push(art('data_queries', 'sum', null, 1, 'measured')); }
  return { dept, arts };
}

// MCP and named tools. Tested against the full tool name, lowercased.
const TOOL_RULES = [
  // finance
  [/^mcp__.*(qonto|stripe|pennylane|xero|quickbooks|brex|ramp|mercury)/, 'ops_finance', n => /create_(client_)?invoice|invoice.*create|create_credit_note/.test(n) ? ['invoices', 'measured'] : null],
  // people
  [/^mcp__.*(greenhouse|lever|ashby|workable|personio|bamboohr|deel|rippling)/, 'people', n => /candidate|application|screen/.test(n) ? ['candidates_screened', 'measured'] : null],
  // support
  [/^mcp__.*(zendesk|intercom|freshdesk|helpscout|front)/, 'ops_finance', n => /(reply|close|resolve|update_ticket|solve)/.test(n) ? ['tickets_resolved', 'measured'] : null],
  // sales
  [/^mcp__.*(gmail|google__gmail|outlook|mail)/, 'sales', n => /(send|reply|forward)/.test(n) ? ['emails_sent', 'measured'] : /create_draft|update_draft/.test(n) ? ['emails_sent', 'inferred'] : null],
  [/^mcp__.*(hubspot|attio|salesforce|pipedrive|close|folk|crm)/, 'sales', n => /(create|update|upsert|add|insert|write|execute_sql|apply_migration)/.test(n) ? ['crm_updates', 'measured'] : null],
  [/^mcp__.*(unipile|linkedin|twitter|typefully|x__|xpost).*(create_post|publish|tweet|share_post|create_tweet|post_tweet|send_post)/, 'marketing', () => ['posts', 'measured']],
  [/^mcp__.*(heyreach|instantly|lemlist|apollo|clay|unipile|linkedin|smartlead|outreach)/, 'sales', n => /(search_people|people_search|enrich|get_profile|get_user_profile|find_person|lookup|search_contacts|search_leads)/.test(n) ? ['prospects_researched', 'inferred'] : /(send|create_message|send_message)/.test(n) ? ['emails_sent', 'measured'] : null],
  [/^mcp__.*(calendar|granola|calendly)/, 'sales', () => null],
  // marketing
  [/^mcp__.*(viralbrain|beehiiv|circle|gsc|google-analytics|framer|higgsfield|reddit|posthog|webflow|wordpress|ghost|buffer|typefully|canva|figma|easel|x__|twitter|youtube)/, 'marketing', (n, i) =>
    /(generate_image|generate_x_image|create_image|image_generation|upload_image)/.test(n) ? ['designs', 'measured']
      : /(video)/.test(n) && /(generate|create)/.test(n) ? ['videos', 'measured']
      : /beehiiv.*(save_post$|edit_post|edit_post_content|draft_post|create_post|schedule_post|duplicate_post)/.test(n) && !/template/.test(n) ? ['newsletters', 'measured', i && (i.post_id || i.id) ? 'beehiiv:' + (i.post_id || i.id) : null]
      : /(create_post|publish_post|schedule_post|create_x_draft|publish_x_post|schedule_x_post|create_rich_post|save_community_post|write_for_team|write_x_for_team|create_carousel)/.test(n) ? ['posts', 'measured']
      : /(save_page|build_site_page|create_page|createpage)/.test(n) ? ['pages_published', 'inferred'] : null],
  // google workspace
  [/^mcp__.*(google-drive|google_drive|gdrive|docs|sheets|slides)/, null, n =>
    /creategoogleslides$|create_presentation/.test(n) ? ['decks', 'measured']
      : /(creategoogledoc|createdocfromhtml|create_document)$/.test(n) ? ['documents', 'measured'] : null],
  // project tools
  [/^mcp__.*(notion|linear|jira|asana|clickup|trello|monday)/, 'ops_finance', () => null],
  [/^mcp__.*(slack|whatsapp|telegram|discord)/, 'sales', () => null],
  // data and code
  [/^mcp__.*(supabase|postgres|neon|planetscale|bigquery|snowflake|mongo|sqlite|duckdb)/, 'product_eng', n => /(execute_sql|apply_migration|query|run_sql)/.test(n) ? ['data_queries', 'measured'] : null],
  [/^mcp__.*(github|gitlab|sentry|vercel|cloudflare)/, 'product_eng', () => null]
];

const NEUTRAL = new Set(['read', 'grep', 'glob', 'ls', 'toolsearch', 'todowrite', 'todoread', 'websearch', 'webfetch', 'agent', 'task',
  'askuserquestion', 'exitplanmode', 'enterplanmode', 'bashoutput', 'killshell', 'killbash', 'monitor', 'sendmessage', 'taskstop',
  'schedulewakeup', 'subagenthandback', 'view_image', 'update_plan', 'read_file', 'list_dir', 'search', 'web_search']);

/**
 * Classify one tool call. Returns { dept|null, arts[], codeLines, codeExt, write: { fp, kind } | null }.
 * cwd is used only as a keyword fallback. Nothing is stored.
 */
export function classifyTool(name, input, cwd, toolId = null) {
  const n = String(name || '');
  const nl = n.toLowerCase();
  const i = input && typeof input === 'object' ? input : {};
  const res = { dept: null, arts: [], codeLines: 0, codeExt: false };

  if (n === 'Write' || n === 'create_file') {
    return Object.assign(res, classifyWrite(String(i.file_path || i.path || ''), 'create', i.content, null));
  }
  if (n === 'Edit' || n === 'str_replace' || n === 'edit_file') {
    return Object.assign(res, classifyWrite(String(i.file_path || i.path || ''), 'edit', i.new_string, i.old_string));
  }
  if (n === 'MultiEdit') {
    const edits = Array.isArray(i.edits) ? i.edits : [];
    const fp = String(i.file_path || '');
    let lines = 0, base = null;
    for (const ed of edits) { const r = classifyWrite(fp, 'edit', ed && ed.new_string, ed && ed.old_string); lines += r.codeLines; base = base || r; }
    if (!base) base = classifyWrite(fp, 'edit', '', '');
    return Object.assign(res, base, { codeLines: lines });
  }
  if (n === 'NotebookEdit') {
    return Object.assign(res, { dept: 'product_eng', codeExt: true, codeLines: lineCount(i.new_source) });
  }
  if (n === 'Bash' || n === 'shell' || n === 'exec_command' || n === 'local_shell' || n === 'container.exec') {
    const cmd = Array.isArray(i.command) ? i.command.join(' ') : (i.command || i.cmd || '');
    const r = classifyShell(cmd);
    res.dept = r.dept || deptFromWords(tail(cwd, 1)) || null;
    res.arts = r.arts;
    return res;
  }
  if (n === 'LSP' || n === 'apply_patch') { res.dept = 'product_eng'; return res; }
  if (n === 'Skill' || n === 'SlashCommand') {
    res.dept = deptFromWords(i.skill || i.command || i.name) || null;
    return res;
  }
  if (n === 'Agent' || n === 'Task') {
    // Research counts once per research subagent run. The spawn and the run share the spawn's tool id, so they dedupe.
    // The run's own file (scan-claude.js) carries the same key. A spawn without an id cannot dedupe and counts nothing.
    if (isResearchAgent(i.subagent_type) && toolId) res.arts.push(art('research_reports', 'distinct', researchRunKey(toolId), 1, 'inferred'));
    return res; // spawning is orchestration and does not vote
  }
  if (/^(cron|schedule)/i.test(n) && /create/i.test(n)) {
    res.dept = 'ops_finance';
    res.arts.push(art('automations', 'distinct', 'cron:' + String(i.prompt || i.schedule || i.cron || '').slice(0, 120), 1, 'measured'));
    return res;
  }
  if (n === 'ScheduleWakeup') {
    // A self-scheduled loop. Distinct loops count once, not every wake-up.
    res.dept = 'ops_finance';
    res.arts.push(art('automations', 'distinct', 'wake:' + String(i.prompt || i.reason || '').slice(0, 80), 1, 'inferred'));
    return res;
  }
  if (NEUTRAL.has(nl)) return res;

  if (nl.startsWith('mcp__')) {
    for (const [re, dept, artFn] of TOOL_RULES) {
      if (!re.test(nl)) continue;
      let d = dept;
      if (d === null) d = /slide|presentation/.test(nl) ? 'sales' : /sheet|spreadsheet/.test(nl) ? 'ops_finance' : 'ops_finance';
      const a = artFn(nl, i);
      if (a) {
        let [key, ev, did] = a;
        if (key === 'crm_updates' && /execute_sql/.test(nl) && !/^\s*(insert|update|upsert|merge|delete)/i.test(String(i.query || i.sql || ''))) key = null;
        if (key) res.arts.push(did ? art(key, 'distinct', String(did), 1, ev) : art(key, 'sum', null, 1, ev));
      }
      res.dept = d;
      return res;
    }
    const server = nl.split('__')[1] || '';
    res.dept = deptFromWords(server) || deptFromWords(nl.split('__').slice(2).join(' '));
    return res;
  }
  return res;
}

/** Classify a skill or agent name for the per department skill count. */
export function classifySkill(name) {
  return deptFromWords(name) || 'unclassified';
}
