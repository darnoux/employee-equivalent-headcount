# Benchmarks and the country map

Employee Equivalent Headcount by David Arnoux · heyarnoux.com

Two outside-in views sit next to your scan on the page. They use different methods from the scan (methods C and D in `docs/METHOD.md`), so each has its own chart. Your own number stays off these charts and their PNGs.

Data files: `web/data/companies.json` and `web/data/countries.json`. Renderers: `web/bench.js` and `web/map.js`. Tests: `test/data.test.mjs`. Built and checked on 19 Dec 2026.

## Method C, the revenue efficiency multiple

```
revenue efficiency multiple = (revenue / headcount) / 141,125 USD
```

The multiple compares a company's revenue per employee with the private B2B SaaS median. It is a revenue ratio. It mixes sector, pricing power, capital, compute resold to customers and team size. Agent use is one possible reason among several. The dashed ghost tower on each card draws revenue / 141,125 USD in people, for scale only. Companies outside B2B SaaS carry a sector note on their card (`sector` and `sector_note` in `companies.json`).

141,125 USD is the median revenue per employee of private B2B SaaS companies in the SaaS Capital 2026 survey (1,000+ companies, survey completed March 2026, results published 30 July 2026, prior year 129,724). https://www.saas-capital.com/blog-posts/revenue-per-employee-benchmarks-for-private-saas-companies/

Other benchmarks we looked at and did not use for the headline.

- Aleph and Benchmarkit, ARR per employee FY2025, 193,000 USD. https://www.getaleph.com/answers/arr-per-employee-saas-2026
- Public SaaS median 395,000 USD (Benchmarkit SaaS 100 via a secondhand citation, unverified). https://blog.mean.ceo/saas-revenue-per-employee-statistics/
- Fortune 500 aggregate 687,094 USD revenue per employee (June 2026). https://fortune.com/2026/06/19/fortune-500-employment-profits-revenue-hiring-jobs-ai/

Using the public median instead divides every multiple by about 2.8.

### Rules

- Revenue per employee also reflects sector, pricing power, capital and compute spend. A high multiple says the revenue is large for the team. Agents are one possible reason among several. Every card says so. Every card outside B2B SaaS adds a sector note.
- Run-rate figures scale the latest month or four weeks up to a year.
- Every card shows the headcount date and the revenue date. Where they differ, the card says by how much.
- Where trackers disagree on headcount, the card shows the range and the multiple uses the larger headcount, so it leans low.
- Anthropic and Higgsfield show first. The rest sort by multiple.
- Towers use a log scale. One cube = ten times more people. The real team is solid navy. The dashed ghost stack is revenue / 141,125 USD drawn in people.

### Re-check of the headline numbers (19 Dec 2026)

| number | value used | what we found | source |
|---|---|---|---|
| Anthropic headcount | 5,300 at 30 Sep 2026 | Primary source. The final prospectus (424B4, filed 19 Nov 2026) says "As of September 30, 2026, with approximately 5,300 employees, our TTM revenue per employee was over $6.6 million". Trackers run lower (Revelio about 4,747 in June, TipRanks 5,051 in June). | https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm |
| Anthropic revenue | 35.3 billion USD TTM to 30 Sep 2026 (headline). 81 billion USD run-rate at 31 Oct 2026 (second basis) | Primary sources. TTM is the sum of the quarterly revenue in the IPO website filing (2.0, 4.7, 11.6 and 17.0 billion USD), which matches the prospectus figure of over 6.6 million USD per employee. The prospectus says Run-Rate Revenue "was approximately $81 billion as of October 31, 2026". Run-rate there means trailing 28 day usage fees x 13 plus monthly subscriptions x 12. The filing warns it is no substitute for GAAP revenue. Consumption-based revenue was 79 percent of revenue in the nine months to 30 Sep 2026. The fact sheet URL https://ipo.anthropic.com/documents/us/factsheet.pdf redirected to investor.anthropic.com on 19 Dec 2026 and served no figures, so it is not cited. | https://www.sec.gov/Archives/edgar/data/2130357/000162828026072949/anthropicpbc-fwpipowebsi.htm https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm |
| Higgsfield run-rate | 1.5 billion USD, early Nov 2026 | Confirmed on the company blog. Last four weeks times 13. | https://higgsfield.ai/blog/higgsfield-1-5b-annualized-revenue-run-rate |

### Anthropic AI share

