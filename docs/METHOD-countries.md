# How many AI employees does your country have? Method O-1.2.0

Employee Equivalent Headcount for economies. A model for 36 economies, 24 estimates and 12 ranges. Data built 30 Dec 2026.

The full page with every table, input and source is `countries/method.html`. Open it in a browser or run `node countries/build-method.mjs` to rebuild it from the data files. This file says the same thing in short form.

## The headline

- The 24 estimated economies add up to about **11.1 million AI employees** (low 6.2M, high 19.4M). Assisted work is 10.5M. Agents working on their own are about 0.64M.
- Over the 34 named scenarios that sum runs from 7.8M to 18M.
- The US is first of the 24 in every scenario, with about 4.2M AI employees, 2.4 for every 100 full time workers.
- Every per 100 figure is per 100 full time workers, which means per 100 full time equivalents of 1,736 hours.
- China gets a range, 2.2M to 16M. So does India, 0.45M to 8.3M. Their order against the US stays open.
- The basis line is Q2 2026 savings rate, 2025 employment and modelled 2026 agent spend.

The figure counts hours of work. It says nothing about jobs lost.

## 1. What is counted

One AI employee is 1,736 hours of accepted work a year, the average hours a worker puts in (OECD 2025). EEH is people plus AI employees. The OECD figure is hours actually worked per worker, part time workers included.

The country figure counts AI employees only.

The target is the human hours a piece of accepted work would have taken, minus the human hours still spent on it, divided by 1,736. Work is counted in the country of the establishment whose work it is.

The total has three parts.

- **Assisted work (P)** is what people save when they use AI in their own job.
- **Autonomous work (A)** is what agents do on their own, net of what the assisted part already counts.
- **Physical work by robots (K)** is part of the definition. It is not sized, so it is never added.

The figure is a scenario on the basis line. It makes no claim about work delivered during a calendar year.

## 2. The formula

```
AI employees    = P + A + K          K, physical, is not sized
P (assisted)    = employed x share using AI at work x tau x m x hours / 1736
tau             = US hours saved / US use rate = 0.0217257 / 0.4519932
A (autonomous)  = world agent pool x the economy's share + lab internal output
world pool      = sqrt(runtime route x cost parity route) / 1736 x (1 - overlap)
```

### Assisted work

The anchor is one US survey, the St. Louis Fed's Real Time Population Survey. Among employed US adults aged 18 to 64, reported AI savings were 2.2% of work hours in Q2 2026. In the same survey 45.2% used generative AI for work. One rate divided by the other gives tau, the hours saved per hour worked by a user.

Each economy then gets its employed people from World Bank and ILO data, its share of workers using AI at work, tau, its annual hours and a transfer factor m.

Work adoption comes from official surveys where they exist (class A). Elsewhere it is modelled from Microsoft's AI diffusion figures, scaled by a calibration factor b = 0.9738302 (classes B, C and D). In a leave one out test over 11 official cells the median factor error of that model is 1.21.

m is the weakest link. It assumes a work user outside the US saves the same share of hours as a US work user. No survey tests that. The band m = 0.5 to 2 sets the low and high ends of every estimate outside the US.

### Autonomous work

A converts what is spent on agents into hours, by two routes.

- The runtime route takes spend, the agentic share, the hours of human work accepted per agent runtime hour and the cost per runtime hour.
- The cost parity route takes spend, the agentic share, the value to cost ratio and the hourly cost of the labour replaced.

The two routes share inputs, so their agreement is internal consistency only. The world pool is their geometric mean less the overlap with assisted work. World pool 253,688 low, 730,599 mid, 2,104,063 high full time equivalents. Every A figure carries the label "Spend conversion scenario. Order of magnitude."

The pool is shared out by spend keys. Outside China the base key is the scaled geometric mean of capped OpenRouter agentic spend and an allocation key from usage and revenue data. China's domestic stack gets its own term from its domestic inference revenue. The AI labs' internal agent output is added where the labs sit.

```
outside China   A_c  = world pool x (1 - s_CNw) x key_c + lab_c
China           A_CN = world pool x ((D x cal / rho) / S + s_CNw) + lab_CN
base key_c      = sqrt(or_capped_c x s_rec_c), scaled so the 35 keys add up to 0.904
```

The 35 economies outside China hold 0.904 of the pool that is shared by key. The other 0.096 is the rest of the world. It stays unallocated and enters no country figure.

### The 12 range economies

For classes C and D the survey transfer cannot be checked. Each of these economies gets a range and no rank. Three readings build it.

