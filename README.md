# Employee Equivalent Headcount (EEH)

EEH counts your people plus the work your AI does, in full time people. For a company or for a country.

<table>
<tr>
<td width="50%"><a href="companies/png/ranking-2400x3000.png"><img src="companies/png/ranking-1200x1500.png" alt="Companies ranked by AI employees per 100 staff, six ranked and seven unranked"></a></td>
<td width="50%"><a href="countries/png/winner/ranking-total-1200x1500.png"><img src="countries/png/winner/ranking-total-1200x1500.png" alt="Countries ranked by AI employees, 24 estimates and 12 ranges"></a></td>
</tr>
<tr>
<td><b>Companies.</b> From public statements about their agent programs, 2025 and 2026.</td>
<td><b>Countries.</b> The AI employees of a whole economy, modelled from surveys and agent spend.</td>
</tr>
</table>

Both charts use the same unit. They measure different things, so please do not compare a company with a country.

Measure your own team. Node 18 or newer, no dependencies.

```sh
npx github:darnoux/employee-equivalent-headcount
```

**One AI employee is the accepted work one full time person does in a year (1,736 paid hours, OECD 2025). EEH is people plus AI employees.** For example, 5 people whose agents do the work of 3 more have an EEH of 8.

Live version: [docs.heyarnoux.com/eeh/](https://docs.heyarnoux.com/eeh/). To run the page from this repo, serve the folder over http and open `web/`.

## Companies

### Your own team

The scanner reads your Claude Code, Codex and git history. It counts what your agents shipped across product, marketing, sales, ops and people. Then it turns that into a headcount with a range, for example "EEH 16, range 3.2 to 45".

Everything runs on your machine. Nothing leaves it unless you press Submit. You see the exact payload first. See [docs/PRIVACY.md](docs/PRIVACY.md).

### Several machines

Agents often run on more than one machine. Scan each one with `--ledger`, copy every profile with the `.ledger.json` file next to it to one machine, then merge them.

```sh
npx github:darnoux/employee-equivalent-headcount --ledger --out laptop.json
npx github:darnoux/employee-equivalent-headcount --ledger --out desktop.json
npx github:darnoux/employee-equivalent-headcount merge laptop.json desktop.json --out team.json
```

`eeh merge` counts every item once (sessions, subagent runs, tool calls, commits, pull requests and pages). Every profile must cover the same window. The ledger stores counts and identifier hashes only. It stays on your machines and never goes into a profile, a share link or a leaderboard entry.

### Well-known companies

These figures come from public statements. Nobody scanned these companies. Most figures cover one agent program, so they are floors. The table gives AI employees only, add the staff to get the EEH.

<!-- companies ranked start, written by npm run build:companies -->

| Rank | Company | Agent program | AI employees | Range | Staff | Per 100 staff |
|---|---|---|---|---|---|---|
| 1 | Klarna | Support assistant. Partly walked back in 2025 | 853 | 427 to 853 | 2,831 | 30 |
| 2 | Stripe | Minions coding agents | 812 | 162 to 1,083 | 10,487 | 7.7 |
| 3 | Fin (formerly Intercom) | Its own support team. Part of Salesforce since Sep 2026 | 100 | 50 to 250 | 1,400 | 7.1 |
| 4 | Spotify | Honk coding agent | 439 | 88 to 585 | 7,258 | 6.0 |
| 5 | Salesforce | Agentforce support | 412 | 330 to 4,000 | 83,334 | 0.49 |
| 6 | IBM | AskHR assistant. Upper reading | 461 | 368 to 708 | 264,300 | 0.17 |

<!-- companies ranked end -->

IBM is the exception to the floor. Its figure applies a rate for common questions to every conversation, so it is an upper reading.

Seven more companies have no rank, because the public statement needs an assumption.

<!-- companies unranked start, written by npm run build:companies -->

| Company | Why it has no rank | AI employees | Range | Staff | Per 100 staff |
|---|---|---|---|---|---|
| Anthropic | Assumed engineering share | 2,385 | 1,908 to 22,260 | 5,300 | 45 |
| Coinbase | Assumed engineering share | 815 | 671 to 1,995 | 4,795 | 17 |
| Google | Assumed engineering share | 47,450 | 36,500 to 58,400 | 194,668 | 24 |
| McKinsey | Secondhand report, credits AI in general | 864 | 432 to 864 | 40,000 | 2.2 |
| Microsoft | Counts all product R&D staff as engineers | 20,000 | 16,000 to 24,000 | 228,000 | 8.8 |
| OpenAI | Assumed engineering share | 1,575 | 1,260 to 1,890 | 4,500 | 35 |
| Ramp | Assumed engineering share | 527 | 422 to 633 | 1,900 | 28 |

<!-- companies unranked end -->

Every statement, date and source sits in one file, [companies/data/statements.json](companies/data/statements.json). The rules apply by type of statement. No company has its own factor. To change a figure, edit that file and rebuild the data, both tables and the chart. The chart step needs Python with Playwright and Chrome.

```sh
npm run build:companies
```

## Countries

A model for 36 economies, 24 estimates and 12 ranges, built from public surveys, labour statistics and agent spend.

The 24 estimated economies add up to about **11.1 million AI employees** (low 6.2M, high 19.4M). The US is first of the 24 in every one of the 34 scenarios.

This uses the survey rates of Q2 2026. On the newer Q4 rates the 24 add up to 8.9M and the US has 3.1M.

| Rank | Economy | AI employees | Range | Per 100 full time workers |
|---|---|---|---|---|
| 1 | United States | 4.2M | 2.7M to 5.1M | 2.4 |
| 2 | South Korea | 1.0M | 490k to 2.0M | 3.3 |
| 3 | Japan | 750k | 370k to 1.5M | 1.2 |
| 4 | United Kingdom | 630k | 310k to 1.3M | 2.1 |
| 5 | France | 530k | 260k to 1.1M | 2.1 |
| 6 | Germany | 480k | 230k to 1.0M | 1.5 |
| 7 | Turkey | 430k | 220k to 880k | 1.1 |
| 8 | Spain | 400k | 200k to 820k | 1.9 |
| 9 | Canada | 370k | 180k to 770k | 1.8 |
| 10 | United Arab Emirates | 350k | 170k to 710k | 3.5 |

A full time worker here is a full time equivalent, 1,736 paid hours a year. Ranges are the low and high ends of the base calculation. A named scenario can land outside them.

China (2.2M to 16M) and India (0.45M to 8.3M) get ranges and no rank, because the survey transfer cannot be checked there. The figure counts hours of work. It says nothing about jobs lost.

Rebuild everything from the inputs.

```sh
cd countries
node compute.mjs          # the model, writes data/
node build-countries.mjs  # one card per economy
node build-method.mjs     # the method page
```

## Method

- Companies and teams, short version [docs/METHOD-companies.md](docs/METHOD-companies.md). Full pre-registered method [docs/METHOD.md](docs/METHOD.md). Sensitivity run [docs/SENSITIVITY.md](docs/SENSITIVITY.md).
- Countries [docs/METHOD-countries.md](docs/METHOD-countries.md). Full page with every input and source [countries/method.html](countries/method.html).

Every constant is registered with a date and a source. Public evidence is linked where it exists. The rest are labelled as assumptions. If you disagree with one, open an issue or a pull request with a better source.

## Repo layout

```
cli/        local scanner (eeh)
core/       company compute (ee.js), constants (params.json), claim register (baselines.json), validator, checksum
schema/     eeh.profile/1 and example profiles
web/        the calculator page, org chart, benchmarks, map, empty desks, leaderboard
companies/  company statements, chart and its data
countries/  country model (compute.mjs), data, tests, method page, cards and charts
docs/       method, privacy, sensitivity, interfaces
test/       company tests
```

## Test

```sh
npm test
```

This runs the company tests and the country tests. Some company tests need the maintainer's own scan, which powers the live demo and is not published here. They skip without it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). New data needs a primary source. Nobody's number gets hand tuned.

## Cite as

darnoux (2026). Employee Equivalent Headcount (EEH), company method 1.2.0 and country method O-1.2.0. https://github.com/darnoux/employee-equivalent-headcount

## License

MIT. See [LICENSE](LICENSE).
