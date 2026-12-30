// Skill counter for Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Reads file and folder names only in .claude/commands, .claude/skills, .claude/agents (per project and in the
// home folder) and ~/.codex/prompts. Counts skills per department. Names are matched in memory and dropped.
import fs from 'node:fs';
import path from 'node:path';
import { classifySkill } from './classify.js';

const SUBS = [['.claude', 'commands'], ['.claude', 'skills'], ['.claude', 'agents'], ['.codex', 'prompts'], ['.codex', 'skills']];

function names(dir) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const e of ents) {
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory() || e.isSymbolicLink()) { out.push(e.name); continue; }
    if (/\.(md|markdown|txt|ya?ml)$/i.test(e.name)) out.push(e.name.replace(/\.[^.]+$/, ''));
  }
  return out;
}

/** countSkills(roots) -> { total, byDept: { dept: n } }. roots are folders that may hold .claude or .codex. */
export function countSkills(roots) {
  const seen = new Set();
  const byDept = {};
  for (const r of roots) {
    for (const [a, b] of SUBS) {
      for (const n of names(path.join(r, a, b))) {
        const k = n.toLowerCase();
        if (seen.has(k) || /^readme$|^index$|^_/.test(k)) continue;
        seen.add(k);
        const d = classifySkill(n);
        byDept[d] = (byDept[d] || 0) + 1;
      }
    }
  }
  return { total: seen.size, byDept };
}
