# Employee Equivalent Headcount (EEH)

Employee Equivalent Headcount (EEH) is your people plus the work your AI agents do, counted in full time people. 5 people whose agents do the work of 3 more have an EEH of 8.

It works for a company and for a country.

<table>
<tr>
<td width="50%"><a href="companies/png/ranking-total-2400x3000.png"><img src="companies/png/ranking-total-1200x1500.png" alt="Companies by number of AI employees. Ten with a rank and the four largest of the nine without one"></a></td>
<td width="50%"><a href="countries/png/winner/ranking-total-1200x1500.png"><img src="countries/png/winner/ranking-total-1200x1500.png" alt="Countries ranked by AI employees, 24 estimates and 12 ranges"></a></td>
</tr>
<tr>
<td><b>Companies.</b> Nineteen companies with a public statement about an agent program, 2025 and 2026. The same chart <a href="companies/png/ranking-per-100-2400x3000.png">per 100 staff</a>.</td>
<td><b>Countries.</b> The AI employees of a whole economy, modelled from surveys and agent spend.</td>
</tr>
</table>

In the company chart, the 6.85 hours per agent pull request is our assumption. It is the same for every pull request row and it sets the middle figure for Block, Stripe, Shopify and Spotify.

Both charts use the same unit. They measure different things, so please do not compare a company with a country.

Measure your own team. Node 18 or newer, no dependencies.

```sh
npx github:darnoux/employee-equivalent-headcount --humans 5
```

Replace 5 with the number of people on your team.

**One AI employee is 1,736 hours of accepted work a year, the average hours a worker puts in (OECD 2025). EEH is people plus AI employees.**

