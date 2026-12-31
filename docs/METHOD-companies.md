# How many people do your agents add up to? Method 1.2.0 for companies and teams

This is the short version. The full pre-registered method, with every rule, constant and changelog entry, is [METHOD.md](METHOD.md). The calculator page in [web/](../web/) links to that file, so it keeps its name.

## What EEH counts

EEH answers one question. How many full time people would it take to produce what this team and its agents produced in the window?

```
EEH = humans + agent EE
agent EE = sum over departments of the blended department estimate
leverage = EEH / humans
```

## How a department is estimated

Each department (product and engineering, marketing, sales, ops and finance, people) gets two estimates.

- **Output (A).** What was shipped times the hours a human needs per unit. Commits, surviving lines, bugs fixed, pages, posts and so on.
- **Time (B).** Agent active hours times a speedup times a survival share.

A fixed rule blends the two into one figure that sits between them. A and B are alternatives and are never summed. When they disagree by more than the registered ratio the band follows the lower one.

Since method 1.2.0 output counts only where agent time was scanned for it. Output with no scanned agent time is shown as an output-only reading, unchecked, outside the headline and the rankings. Removing agent time can only lower an EEH.

## Where the numbers come from

- The scanner in `cli/` reads your local Claude Code, Codex and git history. Nothing leaves your machine unless you press Submit. You see the exact payload first. See [PRIVACY.md](PRIVACY.md).
- Every constant is registered in `core/params.json` and `core/baselines.json` with a date. Public evidence is linked where it exists. The rest are labelled EEH assumptions.
- The sensitivity run in [SENSITIVITY.md](SENSITIVITY.md) moves every constant by 50% each way and flags any that moves a headline by more than 2x.
- One full time person is 1,736 hours a year, the OECD average for 2025. The country model uses the same unit.

## What it does not measure

EEH is people plus AI employees. The AI part is a quantity based capacity estimate of what the surviving agent output would have taken in full time people. Quality needs a look at the work itself. Replaced jobs are outside what it measures.

## Well-known companies

The company figures (Klarna, Stripe, Spotify and others) are outside-in. Nobody scanned these companies. Each figure turns public statements about one agent program into AI employees. They never share an axis with a scan result. AI employees and agent FTE mean the same thing.

The rules apply by type of statement. No company has its own factor.

| Statement | Mid | High | Low |
|---|---|---|---|
| Stated FTE | the stated figure | the stated figure | half of it, an assumption |
| Stated hours | hours / 1,736 | hours / 1,736 | half of it, an assumption |
| Merged pull requests | count x 20.865 h / 1,736 | count x 27.821 h / 1,736 | count x 4.163 h / 1,736, the hours of a commit |
| Resolved tickets | count x 0.405 h / 1,736 | count x 0.623 h / 1,736 | count x 0.324 h / 1,736 |
| Share of code | middle share x middle engineer count | top of both ranges | bottom of both ranges |

- Hours per unit are the registered values in `core/params.json`.
- Where a company has two readings, the mid is the lower reading. The higher reading sets the top of the range. Two statements at two dates count as two readings and each uses the staff of its own date. The per 100 figure uses the staff of the statement that sets the mid.
- Where no engineer count is published, the engineering share is a registered range (for example 40 to 60 percent of staff).
- Ranked rows sort by AI employees per 100 staff. Unranked rows run A to Z.

### Source rules, 31 Dec 2026

These four rules were set on 31 Dec 2026, after the first version of the company figures was public. They apply to every company.

- R1. A cumulative count is annualised over its own window (count x 365 / days).
- R2. Staff is the figure closest to the date of the statement, from the cited source.
- R3. A ranked row needs a statement by the company, or a readable direct report of it, that credits agents. Otherwise it goes in the unranked block with the reason.
- R4. Code share rows use the registered engineering range only. No hidden factors.

Most figures cover one agent program, so they are floors. IBM is an upper reading, because its 94 percent covers common questions and the figure applies it to every conversation.

The input is [companies/data/statements.json](../companies/data/statements.json). `npm run build:companies` rebuilds the data, the README tables and the chart. The revenue chart (method C) is a separate view, see [BENCHMARKS.md](BENCHMARKS.md).

## Changelog of the company figures

**31 Dec 2026.** Every statement was checked against its source again. The rules above replace the per card choices made before. AI employees read low / mid / high.

| Company | Before | After | Why |
|---|---|---|---|
| Klarna | 597 / 853 / 853 on 2,907 staff | 427 / 853 / 853 on 2,831 staff | Low is half of a stated figure, it was 70 percent. Staff at 31 Dec 2025 (R2). Confidence high to medium because of the walk-back |
| Fin | 100 / 100 / 250 | 50 / 100 / 250 | Low is half of a stated figure. Renamed, part of Salesforce since 10 Sep 2026 |
| Stripe | 162 / 812 / 1,083 on 8,677 staff | same on 10,487 staff | Staff of Q1 2026 (R2). The source page no longer shows 8,677 |
| Spotify | 88 / 439 / 585 on 7,287 staff | same on 7,258 staff | Staff at 31 Mar 2026 (R2), it was the 2025 average |
| Salesforce | 392 / 392 / 4,000 | 330 / 412 / 4,000 | New statement of Jun 2026 (4.3 million handled, 70 percent resolved) scaled to one year (R1). Low uses the registered low hours |
| IBM | 368 / 461 / 708 | same | The 94 percent covers common questions, so this is an upper reading. Confidence medium to low |
| McKinsey | 540 / 1,080 / 1,080, ranked | 432 / 864 / 864, unranked | Stated hours divide by 1,736. The report is secondhand and credits AI in general (R3). Confidence high to low |
| OpenAI | 945 / 1,575 / 1,890 | 1,260 / 1,575 / 1,890 | A survival factor of 0.75 on the low end was removed (R4). No staff count near the statement date was found |
| Google | 38,392 / 49,910 / 61,427 on 204,757 staff | 36,500 / 47,450 / 58,400 on 194,668 staff | Staff at 31 Mar 2026 (R2). The revenue chart keeps its own later figure |
| Microsoft | 7,700 / 19,250 / 23,100 on 223,000 staff | 16,000 / 20,000 / 24,000 on 228,000 staff | An extra halving on the low end was removed (R4). Staff and product R&D count at 30 Jun 2025 (R2) |
| Coinbase | 588 / 1,205 / 1,995 on 4,200 staff | 671 / 815 / 1,995 on 4,795 staff | Two statements are two readings, so the mid is the lower one. Staff at 30 Sep 2025 for that one (R2) |
| Ramp | 266 / 333 / 400 on 1,200 staff | 422 / 527 / 633 on 1,900 staff | Staff of Oct 2026, the month of the statement (R2) |

Anthropic did not move.
