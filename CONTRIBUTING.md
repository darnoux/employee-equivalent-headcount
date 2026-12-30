# Contributing

Thanks for helping. EEH is an open method, so every number in it should be one you can check and challenge.

## How to send a pull request

1. Fork the repo and make a branch.
2. Make your change. Keep one topic per pull request.
3. Run the tests with `npm test` from the repo root. They cover the company calculator and the country model. Everything must pass.
4. If you changed country inputs, run `node compute.mjs` inside `countries/` and commit the regenerated files in `countries/data/`. Then run `node build-countries.mjs` and `node build-method.mjs`.
5. Open the pull request with the template. Say what changed and why.

## Rules for data

- **Every new data source cites a primary source.** Give the URL, the exact passage or table, the period and the population it covers. A press relay or a blog post can point to the primary source. It cannot replace it. Country inputs go in `countries/data/inputs.json` and get a row in `countries/data/source-register.json`.
- **Never hand tune a number.** No company's, country's or person's figure gets adjusted to look right. If an output looks wrong, fix the input or the rule that produces it, then let the model recompute everything.
- **Method changes are versioned.** A change to a rule or a constant bumps the method or params version and gets a changelog line in `docs/METHOD.md` (companies) or `docs/METHOD-countries.md` (countries).
- **Scenario claims stay tested.** A sentence that says "in every scenario" needs a test in `countries/test/compute.test.mjs` that checks it across all 34 scenarios.

## Privacy

Never commit a real scan. Profiles (`eeh-*.json`), ledgers (`*.ledger.json`) and anything built from a real person's or team's logs stay on your machine. Test fixtures must be synthetic. See `docs/PRIVACY.md`.

## Copy

Plain words. No em dashes. No comma before "and". The copy tests in `test/copy.test.mjs` check the main text surfaces.

## Questions

Open an issue. For anything about a specific number, link the input and the source you think is better.
