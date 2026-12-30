# EEH interfaces

Employee Equivalent Headcount, by David Arnoux · heyarnoux.com

This is the contract between the core (`core/`, `schema/`) and everything built on it (CLI, web app, benchmarks, map, gap finder, leaderboard). If you need a change here, change the core and its tests first.

## Files

| file | what it is |
|---|---|
| `core/ee.js` | `compute()` and display helpers. Pure ESM, no Node imports, runs in Node 18+, browsers and GitHub Actions. |
| `core/params.json` | Every constant the method uses, each with source ids. `params_version` changes when a value changes. |
| `core/baselines.json` | The claim register. One entry per source claim with value, unit, URL, retrieval date, period, geography, sample and confidence. |
| `core/validate.js` | Zero dependency validator for a JSON Schema subset. Rejects any free text. |
| `core/integrity.js` | SHA-256 checksum for profiles. Catches hand edits only. |
| `schema/profile.schema.json` | `eeh.profile/1`. Built from params by `node scripts/build-schema.mjs`. Never edit by hand. |
| `schema/examples/*.json` | `empty`, `solo-builder`, `programmatic-10k-pages`, `david-real` (David's own scan, used by the live demo, not published in this repo). All sealed with a valid checksum. |
| `docs/solo-builder.result.json` | Full `compute()` output for the solo builder example. |

## Functions

```js
import { compute, fteHoursYear, sig2, fmt, fmtBand,
         DEPARTMENTS, DEPARTMENT_LABELS, EVIDENCE, CONFIDENCE, GENERATOR } from './core/ee.js';
import { validate, freeStringSchemas } from './core/validate.js';
import { sha256, canonical, checksum, seal, check } from './core/integrity.js';

compute(profile, params, baselines, options?) -> Result
  // options.measuredOnly = true drops every input whose evidence is self_reported (use it for ranking).
fteHoursYear(profile, params) -> number      // 1,736 unless profile.fte_country maps to an OECD value
productiveShare(params) -> number           // 0.80 since method 1.1.0. Task-basis units and estimator B divide by fteHoursYear x this
basisOf(artifactSpec) -> 'task' | 'gross'    // gross: code_lines_surviving, prs_merged, commits, emails_sent, tickets_resolved
sig2(x) -> number                            // 2 significant figures
fmt(x) -> string                             // "14", "2.9", "1,200", "0.012"
fmtBand({low, mid, high}) -> { mid, band }   // { mid: "13", band: "2.8 to 36" }

validate(schema, data) -> { ok: boolean, errors: string[] }
freeStringSchemas(schema) -> string[]        // should be [] for the profile schema

checksum(profile) -> "eeh1:<16 hex>"         // ignores the integrity field, key order does not matter
seal(profile) -> profile copy with integrity set
check(profile) -> boolean                    // true means "unchanged since sealed". Never call it "verified".
```

Loading data in the browser: `fetch('core/params.json')`, `fetch('core/baselines.json')` and `fetch('schema/profile.schema.json')`, then call the same functions. In Node, read the files with `fs` and `JSON.parse`.

Every producer of a profile (the CLI, the web form, the skill) must run `validate()` and then `seal()` before writing or sending it.

## Department keys

`DEPARTMENTS` in order: `product_eng`, `marketing`, `sales`, `ops_finance`, `people`, `unclassified`.

Labels for display are in `DEPARTMENT_LABELS` (for example `ops_finance` shows as "Ops and Finance"). `unclassified` holds agent time the scanner could not place. Users may move work between departments. Any artifact key is allowed in any department. Its hours per unit stay the same wherever it sits.

## Evidence enum

`EVIDENCE` = `measured`, `inferred`, `self_reported`.

- `measured` means counted directly from local data (a commit, a CRM write, an invoice created through a tool call).
- `inferred` means derived by a rule from local data (net lines as a stand-in for surviving lines, an email draft counted as an email).
- `self_reported` means typed in by the user. Shown hatched, excluded from ranking.

A missing evidence entry is treated as `inferred`. The key `active_hours` takes an evidence label too.

## Artifact keys

Hours are what one human needs per unit. Low is a fast human, high is a slow human. Keys in the same overlap group measure the same work, so only the lowest priority number present counts and the rest are listed as corroborating. `programmatic_pages` uses the decay rule in METHOD.md and reads `programmatic_templates` as its modifier.

| key | home department | unit | human hours per unit (low / mid / high) | overlap group | role | source ids |
|---|---|---|---|---|---|---|
| `code_lines_surviving` | product_eng | line | 0.081 / 0.202 / 0.54 | code | software engineer | eng.loc_per_day, eng.loc_per_month_jones, hours.us_day |
| `prs_merged` | product_eng | pull request | 16.692 / 20.865 / 27.821 | code (priority 2) | software engineer | eng.prs_per_week, hours.oecd_avg |
| `commits` | product_eng | commit | 2.579 / 4.163 / 4.163 | code (priority 3) | software engineer | eng.commits_per_year, hours.oecd_avg |
| `tests_written` | product_eng | test case | 0.1 / 0.25 / 0.5 | tests | QA engineer | eeh.assumption |
| `bugs_fixed` | product_eng | bug | 1 / 2 / 4 | bugs | software engineer | eeh.assumption |
| `data_queries` | product_eng | query or migration | 0.1 / 0.25 / 0.5 | data | data engineer | eeh.assumption |
| `articles` | marketing | long-form article | 3.5 / 6 / 10 | articles | content writer | mkt.blog_post_hours, mkt.seo_post_hours |
| `pages_published` | marketing | hand-built page | 10 / 15 / 20 | pages | web designer | mkt.landing_page_hours |
| `programmatic_pages` | marketing | template page | 10 / 15 / 20 | programmatic | SEO specialist | mkt.landing_page_hours, eeh.assumption |
| `programmatic_templates` | marketing | template | 0 / 0 / 0 | programmatic_templates (modifier, no hours) | SEO specialist | eeh.assumption |
| `posts` | marketing | social post | 0.5 / 1 / 2 | posts | social media manager | eeh.assumption |
| `newsletters` | marketing | newsletter issue | 2 / 4 / 6 | newsletters | content writer | eeh.assumption, mkt.blog_post_hours |
| `designs` | marketing | designed visual | 0.5 / 1.5 / 3 | designs | designer | eeh.assumption |
| `videos` | marketing | short video | 2 / 4 / 8 | videos | video editor | eeh.assumption |
| `emails_sent` | sales | personalised email | 0.145 / 0.198 / 0.289 | emails | SDR | sales.sdr_emails_day, hours.us_day |
| `prospects_researched` | sales | prospect or account | 0.05 / 0.167 / 0.417 | prospects | SDR | sales.prospect_research_minutes |
| `crm_updates` | sales | CRM record write | 0.03 / 0.05 / 0.1 | crm | sales ops | eeh.assumption |
| `proposals` | sales | proposal | 2 / 4 / 8 | proposals | account executive | eeh.assumption |
| `decks` | sales | slide deck | 4 / 8 / 16 | decks | account executive | eeh.assumption |
| `tickets_resolved` | ops_finance | support ticket | 0.324 / 0.405 / 0.623 | tickets | support agent | ops.tickets_per_day, hours.us_day |
| `dashboards` | ops_finance | report or dashboard | 2 / 4 / 8 | dashboards | analyst | eeh.assumption |
| `automations` | ops_finance | scheduled automation | 2 / 4 / 8 | automations | ops engineer | eeh.assumption |
| `invoices` | ops_finance | invoice | 0.15 / 0.25 / 0.5 | invoices | bookkeeper | eeh.assumption |
| `research_reports` | ops_finance | research brief | 2 / 4 / 8 | research | research analyst | eeh.assumption |
| `documents` | ops_finance | written document (50+ lines) | 0.5 / 1 / 2 | documents | operations manager | eeh.assumption, mkt.blog_post_hours |
| `job_descriptions` | people | job description | 0.5 / 1 / 2 | jds | recruiter | eeh.assumption |
| `candidates_screened` | people | candidate screened | 0.05 / 0.1 / 0.25 | candidates | recruiter | eeh.assumption, people.resume_screen_seconds |
| `onboarding_docs` | people | onboarding or policy doc | 1 / 2 / 4 | onboarding | people ops | eeh.assumption |

The `role` field in `params.artifacts` is there for the gap finder. Each key maps to exactly one role.

## Profile shape (eeh.profile/1)

```json
{
  "schema": "eeh.profile/1",
  "generator": { "name": "Employee Equivalent Headcount", "by": "David Arnoux", "url": "https://heyarnoux.com", "version": "0.1.0" },
  "method_version": "1.0.0",
  "archetype": "solo_builder",
  "window": { "from": "2026-09-20", "to": "2026-12-19", "days": 90 },
  "humans": 1,
  "fte_country": "FRA",
  "sources": { "claude_code": { "used": true, "coverage": 1 }, "codex": { "used": false }, "git": { "used": true, "coverage": 1 }, "self_report": { "used": false } },
  "agents": { "sessions": 180, "subagent_runs": 400, "active_hours": 300, "peak_parallel": 4, "output_tokens": 30000000, "tool_calls": 40000 },
  "departments": {
    "product_eng": {
      "active_hours": 200,
      "skills_count": 6,
      "artifacts": { "code_lines_surviving": 12000, "commits": 150 },
      "evidence": { "active_hours": "measured", "code_lines_surviving": "measured", "commits": "measured" }
    }
  },
  "coverage": 0.9,
  "integrity": "eeh1:0123456789abcdef"
}
```

Required: `schema`, `generator`, `method_version`, `window` (with `days`), `humans` (integer, 1 or more), `sources`, `agents`, `departments`. Optional: `archetype` (`solo_builder`, `agency`, `saas_startup`), `fte_country` (any key of `params.fte_hours_by_country.values`), `coverage`, `integrity`. Every object has `additionalProperties: false`. Every string is a constant, an enum or a strict pattern (dates `YYYY-MM-DD`, versions `x.y.z`, checksum `eeh1:` plus 16 hex). There is no field that can hold a path, a repo name, a prompt or a person's name.

## Result shape

Numbers are raw floats. Round only for display, with `fmt()` or the ready-made `display` strings. Example for `solo-builder` (numbers rounded here for reading, departments trimmed to one):

```json
{
  "generator": { "name": "Employee Equivalent Headcount", "by": "David Arnoux", "url": "https://heyarnoux.com" },
  "method_version": "1.0.0",
  "params_version": "1.0.0",
  "measured_only": false,
  "window": { "days": 90, "from": "2026-09-20", "to": "2026-12-19", "fte_hours_year": 1736, "fte_hours_window": 428.055, "short_window": false, "annualised": false },
  "humans": 1,
  "agent_ee": { "low": 0.701, "mid": 3.858, "high": 17.381 },
  "eeh": { "low": 1.701, "mid": 4.858, "high": 18.381 },
  "leverage": { "low": 1.701, "mid": 4.858, "high": 18.381 },
  "ceiling": { "eeh": 7.644, "note": "Output alone. Humans plus the higher estimator in every department, shown as an upper reference only." },
  "time_only": { "eeh": 3.5, "note": "Agent time alone. Humans plus the time estimate (B mid) in every department that has one." },
  "display": { "eeh": "4.9", "band": "1.7 to 18", "leverage": "4.9x", "headline": "EEH 4.9, range 1.7 to 18", "ceiling": "7.6", "time_only": "3.5" },
  "confidence": "medium",
  "agreement": { "label": "within_threshold", "ratio": 3.506 },
  "departments": {
    "product_eng": {
      "label": "Product and Engineering",
      "ee": { "low": 0.467, "mid": 3.062, "high": 15.278 },
      "display": { "mid": "3.1", "band": "0.47 to 15" },
      "A": {
        "available": true, "low": 2.299, "mid": 5.733, "high": 15.278,
        "hours": { "low": 984, "mid": 2454, "high": 6540 },
        "measured_share": 1,
        "drivers": [
          { "key": "code_lines_surviving", "count": 12000, "units": 12000, "hours_mid": 2424, "evidence": "measured", "share": 0.988, "source": ["eng.loc_per_day", "eng.loc_per_month_jones", "hours.us_day"] },
          { "key": "tests_written", "count": 120, "units": 120, "hours_mid": 30, "evidence": "measured", "share": 0.012, "source": ["eeh.assumption"] }
        ],
        "corroborating": [ { "key": "commits", "count": 150, "evidence": "measured" } ]
      },
      "B": { "available": true, "low": 0.467, "mid": 1.635, "high": 4.205, "active_hours": 200, "evidence": "measured" },
      "ratio": 3.506,
      "agreement": { "label": "within_threshold", "ratio": 3.506 },
      "ceiling": 5.733,
      "blend": "geometric_mean",
      "confidence": "medium",
      "skills_count": 6,
      "explanation": "Output estimate 5.7 from 12,000 code lines surviving (99%); 120 tests written (1%). Time estimate 1.6 from 200 agent active hours. The two agree within 3.5x so EEH uses their geometric mean."
    }
  },
  "tokens": { "output_tokens": 30000000, "converted": false, "note": "Tokens are reported for context and stay out of the count." },
  "agents": { "sessions": 180, "subagent_runs": 400, "active_hours": 300, "peak_parallel": 4, "output_tokens": 30000000, "tool_calls": 40000 },
  "flags": [ { "code": "self_reported_inputs", "message": "Some inputs are self reported. They are shown hatched and left out of rankings." } ],
  "sources": ["ai.rct_copilot", "ai.rct_writing", "ai.time_saved_claude", "eeh.assumption", "eng.loc_per_day", "hours.oecd_avg", "hours.us_day", "mkt.blog_post_hours"]
}
```

Field notes:

- `departments` always has all six keys, in `DEPARTMENTS` order, even when empty (`ee` all zero, `blend` = `none`, `confidence` = `none`).
- `blend` is one of `geometric_mean`, `capped_geometric_mean`, `output_only`, `time_only`, `none`.
- `confidence` (overall and per department) is one of `medium`, `low`, `none` in version 1 (`CONFIDENCE_CAP` = `medium`). `high` stays in the enum for a later version that checks estimates against tracked human time and reviewed output. Overall = the weakest label among departments that carry 20 percent or more of agent EE.
- `agreement` (overall and per department) is `{ label, ratio }`, with label one of `close` (within 2x), `within_threshold` (within 5x), `disagree` (above 5x), `single`, `none`. Overall = the widest gap among departments that carry 20 percent or more of agent EE. Agreement never lifts confidence.
- `leverage` is `eeh / humans`.
- Since method 1.2.0 an `output_only` department has `ee` all zero, `confidence` = `low` and `unchecked` = `{ low, mid, high }`, the output estimate it would have counted. Other departments carry `unchecked: null`. `output_unchecked` sums them (plus `reading`, the same with humans added). `display.status` is `eeh`, `output_only` (agent EE 0 with an unchecked reading) or `none`. `display.unchecked`, `display.unchecked_band`, `display.unchecked_reading` and `display.unchecked_reading_band` are null when there is no reading. With `status` = `output_only`, `display.headline` reads "No EEH yet. Output-only reading 190, range 75 to 490".
- `ceiling` is output alone (higher estimator per department). `time_only` is agent time alone (B mid per department). Show both as references next to the headline EEH, for example "Agent time alone gives 7.2. Output alone gives 65."
- `flags[].code` is one of `short_window`, `estimators_disagree` (with `department`), `no_agent_work`, `self_reported_inputs`.
- `sources` lists claim ids from `core/baselines.json` that fed this result. Show them next to the number.
- Org chart headcount per department = `departments[k].ee.mid` (show `display.mid`, cubes can round it).

## Rules for every consumer

1. Show the band next to every EEH number. Use `display.headline` or `display.eeh` plus `display.band`.
2. Never put a scan result on the same axis as company or country benchmarks. Those use other methods (C and D in METHOD.md).
3. Never convert tokens into people.
4. Credit line on every shareable surface: "Employee Equivalent Headcount by David Arnoux · heyarnoux.com".
5. Rank on `compute(profile, params, baselines, { measuredOnly: true })`, never on the default result.
