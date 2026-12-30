// Profile assembly for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Turns scanner aggregates (artifact events, git counts, PR count, department time) into artifact counts and the
// departments block of an eeh.profile/1. Shared by the scanner (cli/index.js) and `eeh merge` (cli/merge.js),
// so a merge of one machine gives the same counts as the scan that made it.
import { DEPARTMENTS } from '../core/ee.js';
import { tally } from './scan-pages.js';

const r1 = x => Math.round(x * 10) / 10;

/**
 * assemble(input, params) -> { counts, evidence, departments }
 * input.events        artifact events [{ key, mode, id, n, ev }]
 * input.git           git aggregate or null: { used, commits, bugsFixed, code_lines_surviving, blame_complete, pages, templates }
 * input.prs           number of distinct pull request links
 * input.codeLines     agent written code lines, used only when git was not used
 * input.deptMs        { dept: active milliseconds }
 * input.skillsByDept  { dept: skills count }
 */
export function assemble({ events = [], git = null, prs = 0, codeLines = 0, deptMs = {}, skillsByDept = {} }, params) {
  const { counts, evidence } = tally(events, git);
  if (prs) { counts.prs_merged = prs; evidence.prs_merged = 'inferred'; }
  if (git && git.used) {
    if (git.commits) { counts.commits = git.commits; evidence.commits = 'measured'; }
    if (git.bugsFixed) { counts.bugs_fixed = git.bugsFixed; evidence.bugs_fixed = 'inferred'; }
    if (git.code_lines_surviving) { counts.code_lines_surviving = git.code_lines_surviving; evidence.code_lines_surviving = git.blame_complete ? 'measured' : 'inferred'; }
  } else if (codeLines) { counts.code_lines_surviving = codeLines; evidence.code_lines_surviving = 'inferred'; }

  const departments = {};
  for (const d of DEPARTMENTS) {
    const dep = { evidence: {} };
    const h = r1((deptMs[d] || 0) / 36e5);
    if (h > 0) { dep.active_hours = h; dep.evidence.active_hours = 'measured'; }
    if (skillsByDept[d]) dep.skills_count = skillsByDept[d];
    const arts = {};
    for (const [k, n] of Object.entries(counts)) {
      const spec = params.artifacts[k];
      if (!spec || spec.home !== d || !(n > 0)) continue;
      arts[k] = Math.round(n);
      dep.evidence[k] = evidence[k] || 'inferred';
    }
    if (Object.keys(arts).length) dep.artifacts = arts;
    const ordered = {};
    for (const k of ['active_hours', 'skills_count', 'artifacts', 'evidence']) if (dep[k] !== undefined && (k !== 'evidence' || Object.keys(dep.evidence).length)) ordered[k] = dep[k];
    if (Object.keys(ordered).length) departments[d] = ordered;
  }
  return { counts, evidence, departments };
}

/** Stable key order for profile readers. */
export const PROFILE_KEYS = ['schema', 'generator', 'method_version', 'archetype', 'window', 'humans', 'fte_country', 'sources', 'agents', 'departments', 'coverage'];
export const ordered = profile => Object.fromEntries(PROFILE_KEYS.filter(k => profile[k] !== undefined).map(k => [k, profile[k]]));
