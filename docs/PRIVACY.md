# EEH privacy and threat model

Employee Equivalent Headcount

Nothing leaves your machine unless you press Submit. You see the exact payload first.

This file lists every file EEH reads, every field it keeps, every process it starts and every network destination it talks to. Every part of the code must match this list. Tests enforce the parts marked "tested".

## What we protect

Agent logs hold the most private text on a builder's machine. Prompts, client names, file paths, repo names, email bodies, credentials pasted by mistake. The threat is any of that ending up in a profile, a share link, a PNG, a leaderboard entry or a log line.

## Files read (CLI scanner, read only)

`~` is your home folder (or `--home`). An agent folder is a working folder or a written file's folder seen in a Claude Code or Codex log.

| source | path | what is read |
|---|---|---|
| Claude Code | `~/.claude/projects/**/*.jsonl`, subagent files included (or `--claude-dir`) | record type, timestamp, message id, request id, usage token counts, tool names, working folder, paths and text of tool calls (classified in memory), subagent type, PR links. Next to each subagent file, `agent-<id>.meta.json` is read for two fields only, the agent type and the spawn call id, so a research run counts once. Temp projects (`-private-tmp-*`, `-tmp-*`) are skipped. The first 64 KB of each main session file is read once more for its working folder and start time, so git can start early. |
| Codex | `~/.codex/sessions/**/*.jsonl` and `~/.codex/sessions/**/*.jsonl.zst`, every file with those endings at any depth up to 6 folders (or `--codex-dir`) | record type, timestamp, working folder, token counts, tool names, tool call text and patch bodies (classified in memory, then counted) |
| Git | repos that contain an agent folder, found by checking for `.git` in that folder and its parents. Your home folder and `/` are never scanned as repos. | `git log --numstat` counts and `git blame` line counts per commit, filtered by your git author |
| Skills | `.claude/commands`, `.claude/skills`, `.claude/agents`, `.codex/prompts` and `.codex/skills`, inside your home folder, each agent folder and each repo root | file and folder names only, to count skills per department |
| EEH itself | `package.json`, `core/params.json`, `core/baselines.json` and `schema/profile.schema.json` in the EEH install folder | the constants and the schema |

Working folders and written file folders are kept in memory for three jobs. They decide whether `--exclude` drops a session. They point git at the right repos. They say where to look for skill folders. They never reach the profile, the report or any output. They are dropped when the scan ends.

Claude Code logs are streamed line by line. Codex logs are read one file at a time, whole, then parsed in memory and dropped before the next file. Text is matched in memory to classify a tool call or count lines, then dropped. Nothing read is written anywhere except the final counts.

### Path allowlist (tested)

`test/privacy.test.mjs` runs the scanner on a fake home folder, records every path it lists, opens, stats or reads. It fails if one falls outside this list. It also checks the Codex file pattern and the skill folder list in the code against this block. `{folder}` is the home folder, an agent folder, one of their parents or a repo root. `{eeh}` is the EEH install folder.

```allowlist
list  ~/.claude/projects
list  ~/.claude/projects/**
read  ~/.claude/projects/**/*.jsonl
read  ~/.claude/projects/**/subagents/*.meta.json
list  ~/.codex/sessions
list  ~/.codex/sessions/**
read  ~/.codex/sessions/**/*.jsonl
read  ~/.codex/sessions/**/*.jsonl.zst
check {folder}/.git
list  {folder}/.claude/commands
list  {folder}/.claude/skills
list  {folder}/.claude/agents
list  {folder}/.codex/prompts
list  {folder}/.codex/skills
read  {eeh}/package.json
read  {eeh}/core/params.json
read  {eeh}/core/baselines.json
read  {eeh}/schema/profile.schema.json
```

`list` reads the names in a folder. `check` only asks whether a path exists. `read` opens a file. Any of the three may also look up a path's size and date.

## Fields kept

