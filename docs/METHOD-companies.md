# How many people do your agents add up to? Method 1.2.0 for teams, 1.3.0 for well-known companies

This is the short version. The full pre-registered method, with every rule, constant and changelog entry, is [METHOD.md](METHOD.md). The calculator page in [web/](../web/) links to that file, so it keeps its name.

## What EEH counts

EEH answers one question. How many full time equivalents would it take to produce what this team and its agents produced in the window?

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
- The sensitivity run in [SENSITIVITY.md](SENSITIVITY.md) moves selected constants by 50% each way on the bundled example profiles and flags any that moves a headline by more than 2x. Productive share has its own table (1.00, 0.80 and 0.55). The run leaves out the hours of artifact types that no example profile contains, the confidence thresholds, the blend settings other than the disagreement ratio, the 5 minute activity gap, the minimum window and the country hours.
- One AI employee is 1,736 hours of accepted work a year, the average hours a worker puts in (OECD 2025). EEH is people plus AI employees. The OECD figure is hours actually worked per worker, part time workers included. The country model uses the same unit.

## What it does not measure

EEH is people plus AI employees. The AI part is a quantity based capacity estimate of what the surviving agent output would have taken in full time equivalents. Quality needs a look at the work itself. Replaced jobs are outside what it measures.

## Well-known companies

The company figures (Klarna, Stripe, Spotify and others) are outside-in. Nobody scanned these companies. Each figure turns public statements about one agent program or one function into AI employees. A program counts when it ran on a large language model at the date of the statement. The sources we opened for Block, Shopify and Fin do not say this in so many words. At MVB Bank it holds for 30 of the 37 digital workers. They never share an axis with a scan result. AI employees and agent FTE mean the same thing.

Ranked rows follow one rule per type of statement. Unranked code share rows carry an assumed engineering share per company, which is why they have no rank.

| Statement | Mid | High | Low |
|---|---|---|---|
| Stated FTE | the stated figure | the stated figure | half of it, an assumption |
| Stated hours | hours / 1,736 | hours / 1,736 | half of it, an assumption |
| Merged agent pull requests | count x 6.85 h / 1,736 | count x 20.865 h / 1,736 | count x 4.163 h / 1,736 |
| Resolved tickets | count x 0.405 h / 1,736 | count x 0.623 h / 1,736 | count x 0.324 h / 1,736 |
| Share of code | middle share x middle engineer count | top of both ranges | bottom of both ranges |

