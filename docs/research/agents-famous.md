# Agent-based EEH for famous companies (research, 19 Dec 2026)

> Research notes as gathered on 19 Dec 2026. The page uses `web/data/agents.json`, built from these notes with the method 1.1.0 rules: the mid is the lower reading where a company has two (Anthropic 2,385, Salesforce 392, Fin 100), stated hours on the task divide by 1,389 (McKinsey about 1,080), share-of-code rows stay hatched and unranked. ClickUp, JPMorgan, Bank of America, Amazon and Goldman Sachs are left out.

EEH = humans + agent FTE. FTE year = 1,736 h (OECD). Leverage = EEH / humans. Machine-readable version with formulas: agents-famous.json (same folder).
Conversion rules used: company-stated FTE or hours taken as given (high); counts or volumes x one EEH param (medium); share-of-code x an ASSUMED engineering headcount (low). Share-of-code is applied to engineering only, as a floor (assumes total output unchanged). Where two disclosures for one company differ by more than 5x, the EEH pre-registered blend rule is used (mid = lower x sqrt 5).

| company | humans | agent FTE mid (band) | EEH | leverage | conf | disclosure type |
|---|---|---|---|---|---|---|
| Anthropic | 5,300 | 5,300 (1,900 to 22,000) | 10,600 | 2.0x | low | 43K agents + 90% merged code + 8x code/contributor |
| OpenAI | 4,500 | 1,600 (950 to 1,900) | 6,100 | 1.35x | low | +70% PRs per engineer |
| Klarna | 2,907 | 853 (600 to 853) | 3,760 | 1.29x | high (walked back) | stated FTE |
| ClickUp | 1,300 | 375 (150 to 750) | 1,675 | 1.29x | low | agent count only |
| Coinbase | ~4,200 | 1,200 (590 to 2,000) | 5,400 | 1.29x | low | share of code |
| Ramp | ~1,200 | 330 (270 to 400) | 1,530 | 1.28x | low | 74% of merged PRs |
| Google | 204,757 | 49,900 (38K to 61K) | 254,700 | 1.24x | low | 75% of new code |
| Stripe | ~8,700 | 810 (160 to 1,080) | 9,500 | 1.09x | medium | 1,300 agent PRs/week |
| Fin (Intercom) | 1,400 | 130 (100 to 250) | 1,530 | 1.09x | medium | stated headcount avoided + resolutions |
| Microsoft | 223,000 | 19,000 (7,700 to 23,000) | 242,000 | 1.09x | low | 20-30% code, some repos |
| Spotify | 7,287 | 440 (90 to 590) | 7,700 | 1.06x | medium | Honk 1,000 PRs / 10 days |
| Bank of America | 213,207 | 11,000 (5,500 to 11,000) | 224,000 | 1.05x | high | exec-stated FTE |
| JPMorgan | 318,512 | 15,000 (7,500 to 20,000) | 334,000 | 1.05x | medium | self-reported hours (assistant) |
| McKinsey | 40,000 | 864 (430 to 864) | 40,900 | 1.02x | high | stated hours + 25K agents |
| Salesforce | 83,334 | 880 (390 to 4,000) | 84,200 | 1.01x | medium | support cut 4,000 + 2M resolutions |
| Amazon | 1,576,000 | 4,500 (2,250 to 4,500) | 1,580,500 | 1.003x | medium | 4,500 dev-years (2024, one-off) |
| IBM | 264,300 | 460 (370 to 710) | 264,800 | 1.002x | medium | AskHR resolved conversations |
| Goldman Sachs | 47,400 | not converted | n/a | n/a | none | "hundreds of Devins" (plan) |

## Per company, sources and formula

**Anthropic.** "As of October 2026, our most-used internal agent platform had about 43,000 agents running at any one time." "we had about 5,300 employees this fall." Agents "author over 90% of the changes merged (accepted) into our main codebase." "code merged per contributor per day in the second quarter of 2026 was about eight times the average before 2025." 500-fold increase in agent hours (idle after 30 min excluded); ~200x (195x) more human-equivalent work Oct vs Mar (Claude-estimated). ~75% of agent changes vs 85% of human changes still in place a month later. Claude led 26% of AI R&D in Aug 2026. No absolute hours, no technical-staff count. https://www.anthropic.com/institute/scaling-agents (15 Dec 2026)
Formula: eng assumed 40-60% of 5,300. Floor 0.9 x 2,650 = 2,385. Uplift (8-1) x 2,650 = 18,550. Ratio 7.8 > 5, so mid = 2,385 x 2.236 = 5,333. Band 0.9 x 2,120 to 7 x 3,180. Naive concurrency ceiling (43,000 x 8,760 h x 0.75 / 1,736, speedup 1) = ~163,000, not used: idle definition unknown.