The final prospectus says "over 90% of the contributions to our codebase in September 2026 were written by Claude" (https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm). It also says code contributed per engineer per day in Q3 2026 was over 45 times the 2024 average, while headcount grew over five times from 31 Dec 2024 to 30 Sep 2026.

The Anthropic card is high confidence under the rubric below, since both figures come from its filings with the SEC. The headline multiple uses TTM revenue (about 47x the median). The run-rate basis gives about 108x (110x at two significant figures) and shows as a second line. Most of either ratio is compute sold through an API, which says little about how many people the work needs.

### The board

| company | team (date) | revenue (date) | revenue / 141,125 USD | multiple | confidence | sources |
|---|---|---|---|---|---|---|
| Anthropic | 5,300 (30 Sep 2026) | 35.3 billion USD TTM (30 Sep 2026), 81 billion USD run-rate (31 Oct 2026) | 250,000 | 47x TTM, 110x run-rate | high | https://www.sec.gov/Archives/edgar/data/2130357/000162828026072949/anthropicpbc-fwpipowebsi.htm https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm |
| Higgsfield | 876, trackers 160 to 876 (14 Dec 2026) | 1.5 billion USD run-rate (Nov 2026) | 11,000 | 12x to 66x | low | https://www.tipranks.com/private-companies/pc:hig0z https://higgsfield.ai/blog/higgsfield-1-5b-annualized-revenue-run-rate https://dealroom.co/news/171523-higgsfield-says-its-run-rate-hit-1-35b-in-october-and-is-on-track-for-2b/ |
| Telegram | 30 core staff (Mar 2025) | 1.4 billion USD revenue (2024) | 9,900 | 330x | medium | https://research.contrary.com/company/telegram/quick-facts https://forbes.ua/news/telegram-vpershe-otrimav-richniy-pributok-u-540-mln-dokhid-syagnuv-14-mlrd-22052025-29939 |
| OpenAI | 12,767, FT said about 4,500 in March (14 Dec 2026) | 50 billion USD run-rate (Oct 2026) | 350,000 | 28x to 79x | low | https://www.tipranks.com/private-companies/openai https://fortune.com/2026/03/21/openai-double-headcount-this-year-sam-altman-anthropic-google/ https://news.bloomberglaw.com/states-of-play/openais-annualized-revenue-nears-50-billion-ft-says |
| Cursor | over 300 (13 Nov 2025) | over 1 billion USD annualized revenue (13 Nov 2025) | 7,100 | 24x | medium | https://cursor.com/blog/series-d https://techcrunch.com/2026/03/02/cursor-has-reportedly-surpassed-2b-in-annualized-revenue/ https://dealroom.co/news/134107-cursor-tops-4b-annualized-revenue/ |
| Midjourney | 165 (Jun 2026) | 500 million USD third-party estimate of 2026 annualized revenue | 3,500 | 21x | low | https://www.reveliolabs.com/companies/midjourney/employees https://valueaddvc.com/blog/how-does-midjourney-make-money-500m-arr-zero-funding-and-the-ai-image-business-model-explained |
| Lovable | 146 (Feb 2026) | 400 million USD ARR (Feb 2026) | 2,800 | 19x | medium | https://techcrunch.com/2026/03/11/lovable-says-it-added-100m-in-revenue-last-month-alone-with-just-146-employees/ https://aimagazine.com/news/lovable-europes-vibe-coding-platform-crosses-us-600m-arr |
| Alphabet | 204,757 (30 Sep 2026) | 510 billion USD, Q3 2026 times four | 3,600,000 | 18x | high | https://s206.q4cdn.com/479360582/files/doc_financials/2026/q3/GOOG-10-Q-Q3-2026.pdf https://9to5google.com/2026/10/28/alphabet-q3-2026-earnings/ |
| Gamma | 50 (Nov 2025) | 100 million USD ARR (Nov 2025) | 710 | 14x | medium | https://gamma.app/insights/how-we-built-a-usd100m-business-differently https://www.businesswire.com/news/home/20251110805751/en |
| Bolt.new | 15 (Dec 2024) | 20 million USD ARR (Dec 2024) | 140 | 9.4x | medium | https://www.ai.engineer/talks/s8RM8uYxkoY-bolt-new-we-scaled-0-20m-arr https://sacra.com/research/bolt-new-at-40m-arr/ |
| ElevenLabs | 530 (May 2026) | 500 million USD ARR (Apr 2026) | 3,500 | 6.7x | medium | https://elevenlabs.io/blog/500m-arr-and-new-investors |
| Perplexity | 1,491 (14 Dec 2026) | 1 billion USD run-rate (16 Nov 2026) | 7,100 | 4.8x | low | https://www.tipranks.com/private-companies/perplexity https://dealroom.co/news/173438-perplexity-crosses-1b-annual-run-rate/ |
| Replit | 814 (14 Dec 2026) | 525 million USD estimate (Apr 2026) | 3,700 | 4.6x | low | https://www.tipranks.com/private-companies/replit https://sacra.com/research/replit |
| Salesforce | 83,334 (31 Jan 2026) | 41.5 billion USD FY26 | 290,000 | 3.5x | high | https://stockanalysis.com/stocks/crm/employees/ https://investor.salesforce.com/news/news-details/2026/Salesforce-Delivers-Record-Fourth-Quarter-Fiscal-2026-Results/default.aspx |
| WhatsApp (2014) | 55 (Feb 2014) | 10.2 million USD revenue (2013) | 72 | 1.3x | medium | https://www.npr.org/sections/thetwo-way/2014/02/19/279763675/facebook-will-buy-whatsapp-message-service-for-19-billion https://www.bloomberg.com/news/articles/2014-10-28/facebook-s-22-billion-whatsapp-deal-buys-10-million-in-sales |
| Accenture | 814,000 (31 Aug 2026) | 74.2 billion USD FY26 | 530,000 | 0.65x | high | https://newsroom.accenture.com/fact-sheet https://www.constellationr.com/insights/news/accentures-q4-results-indicate-enterprise-ai-broadening |
| Base44 | not published (6 at the Wix deal, Jun 2025) | ARR close to 250 million USD (Wix Q3 2026 results, 10 Nov 2026) | 1,800 | n/a, revenue only | low | https://www.wix.com/press-room/home/post/wix-reports-third-quarter-2026-results https://en.globes.co.il/en/article-1001513267 |

