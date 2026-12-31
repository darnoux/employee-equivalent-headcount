# EEH method, version 1.2.0

Employee Equivalent Headcount

This file pre-registers the method. The blend rule, the disagreement threshold, the confidence labels and every constant are fixed here before anyone sees a leaderboard. A change to any of them bumps `method_version` or `params_version` and gets a line in the changelog at the bottom.

## What EEH counts

EEH answers one question. How many full-time people would it take to produce what this team and its agents produced in the window?

```
EEH = humans + agent EE
agent EE = sum over departments of the blended department estimate
leverage = EEH / humans
```

The human counts as 1 for the work they did without agents. If all of their time went to steering the agents, that 1 is already inside the agent work, so read agent EE on its own instead (15 in the founder example, next to an EEH of 16).

Human steering time also sits inside agent active hours. A gap under 5 minutes counts as continuous agent work, so the minutes a person spends reading output and typing the next prompt count toward estimator B. Version 1 leaves that overlap in and says so here.

EEH leaves out the coordination layer, the project manager and the meetings a team of that size would need to stay in step.

Agent EE is an average headcount over the window. A window of 80 days with agent EE of 6 means the agents did about what 6 full-time people would do in those 80 days. Nothing is annualised.

EEH is people plus AI employees. The AI part is a quantity-based capacity estimate of the human work the agent output stands in for. It counts volume that survived. Correctness, usefulness and business value need a look at the work itself. Whether a job was replaced, or would ever have been filled, sits outside what it measures.

One full-time year is 1,736 hours (OECD average hours actually worked per worker, 2025). This is one fixed normalisation. The window share is `1,736 x days / 365`.

Not every worked hour goes to the task. Meetings, email, admin and context switches take the rest. EEH uses one fixed productive share p = 0.80, so a full-time year holds 1,736 x 0.80 = 1,389 focused hours. The source is SPI Research's 2026 Professional Services Maturity Benchmark of 509 firms. It reports average billable utilization of 67.6 percent in 2025 and a target of 75 percent of a 2,000 hour year. Against the 1,736 hours actually worked, the average comes to 1,352 billable hours (78 percent) and the target to 1,500 (86 percent). 0.80 sits between the two. https://spiresearch.com/the-truth-about-billable-utilization/

Every output unit in `core/params.json` carries a basis tag.

- `task` units are stated as hours on the task (an article takes 6 hours to write). Estimator B is task basis too. They divide by the focused year, 1,389 hours.
- `gross` units come from output per paid working day or year (lines per developer day, pull requests per engineer week, commits per developer year, emails per SDR day, tickets per support agent day). Those rates already include the meetings and the admin, so they stay on 1,736. The gross units are `code_lines_surviving`, `prs_merged`, `commits`, `emails_sent` and `tickets_resolved`.

p is fixed. The result card has no toggle for it. `docs/SENSITIVITY.md` shows the headlines at p = 1.0, 0.80 and 0.55.

Users can pick a country (`--country` in the CLI, a menu in the manual form) to use that country's OECD figure for their own working year. OECD warns that these figures suit trends within a country better than comparisons of levels between countries, since national sources and methods differ. The page shows that warning next to the menu. Two EEH figures computed with different countries are therefore not comparable to the hour. Leave the default for any figure you compare with someone else's.

## Measurement spec

The scanner (`cli/`) and every other producer of a profile follow these rules.

