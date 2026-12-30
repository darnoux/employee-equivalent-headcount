# How many people do your agents add up to? Method 1.2.0 for companies and teams

This is the short version. The full pre-registered method, with every rule, constant and changelog entry, is [METHOD.md](METHOD.md). The live calculator at [docs.heyarnoux.com/eeh/](https://docs.heyarnoux.com/eeh/) links to that file, so it keeps its name.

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

EEH is a quantity based capacity estimate of what the surviving output would have taken in full time people. Quality needs a look at the work itself. Replaced jobs are outside what it measures.

## Companies on the page

The company cards (Anthropic, Stripe, Klarna and others) are outside-in views built from public reports. They use different methods from the scan (methods C and D in METHOD.md) and never share an axis with a scan result. See [BENCHMARKS.md](BENCHMARKS.md).