### Confidence rubric

Each figure gets a basis. `filing` is a regulatory filing or the official results of a listed company. `company` is the company's own statement. `press` is unnamed people quoted by the press. `tracker` is a third-party headcount tracker. `estimate` is a third-party revenue estimate.

| label | rule |
|---|---|
| high | headcount and revenue both from filings, dates within 6 months |
| medium | both from a filing or the company itself, at least one from the company, dates within 6 months |
| low | any tracker, estimate, press or missing figure, a headcount range, or dates more than 6 months apart |

The label rates where the figures come from. It says nothing about what drives the multiple. The rubric lives in `companies.json` under `meta.confidence_rubric` and `test/data.test.mjs` recomputes every label from it.

### Prior art

The closest neighbour is the Anthropic Institute post of 15 Dec 2026 (https://www.anthropic.com/institute/scaling-agents). It counts about 43,000 concurrent agents against about 5,300 employees and has Claude estimate human-equivalent hours per sampled agent session. It stops before a conversion to full-time equivalents. EEH takes that step, per department, with a stated band.

### Notes on choices

- Cursor uses the older matched pair from its own Series D post (over 300 people at over 1 billion USD annualized revenue, 13 Nov 2025). Later reports put revenue at 4 billion USD with no matching headcount, which would give about 95x on a stale team count.
- Lovable later reported about 600 million USD ARR (Aug 2026) with no matching headcount. TipRanks lists 1,235 people in Dec 2026, likely an overcount.
- Telegram counts core full-time staff only. Contractors make the real team larger.
- Instagram (13 people, 2012) was dropped. It had no revenue, so method C gives zero.
- Sector notes. Anthropic and OpenAI (AI labs), Higgsfield, Midjourney and Perplexity (consumer AI), Telegram and WhatsApp (consumer messaging), Alphabet (advertising) and Accenture (services) sit outside B2B SaaS and say so on their cards.

## Method D, the country map (illustrative)

```
EE        = labour force x share of working-age people using generative AI x s
EE share  = adoption share x s
s         = 2.08449 / 33.0 = 0.0632
```

s is the share of work hours one AI user saves. 2.08449 percent of all US work hours saved comes from the St. Louis Fed Real-Time Population Survey (FRED RPSGENAITSALL, Q3 2026). 33.0 percent is US adoption in the Microsoft AI Diffusion Report 2026 Q2. Calibrating on the US makes the US EE match the Fed's measured time savings. That is about 2.5 hours of a 40 hour week per user. The Fed's own users-only figure was 5.4 percent of hours (Nov 2024 survey).

### Caveats shown on the page

- Chat use only. These figures exclude agent and API work. The shared US hours-saved constant can overstate or understate any country, so the results are illustrative.
- Adoption is a share of the working-age population, applied to the labour force.
- One hours-saved constant, calibrated on the US, is used for every country.
- Time saved is self reported in the Fed survey. Some of it may go to leisure.
- The Anthropic AI Usage Index (AUI) is Claude.ai only, divided by working-age population share, 1.0 = proportional. It is a separate toggle and stays out of EE.
- Dashed ghost tiles have no published adoption share or no labour force. 159 tiles, 145 with EE, 121 with AUI.

### The grid

A hand-placed tile grid of 29 columns and 15 rows, one tile per country by approximate position. Tiles are not to scale. Cube height is EE share (linear), total EE (square root scale so small countries stay visible) or AUI (linear). Colour uses five equal steps of the same scale. The top three countries for the active metric get a pen note. A country picker gives the same detail as hover or tap, for keyboard and screen reader users.

### Top results (Q2 2026 adoption)

- Share of the labour force: United Arab Emirates 4.63%, Singapore 4.06%, Ireland 3.15%, France 3.13%, Norway 3.12%.
- Total EE: China 8.5 million, India 7.2 million, United States 3.6 million, Brazil 1.4 million, Indonesia 1.4 million.

### Sources

- Microsoft AI Diffusion Report 2026 Q2 (per-country table, 147 economies). https://www.microsoft.com/en-us/research/wp-content/uploads/2026/09/Microsoft-AI-Diffusion-Report-2026-Q2.pdf
- Microsoft AI Diffusion Report 2026 Q1 (kept as a second column). https://www.microsoft.com/en-us/research/wp-content/uploads/2026/05/Microsoft-AI-Diffusion-Report-2026-Q1.pdf
- Microsoft, The continued state of global AI diffusion in 2026 (21 Sep 2026). https://blogs.microsoft.com/on-the-issues/2026/09/21/the-continued-state-of-global-ai-diffusion-in-2026/
- Microsoft report hub. https://www.microsoft.com/en-us/corporate-responsibility/topics/ai-economy-institute/reports/global-ai-diffusion-report/
- World Bank labour force total, SL.TLF.TOTL.IN, latest non-empty year (2025 for nearly all). https://api.worldbank.org/v2/country/all/indicator/SL.TLF.TOTL.IN?format=json&mrnev=1
- St. Louis Fed, FRED RPSGENAITSALL, time saved as a percent of all work hours. https://fred.stlouisfed.org/series/RPSGENAITSALL
- St. Louis Fed, FRED RPSGENAIUSAGESHAREALL, US adult adoption. https://fred.stlouisfed.org/series/RPSGENAIUSAGESHAREALL
- St. Louis Fed, The Impact of Generative AI on Work Productivity (Feb 2025). https://www.stlouisfed.org/on-the-economy/2025/feb/impact-generative-ai-work-productivity
- St. Louis Fed, The State of Generative AI Adoption in 2025 (Nov 2025). https://www.stlouisfed.org/on-the-economy/2025/nov/state-generative-ai-adoption-2025
- Anthropic Economic Index dataset, release 2026-06-26, country rows, metric usage_per_capita_index. https://huggingface.co/datasets/Anthropic/EconomicIndex
- Anthropic, Estimating AI productivity gains from Claude conversations (25 Nov 2025). https://www.anthropic.com/research/estimating-productivity-gains
- OECD average annual hours actually worked (43 countries, kept as a column, used only for hours totals). OECD warns these figures suit trends within a country better than comparisons of levels between countries. https://sdmx.oecd.org/public/rest/data/OECD.ELS.SAE,DSD_HW@DF_AVG_ANN_HRS_WKD,1.0/all?startPeriod=2022

Gaps. No per-country ChatGPT or Similarweb table was used (paywalled). Taiwan and French Guiana have no World Bank labour force. Twelve countries have AEI data but no Microsoft share (LUX, ISL, TTO, PSE, EST, PRI, LVA, CYP, MUS, BHR, MLT, MKD).

## Sharing

Both panels export through `exportCard()` in `web/share.js` as 1200 x 1500 PNGs with the house footer (David Arnoux · heyarnoux.com). The company card rings Anthropic in navy pen. The map card carries the illustrative caveat and the top 10 for the active metric.
