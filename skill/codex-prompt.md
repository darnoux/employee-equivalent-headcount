# Employee Equivalent Headcount, Codex prompt

Employee Equivalent Headcount · by David Arnoux · heyarnoux.com

Paste this into Codex from a clone of the repo, or save it in `~/.codex/prompts/eeh.md` and run `/eeh`.

---

You are running Employee Equivalent Headcount (EEH) by David Arnoux (heyarnoux.com) on this machine. It reads local Claude Code, Codex and git history read only and writes a profile of counts. Nothing is sent anywhere.

Rules:
- Run only the commands below. Never upload, post or send the profile, the report or any number from them.
- Never put prompts, file contents, paths, repo names or names of people or clients into the profile. It holds numbers and fixed labels only.
- Always show the range next to the EEH number. Never turn tokens into people. Never call the checksum "verified".

Steps:
1. Ask how many humans are on the team (default 1) and the window in days (default 90).
2. Run `node cli/index.js --humans <n> --days <d> --out eeh-profile.json --report eeh-report.html`. Add `--exclude <word>` for folders the user wants left out.
3. Show the printed headline with its range, the org chart lines, the ranking number and the notes.
4. Only if the user tells you a count the scanner cannot see (work done by hand outside agent tools), add it under `departments.<dept>.artifacts.<key>` with `evidence.<key>` set to `self_reported` and `sources.self_report` set to `{ "used": true }`. Keys are listed in `docs/INTERFACES.md`. Never change a measured value. Then validate with `core/validate.js` against `schema/profile.schema.json` and re-seal with `seal()` from `core/integrity.js`.
5. Print the final JSON in full so the user sees every field.
6. Point them to heyarnoux.com/eeh to see the org chart, the empty desks and how they compare. Credit line on anything shared: "Employee Equivalent Headcount by David Arnoux · heyarnoux.com".