| topic | rule |
|---|---|
| Window | Default 90 days back from today. Never longer than the oldest local log. Claude Code keeps roughly 30 to 80 days of history on most machines, so the real window is often shorter. The profile stores `from`, `to` and `days`. |
| Unit of time | Agent active hours. Two agent events less than 5 minutes apart count as continuous work. Longer gaps count as idle. Each session file and each subagent file is timed on its own, so parallel agents add up. |
| Dedupe | Streamed chunks of one model message share a message id and count once. Git commits dedupe by SHA across clones and worktrees. Autosync and bot commits are dropped. Lockfiles, minified files, `dist/`, `build/`, `vendor/`, source maps and `node_modules` never count. |
| Human vs agent | Only agent-authored writes count toward agent EE. Text a human typed is excluded. Commits count when their lines came from an agent tool call or the repo is worked on by agent sessions in the window. Humans are already counted once in `humans`. |
| Multi-agent work | Work done by subagents counts once, at the subagent. The parent's spawn call is orchestration and adds no output. Two agents editing the same file count the surviving lines once. |
| Research | One research subagent run (types matching research, scout, researcher or analyst) counts as one `research_reports`. The spawn call and the run share the spawn's tool id, so they count once together. Files written inside that run add 0. Research or document files written outside a research run count once per distinct path. General-purpose subagents never count as research. |
| Survival | Code counts as lines still present at HEAD (`code_lines_surviving`). Where a scanner can only see net lines added, it labels the value `inferred`. Pages count once per published page, drafts never. |
| Deleted work | Work deleted inside the window does not count. Time spent on it still shows up in active hours, which is why estimator B applies a survival share. |
| Department | Each tool call is classified by tool name first, then file path and working folder keywords, then skill or subagent name. A session's active hours are split across departments in proportion to its classified tool calls. Neutral calls (read, search, spawn) do not vote. Sessions with no classified calls go to `unclassified`. Users can move work between departments. |
| Evidence | Every input carries `measured`, `inferred` or `self_reported`. Self-reported inputs show hatched and stay out of ranking. |

One artifact never counts as independent evidence in both estimators. A and B describe the same work twice, so the method treats them as alternatives and blends them into one figure that sits between the two.

## Estimator A, output based

For each department, count artifacts and multiply by the hours one human needs per unit (low, mid, high from `core/params.json`). Divide by the FTE hours in the window.

```
A = [ sum over gross units(count x hours) / 1,736 + sum over task units(count x hours) / 1,389 ] x 365 / days
```

Rules.

- Overlapping keys share a group (`code_lines_surviving`, `prs_merged` and `commits` measure the same coding work). Only the highest priority key present counts. The others appear as corroborating.
- Programmatic pages. The first 10 pages per template count at the full page rate (15 hours mid). Every further page counts at 5 percent of that rate. Each template is capped at 60 page equivalents. 10,000 pages on one template therefore count as 60 pages, about 900 human hours.
- Tokens stay out of A. They are reported next to the result for context.

## Estimator B, time based

```
B = agent active hours x speedup x survival / (1,389 x days / 365)
```

- speedup is how many human hours one agent active hour stands in for. Low 2, mid 5, high 10. The low end of 2 is a modelling choice bracketed by two randomised trials. Noy and Zhang's 40 percent cut in writing time converts to 1.67x throughput (1 / 0.6). Peng et al. report coding 55.8 percent faster (71 against 161 minutes), about 2.3x. The mid matches Anthropic's estimate of 80 percent of task time saved. That mid is a vendor estimate, model-scored on Claude.ai conversations, so treat it as illustrative. The high end matches 90 percent saved.
- Evidence the other way. The METR 2025 randomised trial found experienced open-source developers took 19 percent longer on their own repos when allowed AI tools (16 developers, 246 tasks, early 2025 tools). https://arxiv.org/abs/2507.09089 METR's update of 24 Feb 2026 (57 developers, 800+ tasks, tools from Aug 2025) found 18 percent less time for returning developers and 4 percent less for new ones. Neither result is statistically significant and METR calls it an "unreliable signal". https://metr.org/blog/2026-02-24-uplift-update/ The speedup band starts at 2, so EEH would overstate a profile like either one.
- What this does to the founder example. Product and Engineering is capped (output is about 10x the time estimate), so its EE sits at the time estimate x 2.24. One capped Product and Engineering agent active hour now equals about 9.8 paid human hours (5 x 0.7 x 2.24 / 0.80). Under 1.0.0 it was 7.8.
- survival is the share of agent time that produced work someone kept. Low 0.5, mid 0.7, high 0.9. This is an EEH assumption.