Live version: [docs.heyarnoux.com/eeh/](https://docs.heyarnoux.com/eeh/). To run the page from this repo, serve the folder over http and open `web/`.

## Companies

### Your own team

The scanner reads your Claude Code, Codex and git history. It counts what your agents shipped across product, marketing, sales, ops and people. Then it turns that into a headcount with a range, for example "EEH 16, range 3.2 to 45".

Everything runs on your machine. Nothing leaves it unless you press Submit. You see the exact payload first. See [docs/PRIVACY.md](docs/PRIVACY.md).

### Several machines

Agents often run on more than one machine. Scan each one with `--ledger`, copy every profile with the `.ledger.json` file next to it to one machine, then merge them.

```sh
npx github:darnoux/employee-equivalent-headcount --humans 5 --now 2026-12-30 --days 90 --ledger --out laptop.json
npx github:darnoux/employee-equivalent-headcount --humans 5 --now 2026-12-30 --days 90 --ledger --out desktop.json
npx github:darnoux/employee-equivalent-headcount merge laptop.json desktop.json --humans 5 --out team.json
```

`--now` is the last day of the window and `--days` its length. Use the same two values on every machine. Without `--now` each scan starts at its own first log. The merge refuses profiles with different windows. `--humans` is the size of the whole team.

`eeh merge` counts sessions, subagent runs, tool calls, commits and pull requests once, by their id. Pages match on the recorded path, so the same page under two different folder paths counts twice. The ledger stores counts and identifier hashes only. It stays on your machines and never goes into a profile, a share link or a leaderboard entry.

### Well-known companies

These figures come from public statements. Nobody scanned these companies. Each figure covers one agent program or one function. Other AI work at the company is left out. The range comes from our assumptions. The table gives AI employees only, add the staff to get the EEH.

<!-- companies ranked start, written by npm run build:companies -->

| Rank | Company | Agent program | AI employees | Range | Staff | Per 100 staff |
|---|---|---|---|---|---|---|
| 1 | Klarna | Support assistant. Said after Klarna rehired some human support | 853 | 427 to 853 | 2,831 | 30 |
| 2 | Salesforce | Agentforce support. The high end is a cut in support staff | 412 | 330 to 4,000 | 83,334 | 0.49 |
| 3 | KBC | Kate, customer assistant. KBC calls this theoretical work | 356 | 178 to 400 | 39,803 | 0.89 |
| 4 | Block | Builderbot coding agent. Staff counted before the 2026 job cuts | 308 | 187 to 937 | 10,205 | 3.0 |
| 5 | Stripe | Minions coding agents | 267 | 162 to 812 | 10,487 | 2.5 |
| 6 | Shopify | River coding agent. Coauthored by a person and the agent | 170 | 103 to 517 | 7,600 | 2.2 |
| 7 | Spotify | Honk coding agent | 144 | 88 to 439 | 7,258 | 2.0 |
| 8 | Delivery Hero | Herogen coding agent | 130 | 65 to 439 | 54,000 | 0.24 |
| 9 | Fin (formerly Intercom) | Its own support team. People it says it avoided adding | 100 | 50 to 250 | 1,400 | 7.1 |
| 10 | MVB Bank | 37 digital workers, back office. Includes older automation (RPA) | 50 | 25 to 50 | 403 | 12 |

<!-- companies ranked end -->

Klarna said its figure in November 2025, after it went back to human support staff in May 2025. Support agents were mostly outsourced and sit outside this count.

Nine more companies have no rank. The table gives the reason for each. The charts mark them with an asterisk.

<!-- companies unranked start, written by npm run build:companies -->

| Company | Why it has no rank | AI employees | Range | Staff | Per 100 staff |
|---|---|---|---|---|---|
| Google | Assumed engineering share | 47,450 | 36,500 to 58,400 | 194,668 | 24 |
| Microsoft | Counts all product R&D staff as engineers | 20,000 | 16,000 to 24,000 | 228,000 | 8.8 |
| Anthropic | Assumed engineering share | 2,385 | 1,908 to 22,260 | 5,300 | 45 |
| OpenAI | Assumed engineering share | 1,575 | 1,260 to 1,890 | 4,500 | 35 |
| McKinsey | Secondhand report, credits AI in general | 864 | 432 to 864 | 40,000 | 2.2 |
| Coinbase | Assumed engineering share | 815 | 671 to 2,052 | 4,795 | 17 |
| Ramp | Assumed engineering share | 527 | 422 to 633 | 1,900 | 28 |
| IBM | Rate covers only common questions, no date | 461 | 368 to 708 | 264,300 | 0.17 |
| Lightspeed | Figure published by its supplier | 112 | 90 to 172 | 3,400 | 3.3 |

<!-- companies unranked end -->

Coinbase itself says its agents do the coding work of about 1,200 employees. Its mid is lower because its older share of code counts too. That one needs an assumed engineering share. The IBM figure applies a rate for common questions to every conversation, so it is an upper reading.

The weakest input is the time per merged pull request. The mid of 6.85 hours is our division of an estimate by one company, Delivery Hero. The range runs from 4.163 to 20.865 hours.

Every statement, date and source sits in one file, [companies/data/statements.json](companies/data/statements.json). Ranked rows follow one rule per type of statement. Unranked code share rows carry an assumed engineering share per company, which is why they have no rank. To change a figure, edit that file and rebuild the data, both tables and both charts. The chart step needs Python with Playwright and Chrome.

```sh
npm run build:companies
```

## Countries

A model for 36 economies, 24 estimates and 12 ranges, built from public surveys, labour statistics and agent spend.

The 24 estimated economies add up to about **11.1 million AI employees** (low 6.2M, high 19.4M). The US is first of the 24 in every one of the 34 scenarios.

This uses the US survey rates of Q2 2026. On the newer Q4 rates the 24 add up to 8.9M and the US has 3.1M.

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

Per 100 full time workers means per 100 full time equivalents of 1,736 hours. Ranges are the low and high ends of the base calculation. A named scenario can land outside them.

China (2.2M to 16M) and India (0.45M to 8.3M) get ranges and no rank, because the survey transfer cannot be checked there. The figure counts hours of work. It says nothing about jobs lost.

Rebuild the data and the pages from the inputs.

```sh
cd countries
node compute.mjs          # the model, writes data/
node build-countries.mjs  # one card per economy
node build-method.mjs     # the method page
```

These commands leave the charts in `countries/png/` as they are. Render the ranking at the top of this page from the same folder. It needs Python with Playwright and Chrome.

```sh
python3 winner/shoot.py . --plain --outdir png/winner winner/ranking-total.html:ranking-total:1500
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
web/        the calculator page, org chart, benchmarks, empty desks, leaderboard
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

darnoux (2026). Employee Equivalent Headcount (EEH), team method 1.2.0, company figures 1.3.0 and country method O-1.2.0. https://github.com/darnoux/employee-equivalent-headcount

## License

MIT. See [LICENSE](LICENSE).