**McKinsey.** Sternfels at CES, 6 Jan 2026: ~40,000 humans, ~25,000 agents (first said 20,000; spokesperson confirmed 25,000 to BI); agents saved 1.5M hours in the past year; 2.5M charts in six months. https://www.aol.com/articles/ceo-bob-sternfels-says-mckinsey-104101693.html , https://www.ibtimes.co.uk/50-50-future-mckinseys-ceo-reveals-ai-agents-are-set-match-human-staffing-1770406 . 1.5M / 1,736 = 864. (One outlet's "18.75 FTE" is a miscalculation.) Primary transcript not read.

**Klarna.** Q3 2025 earnings call (Nov 2025): AI assistant does the work of 853 full-time agents (700 in Feb 2024), ~$60M saved. https://www.customerexperiencedive.com/news/klarna-says-ai-agent-work-853-employees/ . Headcount 2,907 at 30 Sep 2025 https://stockanalysis.com/stocks/klar/employees/ (2,831 end 2025 per macrotrends). WALK-BACK: 2025 rehiring of human agents; Siemiatkowski: cost was "a too predominant evaluation factor". https://www.entrepreneur.com/business-news/klarna-ceo-reverses-course-by-hiring-more-humans-not-ai/491396

**Salesforce.** Benioff (Logan Bartlett Show, ~1 Sep 2025): support from ~9,000 to ~5,000, "I need less heads"; agents handle ~half of support. https://fortune.com/2025/09/02/salesforce-ceo-billionaire-marc-benioff-ai-agents-jobs-layoffs-customer-service-sales/ . Salesforce: 2M+ Help-site requests since Oct 2024, 84% resolution, 4% handoff. https://www.salesforce.com/news/stories/agentforce-customer-zero/ . A = 2M x 0.84 x 0.405 / 1,736 = 392; stated 4,000; mid 392 x 2.236 = 877. Headcount 83,334 at 31 Jan 2026 (secondary, verify in 10-K).

**Bank of America.** CTO Hari Gopalkrishnan: "We've already seen the equivalent of 11,000 people's work being done every day through Erica." https://www.americanbanker.com/news/how-bank-of-americas-erica-does-the-work-of-11-000-people . Erica passed 3B interactions (Aug 2025 release) https://newsroom.bankofamerica.com/content/newsroom/press-releases/2025/08/a-decade-of-ai-innovation--bofa-s-virtual-assistant-erica-surpas.html . Headcount 213,207 Q4 2025 https://ir.stockpr.com/bankofamerica/sec-filings-email/content/0000070858-26-000020/bac-12312025ex993.htm . Erica is not an LLM agent.

**JPMorgan Chase.** Dimon, company update 23 Feb 2026: ~150,000 employees use LLM Suite weekly, "They think they're saving 4 hours"; not counted in NPV. https://finance.yahoo.com/sectors/technology/articles/jamie-dimon-warns-people-managing-163000240.html . 4/40 x 150,000 = 15,000. Headcount 318,512 (same source). Assistant time, not agents.

**Stripe.** "Over 1,300 Stripe pull requests (up from 1,000 as of Part 1) merged each week are completely minion-produced" (Feb 2026). https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2 . 67,600 PRs/yr x 20.865 h / 1,736 = 812; low at commit size 4.163 h = 162. Humans 8,677 is a Revelio estimate for 2025 (Stripe publishes none) https://www.reveliolabs.com/companies/stripe/employees/

**Spotify.** Honk at "1,000 merged pull requests every 10 days" (QCon London, Mar 2026) https://www.infoq.com/news/2026/03/spotify-honk-rewrite . Earlier: 1,500+ PRs, Nov 2025 https://engineering.atspotify.com/2025/11/spotifys-background-coding-agent-part-1 ; Söderström Q4 2025 call (10 Feb 2026): best engineers "haven't written a single line of code since December" https://techcrunch.com/2026/02/12/spotify-says-its-best-developers-havent-written-a-line-of-code-since-december-thanks-to-ai/ . 36,500 PRs/yr x 20.865 / 1,736 = 439. Migration PRs are small, hence low at commit size (88). Humans 7,287 average 2025, 20-F https://www.sec.gov/Archives/edgar/data/1639920/000162828026006874/ck0001639920-20251231.htm

**Ramp.** "Inspect now accounts for 74% of merged PRs" (27 Oct 2026) https://ramp.com/blog/introducing-inspect . No PR count, no eng count. Humans ~1,200 (Sep 2025, Fortune via https://coldiq.com/companies/ramp ). Eng assumed 30-45%.

**IBM.** AskHR "over 2.1 million employee conversations annually", "94% containment rate" https://www.ibm.com/case-studies/ibm-askhr . 2.1M x 0.94 x 0.405 / 1,736 = 460. Krishna (WSJ, May 2025): agents replaced a few hundred HR staff, total employment up. Headcount 264,300 end 2025 (IBM data summary).