## Blend rule (pre-registered)

Per department, with ratio = larger mid / smaller mid.

| case | mid | band | confidence |
|---|---|---|---|
| A and B both present, ratio 5 or less | geometric mean of A mid and B mid | lowest low to highest high | medium |
| A and B both present, ratio above 5 | lower mid x square root of 5 (about 2.24) | lower estimator's low to its high x 2.24 | low |
| only A present (output with no scanned agent time) | 0. A is reported as an output-only reading, unchecked | 0 | low |
| only B present | B | B | medium when active hours are measured, else low |
| neither | 0 | 0 | none |

EEH counts output only where agent time was scanned for it. Output with no scanned agent time is shown as an output-only reading, unchecked, outside the headline and the rankings. Removing agent time can only lower an EEH.

Known gap, queued for 1.3.0. The blend is still not continuous at A = 0. A department with agent time and no counted output reads the full time estimate B. The same department with a little counted output is capped at the lower mid x 2.24, which can sit well below B. Leaving output out of a scan can therefore raise a department. 1.2.0 closes the gap on the time side only. The fix for the output side waits for 1.3.0 so it can be registered before anyone sees its effect on their number.

The output-only row is the limit of the capped rule as B falls to 0. With A fixed, 0 agent hours give 0. 0.01 hours give 2.24 x B, a figure close to 0. So the blend stays continuous at B = 0 and needs no new constant. The result carries `output_unchecked` (low, mid, high, summed over output-only departments) and one `output_unchecked` flag per department. When agent EE is 0 and an output-only reading exists, the headline shows no EEH and reads "No EEH yet. Output-only reading 190, range 75 to 490." with a request for a scan that includes agent logs. When only some departments are output-only, their reading sits on a separate line under the headline. The leaderboard ranks EEH only. Entries with no agent EE stay on the board unranked. `ceiling` still uses the higher estimator in every department, output-only ones included. Scans from several machines can be combined with `eeh merge` (see the README), which dedupes sessions, commits, pull requests and pages before counting.

Version 1 caps confidence at medium. A and B describe the same work and share assumptions, so their agreement is no independent check. Confidence goes to high only after estimates are compared with tracked human time and reviewed output. Agreement is reported as its own value per department and overall. The labels are `close` (within 2x), `within_threshold` (within 5x), `disagree` (above 5x), `single` (one estimator) or `none`.

Above a 5x gap the band follows the lower estimator, from its low to its high x 2.24. The higher estimator's own mid can therefore sit outside the band. In the founder example the Product and Engineering output estimate is 50, well above that department's band of 1.4 to 28.

The capped rule equals the geometric mean exactly at the threshold, so the result moves smoothly as either estimator changes. It never falls when either estimator rises (`test/core.test.mjs` checks this). Windows under 30 days drop every label to low and raise the `short_window` flag.

The headline band is the sum of department lows and highs plus humans. The overall confidence is the weakest label among departments that carry 20 percent or more of agent EE. The result also carries two references. `time_only` is humans plus the time estimate in every department (8.7 in the founder example). `ceiling` is humans plus the higher estimator in every department (69 in the founder example). EEH sits between them and, in the founder example, stays near the time estimate.

Display rounds to 2 significant figures and always shows the band. "EEH 16, range 3.2 to 45."

## Constants

Every constant lives in `core/params.json` with the ids of the claims behind it. Every constant is registered with a date. Public evidence is linked where it exists. Constants that cite only `eeh.assumption` are EEH working assumptions with no public benchmark (listed under Assumptions below). The claims live in `core/baselines.json` with value, unit, source URL, retrieval date, period, geography, sample and confidence. Confidence is `high` (official statistics, peer review or large samples), `med` (large practitioner benchmarks), `low` (folk figures and secondary citations) or `illustrative` (one vendor source or an EEH assumption).

