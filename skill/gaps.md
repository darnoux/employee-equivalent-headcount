---
name: eeh-gaps
description: Find the empty desks in your Employee Equivalent Headcount and draft local skill stubs for the top 3. Use when someone says "what employees am I missing", "empty desks", "what should I build next" or "/eeh-gaps". Works in Claude Code and Codex. Runs locally and sends nothing anywhere.
---

# Empty desks, build this next

Employee Equivalent Headcount by David Arnoux · heyarnoux.com

This skill reads your EEH profile, finds the roles where we saw no signal (the empty desks) and drafts a skill stub for each of the top 3. Every gap is a guess from local data. You decide what gets built.

## Steps

1. Find the profile. Use `eeh-profile.json` in the current folder. If there is none, run `npx github:darnoux/employee-equivalent-headcount scan --out eeh-profile.json` first and show the person the result.

2. Ask one question with a default. "Which company type should I compare you to? solo builder (default), agency or SaaS startup." Use the profile's `archetype` when it is set.

3. Run the gap finder locally from the repo root (or from `node_modules/employee-equivalent-headcount`):

   ```bash
   node --input-type=module -e '
   import fs from "node:fs";
   import { compute } from "./core/ee.js";
   import { findGaps } from "./core/gaps.js";
   const r = p => JSON.parse(fs.readFileSync(p, "utf8"));
   const params = r("core/params.json"), ref = r("core/reference-org.json");
   const profile = r(process.env.EEH_PROFILE || "eeh-profile.json");
   const result = compute(profile, params, r("core/baselines.json"));
   const g = findGaps(profile, result, ref, { params, archetype: process.env.EEH_ARCHETYPE });
   console.log(JSON.stringify({ archetype: g.archetype, top: g.top, gaps: g.gaps.map(x => ({ id: x.id, title: x.title, status: x.status, reason: x.reason, suggestion: x.suggestion })), not_visible: g.not_visible.map(x => ({ title: x.title, reason: x.reason })) }, null, 2));
   '
   ```

4. List the person's existing skill and agent names, names only, never file contents:
   - Claude Code: `ls ~/.claude/skills ~/.claude/commands ~/.claude/agents .claude/skills .claude/commands .claude/agents 2>/dev/null`
   - Codex: `ls ~/.codex/prompts .codex/prompts 2>/dev/null`

5. Check each of the top 3 gaps against those names. If a skill name already covers the role (for example `linkedin` or `post-writer` for the social media manager desk), say "you have `<name>`, the scan saw no output from it in this window" and move to the next gap. Show the person the final 3 before writing anything.

6. Draft one stub per gap in `.claude/skills/<suggestion.name>/SKILL.md` (Claude Code) or `.codex/prompts/<suggestion.name>.md` (Codex). Never overwrite a file that exists. Each stub holds:
   - frontmatter with `name` and a one line `description` built from `suggestion.does`
   - a "What it needs" list from `suggestion.inputs`
   - a "Steps" section with 3 to 5 plain steps, every outward action (send, post, publish, pay) staged for the person to approve
   - a "Counts toward" line naming `suggestion.raises`, so the next EEH scan picks the output up
   - the line `Suggested by Employee Equivalent Headcount by David Arnoux · heyarnoux.com`

7. Roles in `not_visible` (lead researcher, support agent, candidate screener) only show up through a named tool such as a helpdesk or an applicant tracking system. Leave them out of the top 3. Mention them in one line as "not visible to the scanner".

8. Report in five lines or fewer. The 3 empty desks, the files written, the assumed volume behind each uplift and the reminder that the person can mark any desk "a human does this" or "not needed" in the web app.

## Rules

- Local only. No network calls, no uploads, no reading file contents beyond the profile.
- Say "we saw no signal for X". Leave room for a human who already does the work.
- Words to use: empty desks, missing employees, build this next.
- Keep to plain words from the list above. No em dashes.