- The hours per merged agent pull request are assumptions. The low is the hours of a commit (4.163). The mid (6.85) is our division of an estimate by one company, Delivery Hero, 250,000 hours over 100 merges a day x 365. The high (20.865) is a human rate derived from LinearB data.
- The 6.85 hours apply to the company figures only. Scans keep the registered values in `core/params.json`. One company's estimate sets the mid of Block, Stripe, Shopify and Spotify, so treat those four as scenarios.
- The hours per ticket come from 25, 20 and 13 tickets per agent per day, which is our assumption. HDI publishes [handle times and monthly examples](https://www.thinkhdi.com/library/supportworld/2019/metric-of-month-ticket-handle-time). It does not state this range.
- 1,736 hours is our convention. A full time figure given by a company is taken as stated, its own working year can differ. Delivery Hero's 250,000 hours and 130 engineers work out at 1,923 hours each.
- A resolved share has to cover the whole count. IBM's 94 percent covers common questions only, so IBM has no rank.
- Two stated figures are staffing figures. Fin's 100 is headcount it says it avoided adding. The 4,000 at the top of the Salesforce range is the cut in its support staff.
- Where a company has two or more readings, the mid is the lowest reading. The highest reading sets the top of the range. Statements at different dates count as separate readings and each code share uses the staff of its own date.
- The per 100 figure and both ends of its range use one staff count, that of the statement that sets the mid. For Coinbase that is 4,795 at 30 Sep 2025.
- A stated output uplift (OpenAI, Anthropic) is treated like a share of code.
- Where no engineer count is published, the engineering share is a registered range (for example 40 to 60 percent of staff).
- The chart comes in two orders, AI employees in total and AI employees per 100 staff. All companies sit in one list, largest first. Rows without a rank are hatched and carry an asterisk. The rank numbers count only the other rows.

### Dates and scope of single statements

- Fin and Lightspeed. Their case pages carry no date. Fin's community posts that link them do, [15 Oct 2026](https://community.intercom.com/customer-success-stories-104/how-fin-reached-83-automation-rate-15730) for Fin and [23 Dec 2026](https://community.intercom.com/customer-success-stories-104/how-lightspeed-took-fin-from-chat-to-phone-support-16196) for Lightspeed. We use those dates. The Fin post repeats the 70,000 questions and the 83 percent. The avoided headcount is only on the page it links. Lightspeed still has no rank, because its supplier Fin publishes the figure. Fin speaks about its own team.
- Block. Staff is 10,205 at 31 Dec 2025, the last count before the statement. Block announced a cut to just under 6,000 in Feb 2026. On 6,000 people the figure would be 5.1 per 100 staff.
- Shopify. A person and the agent write these pull requests together. The figure gives the agent full credit.
- MVB Bank. The 87,000 hours cover 37 digital workers, 30 of them built on Claude. Older automation (RPA) does the routine steps.
- KBC. Two statements, 356 in Nov 2025 and 400 in Aug 2026. The lower one sets the mid. Kate has run on a large language model since Oct 2025. In its [release of 24 Nov 2025](https://www.kbc.com/content/dam/kbccom/doc/newsroom/pressreleases/2025/20251124_Vijf%20jaar%20Kate_FR.pdf) KBC calls the 356 theoretical work and says agentic features are still under study.
- Coinbase. It says its agents do the work of about 1,200 employees. The two readings by share of code need an assumed engineering share, so the row has no rank.
- Delivery Hero. The three readings come from one company estimate. Its pull request reading matches its hours reading because the 6.85 hours come from those same numbers.

### Left out

| Company | Why |
|---|---|
| Wayfair | 40,000 merged pull requests, figure published by its supplier, start date not given |
| Westpac | 150,000 hours, a second reader could not confirm that this is per year |
| Mercado Libre | Small in-app actions are counted together with support questions |
| Airtable | Work of about 95 agents, figure published by its supplier. It would have no rank |
| ClickUp | Agent count only |
| JPMorgan Chase | Hours staff think they save with an assistant |
| Bank of America | Erica, the work of 11,000 people a day, [said in Nov 2025](https://finance.yahoo.com/news/revenue-opportunities-everywhere-bofas-tech-185046441.html). The bank [says](https://promotions.bankofamerica.com/digitalbanking/mobilebanking/erica) Erica runs on machine learning, uses no large language model and picks its answers from a pre-defined set. That page has no date, we read it on 31 Dec 2026 |
| Amazon | One-off migration, 2024 |
| Goldman Sachs | A plan only |

### Source rules, 31 Dec 2026

These four rules were set on 31 Dec 2026, after the first version of the company figures was public. Version 1.3.0 made R2 and R3 stricter the same day. They apply to every company.

- R1. A cumulative count is annualised over its own window (count x 365 / days).
- R2. Staff is the count closest to the date of the statement, from the cited source. A target is no count. A statement with no date gets no rank. An undated page takes the date of the company's own dated post that links it.
- R3. A ranked row needs a statement by the company, or a readable direct report of it, that credits agents. A figure published only by a supplier does not qualify. Without such a statement the row has no rank and the reason is printed.
- R4. Code share rows use the registered engineering range only. No hidden factors.

The Salesforce window starts on 11 Oct 2024. The company's head of digital customer success gave that day as the [go live date](https://www.salesforce.com/news/stories/agentforce-customer-support-lessons-learned/) of the agent on the help site.

Each figure covers one agent program or one function. Other AI work at the company is left out. The range comes from our assumptions.

The input is [companies/data/statements.json](../companies/data/statements.json). `npm run build:companies` rebuilds the data, the README tables and both chart images. The images show every company with a rank and the largest ones without. The page and the README show all of them. The revenue chart (method C) is a separate view, see [BENCHMARKS.md](BENCHMARKS.md).

## Changelog of the company figures

**1.3.0, 31 Dec 2026.** The hours per agent pull request changed, R2 and R3 became stricter and six companies came in. The new mid was set after we saw what the old one did to large pull request counts. Rows that are not listed did not move. AI employees read low / mid / high, ranks are by total.

| Company | Before (1.2.0) | After (1.3.0) | Why |
|---|---|---|---|
| Stripe | 162 / 812 / 1,083, rank 2 | 162 / 267 / 812, rank 5 | Hours per agent pull request |
| Spotify | 88 / 439 / 585, rank 4 | 88 / 144 / 439, rank 7 | Hours per agent pull request |
| IBM | 368 / 461 / 708, rank 3 | same, no rank | The 94 percent covers common questions only and the page has no date |
| Salesforce | 330 / 412 / 4,000, rank 5 | same, rank 2 | Other rows moved |
| Fin | 50 / 100 / 250, rank 6 | same, rank 9 | Statement dated 15 Oct 2026. Other rows moved |
| KBC | not listed | 178 / 356 / 400, rank 3 | New |
| Block | not listed | 187 / 308 / 937, rank 4 | New |
| Shopify | not listed | 103 / 170 / 517, rank 6 | New |
| Delivery Hero | not listed | 65 / 130 / 439, rank 8 | New |
| Lightspeed | not listed | 90 / 112 / 172, no rank | New. The figure is published by its supplier |
| MVB Bank | not listed | 25 / 50 / 50, rank 10 | New |

**1.2.0, 31 Dec 2026.** Every statement was checked against its source again. The rules above replace the per card choices made before. AI employees read low / mid / high.

| Company | Before | After | Why |
|---|---|---|---|
| Klarna | 597 / 853 / 853 on 2,907 staff | 427 / 853 / 853 on 2,831 staff | Low is half of a stated figure, it was 70 percent. Staff at 31 Dec 2025 (R2). Confidence high to medium, because Klarna went back to human support staff in May 2025. The 853 was said after that, on 18 Nov 2025. Support agents were [mostly outsourced](https://www.cbsnews.com/news/klarna-ceo-ai-chatbot-replacing-workers-sebastian-siemiatkowski/) and sit outside this count |
| Fin | 100 / 100 / 250 | 50 / 100 / 250 | Low is half of a stated figure. Renamed, part of Salesforce since 10 Sep 2026 |
| Stripe | 162 / 812 / 1,083 on 8,677 staff | same on 10,487 staff | Staff of Q1 2026 (R2), a third party estimate retrieved 31 Dec 2026. The source revises its figures |
| Spotify | 88 / 439 / 585 on 7,287 staff | same on 7,258 staff | Staff at 31 Mar 2026 (R2), it was the 2025 average |
| Salesforce | 392 / 392 / 4,000 | 330 / 412 / 4,000 | New statement of Jun 2026 (4.3 million handled, 70 percent resolved) scaled to one year (R1). Low uses the registered low hours |
| IBM | 368 / 461 / 708 | same | The 94 percent covers common questions, so this is an upper reading. Confidence medium to low |
| McKinsey | 540 / 1,080 / 1,080, ranked | 432 / 864 / 864, unranked | Stated hours divide by 1,736. The report is secondhand and credits AI in general (R3). Confidence high to low |
| OpenAI | 945 / 1,575 / 1,890 | 1,260 / 1,575 / 1,890 | A survival factor of 0.75 on the low end was removed (R4). No staff count near the statement date was found |
| Google | 38,392 / 49,910 / 61,427 on 204,757 staff | 36,500 / 47,450 / 58,400 on 194,668 staff | Staff at 31 Mar 2026 (R2). The revenue chart keeps its own later figure |
| Microsoft | 7,700 / 19,250 / 23,100 on 223,000 staff | 16,000 / 20,000 / 24,000 on 228,000 staff | An extra halving on the low end was removed (R4). Staff and product R&D count at 30 Jun 2025 (R2) |
| Coinbase | 588 / 1,205 / 1,995 on 4,200 staff | 671 / 815 / 2,052 on 4,795 staff | Three readings, the code shares of Sep 2025 and Jul 2026 and a stated 1,200 employees of coding work (Jul 2026). The mid is the lowest. Staff is 4,795 at 30 Sep 2025 for the first and 4,321 at 30 Jun 2026 for the second (R2) |
| Ramp | 266 / 333 / 400 on 1,200 staff | 422 / 527 / 633 on 1,900 staff | Staff of Oct 2026, the month of the statement (R2) |

Anthropic did not move.