Main sources.

- OECD average annual hours actually worked, 2025. https://sdmx.oecd.org/public/rest/data/OECD.ELS.SAE,DSD_HW@DF_AVG_ANN_HRS_WKD,1.0/all?startPeriod=2022
- SPI Research, The truth about billable utilization, 509 firms, 2025 data. https://spiresearch.com/the-truth-about-billable-utilization/
- BLS American Time Use Survey, hours per workday. https://www.bls.gov/news.release/atus.nr0.htm
- LinearB 2026 engineering benchmarks, 8.1M pull requests. https://linearb.io/resources/engineering-benchmarks-study/
- GitClear commits per developer, 878,592 developer-years. https://www.gitclear.com/research_studies
- Orbit Media blogger survey on writing time. https://www.marketingprofs.com/charts/2022/48014/the-state-of-blogging-in-2022-post-length-and-writing-trends
- Bridge Group SDR report 2025. https://www.bridgegroupinc.com/research/2025-sdr-models-metrics-report-the-bridge-group
- Tickets per support agent per day (13, 20 and 25) are an EEH assumption. HDI gives handle times and monthly examples as context, it does not state this range. https://www.thinkhdi.com/library/supportworld/2019/metric-of-month-ticket-handle-time
- Anthropic, Estimating AI productivity gains, 25 Nov 2025. https://www.anthropic.com/research/estimating-productivity-gains
- Noy and Zhang, Science 2023, writing RCT. https://economics.mit.edu/sites/default/files/inline-files/Noy_Zhang_1_0.pdf
- Peng et al. 2023, Copilot RCT. https://arxiv.org/abs/2302.06590

`docs/SENSITIVITY.md` varies selected constants by 50 percent each way on the bundled example profiles. It covers the hours year, speedup, survival, the disagreement ratio, the programmatic page rules and the hours of the artifact types those profiles contain. Productive share has its own table. With method 1.2.0 none of them moves any headline by more than 2x. FTE hours, speedup and survival move it the most.

## Assumptions

Values tagged `eeh.assumption` in the register have no public benchmark we could find. They are stated openly so anyone can change them in `core/params.json` and rerun.