```
P1_c     = Hfte_c x a_c x tau, with m = 1                 the people reading
O_c      = sqrt(O_sci_c x O_code_c)                        the output reading (China uses O_sci alone)
S_c      = N_US x s_rec_c x 0.791 / 0.485                  the index reading, outside China
S_CN     = N_US x ( (D / rho) / (190 x 0.485) + s_rec_CN x 0.791 / 0.485 )   the index reading for China
factor_c = clip( sqrt(O_c / P1_c), 0.5, 2 )
Pmid_c   = P1_c x factor_c                                 scenario cd_geo
Plow_c   = min(S_c, O_c, Pmid_c)
Phigh_c  = max(P at the high adoption value with m = 1, Pmid_c)
```

O_sci is the economy's share of AI science papers and O_code its share of developer activity, both scaled to the assisted total of the 24. China's code reading is left out because GitHub misses Gitee. China's index reading adds a domestic term. D is its domestic inference revenue in billion USD, rho its price level against the West and 190 the Western spend in billion USD. Nigeria and Ethiopia have no national adoption data, so their cards print no figure.

## 3. Scenarios

Each of the 34 named scenarios changes one assumption or one linked pair. Then everything is recomputed from the inputs. Rank spans and every "in every scenario" claim use those 34 rows. A test in `countries/test/compute.test.mjs` enforces each such claim.

The sum of all 36 economies is a conditional scenario only. It is 27.2M under the cd_geo reading, 35.2M under the people reading and 22.2M under the output reading. The 12 range economies supply about 16M of it, so it never prints as a headline.

## 4. What was tested

- **Holdout for the range economies.** The gates were written down before the test ran. The output reading failed to transfer cleanly to poorer economies, which is why those 12 get ranges.
- **Checks on the spend key.** Science and code output give the US about a fifth of the 35. The spend key gives it about half. The scenario alloc_output_key uses the output keys.
- **Korea**, the one outside check on savings. If regular use sits inside previous week use, observed over predicted savings lies between 0.88 and 1.91. Denmark gives 0.52 for 11 exposed occupations.

## 5. Objections taken seriously

- **Self reported savings overstate.** If true savings are half of what workers report, the 24 total falls to about 5.9M.
- **Danish administrative data show no earnings or hours effect.** Task savings can coexist with stable paid hours. The model leaves their conversion into extra output open.
- **Spend is an input.** A is a conversion of spend into hours and is labelled as an order of magnitude.
- **One US survey rate is carried to 35 other economies.** That is the weakest assumption. The m band prints on every estimate outside the US.
- **An hour is an hour across occupations and wages.** No wage weighted results yet.
- **Q2 versus Q4.** The base uses the Q2 2026 US savings rate and the Q2 2026 Microsoft diffusion rates, next to official adoption surveys from other periods (2025 for Switzerland, March 2026 for Canada, August to September 2026 for Korea). Each input keeps its own date. On the Q4 US rates the 24 add up to 8.9M and the US has 3.1M.

## 6. What stays open

- Savings per user outside the rich economies. One national survey of hours saved in China or India would turn a range into an estimate.
- Korea's previous week use rate, from the Bank of Korea's primary report.
- The level of A. It needs a matched sample of accepted agent work with human baselines.
- China's cost per accepted hour relative to the West.
- Annual hours for Singapore, Taiwan, Saudi Arabia and Qatar (1,736 is assumed for now).
- Primary sources for the secondary figures (lab revenue, robot stock relays, agent volumes).

Pull requests that close any of these are welcome. See `CONTRIBUTING.md`.

## Files

| Path | What it is |
|---|---|
| `countries/compute.mjs` | The model. Reads `data/inputs.json`, writes every output in `data/` |
| `countries/data/inputs.json` | Every input with its source id, value, period and verification status |
| `countries/data/source-register.json` | Sources and verification status for single or grouped inputs, 120 rows. 59 have no exact passage. Some rely on unpublished notes |
| `countries/data/countries-eeh.json` | The full result, all 36 economies and 34 scenarios |
| `countries/data/countries-eeh.public.js` | The same result as a script the cards load |
| `countries/data/sensitivity.md`, `holdout.md`, `transfer-test.md` | Generated test write ups |
| `countries/method.html` | The full method page, built by `build-method.mjs` |
| `countries/country/` | One card per economy, built by `build-countries.mjs` |
| `countries/winner/` | The four share charts and their shoot script |
| `countries/png/` | The rendered charts |

Some inputs cite research notes that are not published (marked `unpublished:research-note`). Their values are in `inputs.json` with their status. The notes behind them cannot be checked from this repo.

A model. Savings are self reported. Agent work is converted from spend. Factory robots are not counted.

## Changelog

- O-1.2.0, 30 Dec 2026. First public version. Headline is the sum of the 24 estimates. The 36 economy sum is a labelled conditional scenario. Range economies get no rank.
