# Employee Equivalent Headcount (EEH), by David Arnoux · heyarnoux.com

How many people do your agents add up to? And how many AI employees does your country have?

EEH counts AI work in full time people. One AI employee is 1,736 hours of accepted work a year, the OECD average for a worker in 2025. This repo holds both models, their data, their tests and their method docs. It is open source under MIT. Pull requests are welcome.

- **Companies and teams.** A local scanner reads your Claude Code, Codex and git history. It counts what your agents shipped across product, marketing, sales, ops and people. Then it turns that into a headcount with a range, for example "EEH 16, range 3.2 to 45". Try it live at [docs.heyarnoux.com/eeh/](https://docs.heyarnoux.com/eeh/).
- **Countries.** A model for 36 economies, 24 estimates and 12 ranges, built from public surveys, labour statistics and agent spend.

## Run it on your own work

Node 18 or newer. No dependencies.

```sh
npx github:darnoux/employee-equivalent-headcount
```

Everything runs on your machine. Nothing leaves it unless you press Submit. You see the exact payload first. See [docs/PRIVACY.md](docs/PRIVACY.md).

### Several machines

Agents often run on more than one machine. Scan each one with `--ledger`, copy every profile with the `.ledger.json` file next to it to one machine, then merge them.

```sh
npx github:darnoux/employee-equivalent-headcount --ledger --out laptop.json
npx github:darnoux/employee-equivalent-headcount --ledger --out desktop.json
npx github:darnoux/employee-equivalent-headcount merge laptop.json desktop.json --out team.json
```

`eeh merge` counts every item once (sessions, subagent runs, tool calls, commits, pull requests and pages). Every profile must cover the same window. The ledger stores counts and identifier hashes only. It stays on your machines and never goes into a profile, a share link or a leaderboard entry.

## Countries, the results

![AI employees by country, 24 estimated economies](countries/png/winner/ranking-total-1200x1500.png)

The 24 estimated economies add up to about **11.1 million AI employees** (low 6.2M, high 19.4M). The US is first of the 24 in every one of the 34 scenarios.

| Rank | Economy | AI employees | Range | Per 100 workers |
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

Ranges are the low and high ends of the base calculation. A named scenario can land outside them.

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
- Countries [docs/METHOD-countries.md](docs/METHOD-countries.md). Full page with every input and source `countries/method.html`.

Every constant is registered with a date and a source. Public evidence is linked where it exists. The rest are labelled as assumptions. If you disagree with one, open an issue or a pull request with a better source.

## Repo layout

```
cli/        local scanner (eeh)
core/       company compute (ee.js), constants (params.json), claim register (baselines.json), validator, checksum
schema/     eeh.profile/1 and example profiles
web/        the calculator page, org chart, benchmarks, map, empty desks, leaderboard
countries/  country model (compute.mjs), data, tests, method page, cards and charts
docs/       method, privacy, sensitivity, interfaces
test/       company tests
```

## Test

```sh
npm test
```

This runs the company tests and the country tests. Some company tests need David's own scan, which powers the live demo and is not published here. They skip without it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). New data needs a primary source. Nobody's number gets hand tuned.

## Cite as

Arnoux, David (2026). Employee Equivalent Headcount (EEH), company method 1.2.0 and country method O-1.2.0. heyarnoux.com. https://github.com/darnoux/employee-equivalent-headcount

## License

MIT, Copyright (c) 2026 David Arnoux. Made by [David Arnoux](https://heyarnoux.com).