- speedup low and high bounds (mid comes from Anthropic's 80 percent estimate)
- survival share 0.5, 0.7, 0.9
- hours per unit for tests, bugs, data queries, social posts, newsletters, designs, videos, CRM writes, proposals, decks, dashboards, automations, invoices, research briefs, documents, job descriptions, candidate screens and onboarding docs
- the programmatic page decay (10 full pages, then 5 percent, cap 60 page equivalents per template)
- the 5 minute activity gap and the 30 day minimum window
- the blend threshold of 5x and the confidence cut points

## Three hard questions

**Does an EEH of 16 mean AI replaced 15 jobs?**
EEH estimates capacity. The output would have taken about 16 people working full time. Most solo builders would have shipped less instead of growing the team by 15. Read it as "what this team can now take on".

**Does counting lines and pages reward slop?**
Three guards limit volume inflation. Code counts only lines still alive at HEAD, with generated files and lockfiles removed. Programmatic pages decay hard and cap per template. The output estimate is checked against agent time. When the two disagree by more than 5x the result stays within 2.24x of the lower one and is labelled low confidence.

These guards limit how much raw volume can count. Correctness, usefulness and business value sit outside what they measure. The AI part of EEH estimates the human time tied to surviving output at the stated baselines, so treat it as a quantity-based capacity estimate and inspect the work before you draw a conclusion about quality.

The solo builder case is the hardest. Nobody else reviews the lines, so "still alive at HEAD" only means the builder kept them. Two things limit the damage. Unreviewed volume shows up as a large gap between output and time. The capped blend then holds EEH within 2.24x of the time estimate. Confidence stays at medium or below in version 1 whatever the inputs.

**Why two estimators that often disagree?**
Each one fails in a known way. Output counts break on bulk generation. Time counts miss how much faster an agent is than a person on some tasks. Showing both, blending them by a fixed rule and printing the gap is more honest than picking the one that gives a nicer number. A large gap often comes from attribution. The Marketing gap in the founder example (about 49x) is one. Pages built in agent sessions count as Marketing output while the hours that built them sit under Product and Engineering. Marketing then shows plenty of output with almost no agent time.

## Benchmarks use other methods

Company and country figures in the app are outside-in estimates. They sit on their own charts, apart from any scan.

- Agent-based company figures (the primary company chart). Each row converts public statements about one agent program or one function into agent FTE. EEH = humans + agent FTE. The pre-registered blend rule is for scans only. Ranked rows follow one rule per type of statement. Unranked code share rows carry an assumed engineering share per company, which is why they have no rank. They are listed in [METHOD-companies.md](METHOD-companies.md#well-known-companies). Statements, dates and sources sit in `companies/data/statements.json`. `scripts/build-agents.mjs` turns them into `web/data/agents.json`. Research notes sit in `docs/research/agents-famous.md`.
- Method C, companies, secondary chart. Revenue efficiency multiple = company revenue per employee / the private B2B SaaS median revenue per employee (141,125 USD). It is a revenue ratio and says nothing direct about agents. Companies outside B2B SaaS carry a sector caveat on their card.
- Method D, countries. Employed people x share using AI at work x share of hours saved, plus agent work converted from spend. See [METHOD-countries.md](METHOD-countries.md).

## Changelog

- Company figures 1.3.0 (31 Dec 2026, scans stay on 1.2.0 and do not change). Merged agent pull requests use 4.163, 6.85 and 20.865 hours in the company figures only. Six companies added, five of them with a rank. IBM loses its rank. Tickets per agent per day are now labelled as an assumption, the values are the same. Every change is in [METHOD-companies.md](METHOD-companies.md#changelog-of-the-company-figures).

- Company benchmark rules (31 Dec 2026, method stays 1.2.0, scans do not change). The company figures now come from a script with one rule per type of statement. The full list of moved figures is in [METHOD-companies.md](METHOD-companies.md#changelog-of-the-company-figures). Stated hours divide by 1,736, they used to divide by 1,389.

- 1.2.0 (20 Dec 2026). Output enters EEH only in a department with scanned agent time. A department with output and no agent time used to run on the output estimate alone, uncapped and at medium confidence. A department with one logged minute was capped at 2.24 x the time estimate. Hiding logs therefore raised the number. Such a department now adds 0 to EEH at low confidence. Its output estimate is reported as an output-only reading, unchecked, outside the headline and the rankings (`blend.on_missing_time` = `output_reported_unchecked`). No other constant changed. Version 1.2.0 was set after the author saw his own EEH of 16 and a 190 from a scan of public repos with no agent logs. His number did not move. It still reads EEH 16, range 3.2 to 45, with time only 8.7 and ceiling 69. `eeh merge` added to combine scans from several machines.

- 1.1.0 (20 Dec 2026). Productive share p = 0.80 added. Units carry a basis tag. Task units (estimator B and every output unit stated as hours on the task) divide by 1,389 focused hours a year, gross units stay on 1,736. Research counts once per research subagent run, files written inside the run add 0. The agent-based company chart becomes the primary company chart, the revenue efficiency multiple moves to second place. The founder example reads EEH 16, range 3.2 to 45 (1.0.0 read EEH 13, range 2.8 to 36). Version 1.1.0 was set after the author saw his 1.0.0 result. Both numbers stay on the page.

- 1.0.0 (19 Dec 2026, review round). Confidence capped at medium and estimator agreement reported separately. `time_only` added next to `ceiling`. Method C renamed revenue efficiency multiple. EEH and its band are unchanged.
- 1.0.0 (19 Dec 2026). First release. Disagreement rule set to the capped geometric mean after the first sensitivity run showed that "take the lower one" made EEH fall when output rose.
