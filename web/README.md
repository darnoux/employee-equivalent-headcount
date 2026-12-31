# web/

The Employee Equivalent Headcount app. Static files, no build step, no third-party requests.

## Hosting

GitHub Pages serves the repository root as is. The app lives at `/web/` and loads the shared core with relative paths (`../core/ee.js`, `../core/params.json`, `../schema/profile.schema.json`). It works at any base path. To try it locally, serve the repository root over http (opening the file directly will not work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000/web/
```

One page holds two views, Companies (the default) and Countries (`?view=countries`). A toggle under the masthead switches between them. Each view has its own address and title, the back button works and the country data loads only when that view opens.

Switches:

- `SITE_URL` in `copy.js` is the public address. `index.html` carries it in the canonical, `og:url`, `og:image` and `twitter:image` tags, so run `npm run meta` after changing it (a test fails while they disagree).
- `BRAND.cliPublic` in `copy.js` shows the scan command, the file picker and the GitHub links. Set to false, only the form for rough numbers stays.
- `LEADERBOARD_MIN` in `app.js` keeps the leaderboard out of the page until it has that many entries.

No figure is typed in the page code. Company figures come from `data/agents.json`, country figures from `../countries/data/countries-eeh.public.js` and the yearly hours of an average worker from `../core/params.json`. `test/page.test.mjs` checks it.

`node scripts/build-docs.mjs <site>/eeh` writes the page as one self-contained folder for a static host. `paths.js` is the only module with paths out of `web/`, so that script swaps it.

The page runs under `default-src 'self'`, plus `data:` and `blob:` for images and fonts so the share PNG can be drawn. Never set inline `style` attributes from JavaScript, the policy blocks them.

## Files

| file | what it does |
|---|---|
| `index.html` | The shell: the toggle, the two panels, the links for readers without JavaScript. |
| `app.js` | Loads params, baselines and schema, then draws the companies view: the command box, one example, the company chart, the org chart and the closed disclosures. Paste, upload or type a profile in, or open a share link. The example is `solo-builder.json`, the maintainer's own scan is not published here. Exposes `window.EEH`. |
| `views.js` | The toggle: tabs, keyboard, address, title and back button. |
| `agents.js` | The company chart. Rows with `ranked: true` get a rank, the rest sit in the same list with an asterisk and no number. A switch sorts by total or per 100 staff. |
| `countries.js` | The countries view: total, ranking with a total or per 100 switch, country picker, the two chart images. |
| `bars.js` | The bar with its low to high whisker, the log axis and the "for every 100" cube picture. |
| `command.js` | Every scanner command on the page, built from the "People on your team" field. |
| `shared.js` | The two line title and the definition both views print. |
| `paths.js` | Every path from the page to a file outside `web/`. |
| `examples.js` | The team and tower card next to the command. |
| `gaps.js`, `recs.js`, `bench.js`, `leaderboard.js` | The disclosures. Each one loads when it opens. |
| `copy.js` | Every public string. Other modules add their own section (`COPY.bench = {...}`) in their own file. |
| `iso.js` | Drawing kit in the book look: `T`, `SER`, `MONO`, `HAND`, `wline`, `wrect`, `ring`, `arrow`, `hatch`, `hatchTop`, `cube`, `robot`, `makeIso` (projection `I.P`, `I.box`, `I.plate`, `I.tZ`). |
| `orgchart.js` | `orgChart(result, { measured, humansByDept, gaps, width, perRow, textScale })` returns `{ svg, inner, w, h, unit }`. |
| `share.js` | `exportCard(svgInner, opts)` returns a PNG. See below. |
| `book.css` | Page styles. 8px grid, 16px minimum text, 44px touch targets. |
| `fonts/` | Young Serif, Space Grotesk, Architects Daughter, Geist Mono. All SIL OFL, see `fonts/LICENSES.md`. |
| `og.png` | Static 1200 x 630 link preview, the wide share card of the demo scan. Metadata stripped. |

## exportCard(svgInner, opts)

Returns `Promise<{ blob, url, svg, width, height }>`. Fonts are inlined as data URIs. With `opts.note` the card gets a footer: a rule and the note. Without it the drawing uses the full height.

- `opts.size = 'tall'` gives 1200 x 1500 with a kicker, headline, sub line and your drawing in a Figure 1 frame. `'wide'` gives 1200 x 630 with the big number on the left.
- `opts.innerW`, `opts.innerH` (or `width`, `height`) give the size of your drawing.
- A 1200 x 1500 drawing with no `size` is treated as a full page. It is drawn edge to edge and the footer covers its bottom 130 px.
- `opts.headline` (or `title`), `opts.sub`, `opts.figure`, `opts.note` set the words. `opts.big`, `opts.bigSub` are for the wide card.
- `opts.filename` also saves the PNG under that name.

## Org chart legend

Humans are beige cubes inside a pen ring. Agent work counted from local data is a book pink robot cube. Self reported work is a hatched cube and stays out of rankings. An empty desk from the gap finder is a dashed ghost cube, at most three per department. When the chart would pass 60 cubes, one cube stands for 10, 100 or 1,000 full-time people and the legend says so.