**Fin (Intercom).** Own support team: ~70,000 questions/month, Fin automates 83%, "we've avoided adding over 100 headcount", $7.5M to $9M cost avoidance https://fin.ai/customers/fin-support-team . A = 163; mid = sqrt(100 x 163) = 128. Humans ~1,400 (May 2026 rename post). Self-reported marketing page.

**ClickUp.** "around 3,000 internal AI agents", "roughly 3:1 ratio", "his 1,300 employees" (Fortune, 18 May 2026) https://fortune.com/2026/05/18/ai-agent-to-human-ratio-clickup/ . No hours or output. Assumed 2-10 h human work per agent per week.

**Amazon.** Jassy, Aug 2024: Amazon Q saved "the equivalent of 4,500 developer-years of work" plus $260M annual efficiency; Java 17 upgrade from ~50 developer-days to hours https://aws.amazon.com/blogs/devops/amazon-q-developer-just-reached-a-260-million-dollar-milestone . Vendor marketing, 2024, one-off. Humans 1,576,000 (10-K, 31 Dec 2025).

**Google.** Pichai, Cloud Next blog 22 Apr 2026: "75% of all new code at Google is now AI-generated and approved by engineers" (50% late 2025, >25% Oct 2024, >30% Q1 2025) https://www.semafor.com/article/04/24/2026/google-ceo-says-75-of-companys-new-code-is-ai-generated . Alphabet 190,820 at 31 Dec 2025 (204,757 at 30 Sep 2026). No engineering split published; assumed 25-40%.

**Microsoft.** Nadella, LlamaCon 29 Apr 2025: "maybe 20 to 30 percent of the code that is inside of our repos today in some of our projects are probably all written by software" https://techcrunch.com/2025/04/29/microsoft-ceo-says-up-to-30-of-the-companys-code-was-written-by-ai/ . FY2026 10-K: ~223,000, product R&D 77,000 https://www.tweaktown.com/news/114221/microsoft-employee-headcount-confirmed-reduced-by-5-000-first-time-in-10-years/index.html . Also: Althoff internal, >$500M call-center savings 2024 (Bloomberg, unconfirmed).

**Coinbase.** Armstrong (X, Sep 2025): ~40% of daily code AI-generated https://www.theblock.co/post/369460/brian-armstrong-coinbase-ai . Witoff (Jul 2026): "somewhere between 95% and 100%, is written by or with LLMs" https://cointelegraph.com/news/over-95-of-coinbases-code-is-now-written-with-ai . Cut ~14% (~700) May 2026 https://www.theblock.co/post/400023/coinbase-cuts-staff . Humans ~4,200 derived, not official.

**OpenAI.** DevDay 6 Oct 2025: engineers complete 70% more PRs a week with Codex, 92% use it https://analyticsindiamag.com/ai-news-updates/almost-all-new-code-written-at-openai-today-is-from-codex-users/ . Jun 2026 paper: Codex = 99.8% of internal output tokens https://openai.com/index/how-agents-are-transforming-work/ . Humans ~4,500 (FT, Mar 2026) https://www.bloomberg.com/news/articles/2026-03-21/openai-plans-to-almost-double-its-headcount-this-year-ft-says

**Goldman Sachs.** Argenti (CNBC, Jul 2025): "Initially, we will have hundreds of Devins [and] that might go into the thousands", ~12,000 developers https://fortune.com/2025/07/14/goldman-sachs-ai-powered-software-engineer-devin-new-employee-increase-productivity-fears-of-job-replacement/ . Plan only, not converted.

## Searched, no usable agent figure
- Walmart: four "super agents", headcount flat ~2.1M for 3 years; no hours/FTE.
- Shopify: Apr 2025 memo (prove AI can't do it before headcount); headcount flat ~7,600 (secondary).
- Duolingo: 148 courses in <1 year vs first 100 in ~12 years (30 Apr 2025); no staffing base to convert.
- Meta: Zuckerberg forecasts only (mid-level engineer AI, half of development); internal 2026 adoption targets.
- Block: cut ~4,000 (10,000+ to <6,000), Feb 2026, citing AI; no agent output figure.
- Not searched (time): Cursor, Lovable, Replit, Higgsfield, Brex, Telegram, Moderna.

## Three weakest numbers
1. Google 49,900: engineering share is a pure assumption (25-40%). The "AI-generated and approved" code share is applied as if it were agent-authored output.
2. Anthropic 5,300: no technical-staff count, "contributor" undefined. The floor vs uplift readings differ 7.8x; the 43,000 concurrent agents cannot be converted without knowing idle time.
3. ClickUp 375: agent count only; per-agent workload (2-10 h/week) is invented. Microsoft (scope "some projects", R&D is not all engineers) is close behind.


Note, 20 Dec 2026. Google now uses 204,757 people (Alphabet 10-Q, 30 Sep 2026), the same headcount as the revenue chart in web/data/companies.json. The FY2025 10-K figure of 190,820 gave 46,500 agent FTE. One headcount per company across the app is checked in test/data.test.mjs.