Only the fields in `schema/profile.schema.json` (`eeh.profile/1`). That schema allows numbers, booleans, fixed constants, enums and three strict patterns (dates, versions, the checksum). It has no field that can hold a path, a name, a prompt, a repo, a URL or any free text. `core/validate.js` rejects a profile with any extra field or any string outside those rules (tested in `test/core.test.mjs`).

## Merge ledger (`--ledger` and `eeh merge`)

`eeh --ledger [file]` also writes a merge ledger (`eeh.ledger/1`, default `eeh-profile.ledger.json` next to the profile). It is off unless you ask for it. It lists the items behind the scan so `eeh merge` can count each one once across machines.

| item | stored as |
|---|---|
| session | hash of the session file name (the session id), the department time split, token and tool call counts |
| subagent run | hash of the spawn call id from its meta file, the same counts |
| tool call | hash of the tool call id, plus the artifact events it produced |
| artifact event | artifact key, mode, count, evidence label, a hash of its dedupe id (a path or a tool call id) and for pages a hash of the folder |
| commit | hash of the SHA, surviving lines, bug fix 0 or 1, bulk pages and templates |
| pull request | hash of owner/repo#number |

Every hash is SHA-256 cut to 16 hex characters (64 bits). The ledger stores counts and stable 64 bit identifier hashes. It stores no raw paths, names, prompts, repository names, URLs or commit text. The hashes support deduplication. They are pseudonymous: someone holding a candidate ID can test it, so the ledger stays on your machines. The canary test checks that no raw path, name or URL reaches the file (`test/merge.test.mjs`). The ledger is never part of a profile, a share link, a PNG, the report or a leaderboard entry. The web app never reads it.

`eeh merge <profile.json> ...` reads only the profile files named on the command line and the `.ledger.json` file next to each one. It checks that every profile is sealed and that its ledger carries the profile's checksum. It writes the merged profile (`--out`, default `eeh-merged.json`) and its ledger. The merged profile adds `sources.machines`, one entry per scan with a fixed label (`machine-1`, `machine-2` and so on) and counts only: sessions, subagent runs, commits, pull requests kept and duplicates dropped. Labels match `^machine-[0-9]{1,2}$`, so they can hold no machine or client name. It starts no process and opens no network connection.

## Processes started

`git` only, with fixed arguments, run by the CLI. No shell strings built from file content. The web app starts no processes.

## Network

| part | destinations |
|---|---|
| core (`core/`) | none. No Node imports, no fetch (tested). |
| CLI (`cli/`) | none. No `http`, `https`, `net`, `dns` or fetch imports (tested in `test/cli.test.mjs:149`). |
| web app | its own origin only. Content Security Policy `default-src 'self'`. No analytics, no fonts or images from third parties. |
| share links | aggregates only, placed in the URL hash so they never reach a server log |
| leaderboard | only when the user presses Submit. The app opens a prefilled GitHub issue form showing the exact JSON first. The user posts it from their own GitHub account. The CLI never submits. |

## Canary test

The CLI test suite plants a fake log with canary strings in every text field (prompt, path, repo name, email body, tool input, commit message). After a scan, the profile, the result, any share URL and stdout must contain none of them (tested in `test/cli.test.mjs:91`).

## Leaderboard data

A leaderboard entry holds the profile counts, the method version, the window, the evidence labels, the GitHub user id and an optional display name of up to 40 characters. The GitHub Action recomputes EEH from the counts with `core/ee.js` and ignores any number the user typed. To delete an entry, comment `/remove` on the issue from the account that submitted it, or open a pull request that removes the entry file. The Action then rebuilds the board without it. Company names appear only on entries the maintainer checks by hand.

## Integrity checksum

Profiles carry `integrity`, a SHA-256 based checksum of their content. It catches accidental hand edits. Anyone can recompute it, so it proves nothing about who made the file or whether the counts are true. The app and the leaderboard never call it "verified".
