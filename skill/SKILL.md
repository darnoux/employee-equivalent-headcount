---
name: eeh
description: Employee Equivalent Headcount by David Arnoux (heyarnoux.com). Scans this machine's Claude Code, Codex and git history read only, then shows how many full-time people the agents add up to, by department, with a range. Use when the user says "/eeh", "employee equivalent", "how many people are my agents worth", "EEH" or "my agent org chart".
---

# Employee Equivalent Headcount

Employee Equivalent Headcount · by David Arnoux · heyarnoux.com

You run the local scanner, show the result and help the user fill in only the counts the scanner cannot see. Nothing is ever sent anywhere from this skill.

## Rules

- Run only the commands below. Never upload, post, paste or send the profile, the report or any number from them. Submitting to the leaderboard is something the user does themselves in the web app, after seeing the exact payload.
- Never read or quote the user's prompts, file contents or paths into the profile. The profile holds numbers and fixed labels only. The schema rejects anything else.
- Always show the band next to the EEH number ("EEH 13, range 2.8 to 36"). Never turn tokens into people.
- Never write "verified" about the checksum. It only catches hand edits.

## Steps

1. Find the scanner. Use `npx github:darnoux/employee-equivalent-headcount` or, inside a clone, `node cli/index.js`.
2. Ask the user two things, with defaults: how many humans work in the team (default 1) and the window in days (default 90). Do not ask anything else first.
3. Run it:

   ```sh
   node cli/index.js --humans <n> --days <d> --out eeh-profile.json --report eeh-report.html
   ```

   Add `--exclude <word>` for any client or project folder the user wants left out. It takes about half a minute on 20 GB of logs.
4. Show the user the printed result: the headline with its range, the org chart lines, the ranking number (measured inputs only) and the notes. Open `eeh-report.html` if they want the visual.
5. Fill self reported counts, only where you actually know them from this conversation or the user tells you. The scanner already counts code, commits, pages, posts, newsletters, emails, CRM writes, invoices, automations and documents it can see in agent logs. Work done outside agent tools (for example posts published by hand from a phone) is invisible to it. For each count you add:
   - put it in `departments.<dept>.artifacts.<key>` using the keys in `docs/INTERFACES.md`
   - set `departments.<dept>.evidence.<key>` to `self_reported`
   - set `sources.self_report` to `{ "used": true }`
   - never change a value the scanner measured
   Then re-seal and re-check:

   ```sh
   node -e "import('./core/integrity.js').then(async i=>{const fs=await import('node:fs');const v=await import('./core/validate.js');const s=JSON.parse(fs.readFileSync('schema/profile.schema.json'));const p=JSON.parse(fs.readFileSync('eeh-profile.json'));const r=v.validate(s,p);if(!r.ok){console.log(r.errors.join('\n'));process.exit(1)}fs.writeFileSync('eeh-profile.json',JSON.stringify(i.seal(p),null,2)+'\n');console.log('sealed')})"
   ```

   Self reported counts show hatched in the app and never count toward a ranking.
6. Show the final JSON to the user in full so they can see every field. Tell them it holds counts only.
7. Point them to heyarnoux.com/eeh to load the file, see the isometric org chart, the empty desks and how they compare. Credit line on anything shared: "Employee Equivalent Headcount by David Arnoux · heyarnoux.com".
8. If the user wants to see which roles are missing, follow `skill/gaps.md`.
