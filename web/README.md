# web/

The Employee Equivalent Headcount app by David Arnoux · heyarnoux.com. Static files, no build step, no third-party requests.

## Hosting

GitHub Pages serves the repository root as is. The app lives at `/web/` and loads the shared core with relative paths (`../core/ee.js`, `../core/params.json`, `../schema/profile.schema.json`). It works at any base path. To try it locally, serve the repository root over http (opening the file directly will not work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000/web/
```

Two switches in `copy.js` cover going live. `SITE_URL` is the public address. `index.html` carries it in the canonical, `og:url`, `og:image` and `twitter:image` tags, so after changing it run `npm run meta` (a test fails while they disagree). It defaults to the GitHub Pages address. heyarnoux.com/eeh can replace it once that address serves this folder. `BRAND.cliPublic` stays false while the repository is private. The page then shows 2 steps (type rough numbers in, see the result) and no GitHub links. Set it to true when the repository opens and the 3 steps come back (run the scan, drop the file, see the result).

The page runs under `default-src 'self'`, plus `data:` and `blob:` for images and fonts so the share PNG can be drawn. Never set inline `style` attributes from JavaScript, the policy blocks them.

## Files

| file | what it does |
|---|---|
| `index.html` | Empty shells and the mount points `#bench`, `#map`, `#gaps`, `#leaderboard`. |
| `app.js` | Loads params, baselines and schema. Loads `../schema/examples/david-real.json` as the demo (falls back to `solo-builder.json` in this repo, which does not publish David's own scan), or a profile from the share link hash. Paste, upload or type a profile in. Computes with `core/ee.js`, renders the result, the org chart and the one human comparison. Calls `mount(el, result, profile)` from `gaps.js`, `bench.js`, `map.js` and `leaderboard.js` after every change. Exposes `window.EEH`. |
| `copy.js` | Every public string. Other modules add their own section (`COPY.bench = {...}`) in their own file. |
| `iso.js` | Drawing kit in the GTM OS book look: `T`, `SER`, `MONO`, `HAND`, `wline`, `wrect`, `ring`, `arrow`, `hatch`, `hatchTop`, `cube`, `robot`, `makeIso` (projection `I.P`, `I.box`, `I.plate`, `I.tZ`). |
| `orgchart.js` | `orgChart(result, { measured, humansByDept, gaps, width, perRow, textScale })` returns `{ svg, inner, w, h, unit }`. |
| `share.js` | `exportCard(svgInner, opts)` returns a branded PNG. See below. |
| `book.css` | Page styles. 8px grid, 16px minimum text, 44px touch targets. |
| `fonts/` | Young Serif, Space Grotesk, Architects Daughter, Geist Mono. All SIL OFL, see `fonts/LICENSES.md`. |
| `og.png` | Static 1200 x 630 link preview, the wide share card of David's scan. Metadata stripped. |

## exportCard(svgInner, opts)

Returns `Promise<{ blob, url, svg, width, height }>`. Fonts and the headshot are inlined as data URIs. With `BRAND.showAuthor` true the house footer (headshot, David Arnoux, heyarnoux.com, "save and repost") is baked in. While it is false (the current default) the page, the footer and the cards carry no author, only "save and repost". Flip it in `copy.js`, then run `npm run meta` so index.html follows.

- `opts.size = 'tall'` gives 1200 x 1500 with a kicker, headline, sub line and your drawing in a Figure 1 frame. `'wide'` gives 1200 x 630 with the big number on the left.
- `opts.innerW`, `opts.innerH` (or `width`, `height`) give the size of your drawing.
- A 1200 x 1500 drawing with no `size` is treated as a full page. It is drawn edge to edge and the footer covers its bottom 130 px.
- `opts.headline` (or `title`), `opts.sub`, `opts.figure`, `opts.note` set the words. `opts.big`, `opts.bigSub` are for the wide card.
- `opts.filename` also saves the PNG under that name.

## Org chart legend

Humans are beige cubes inside a pen ring. Agent work counted from local data is a book pink robot cube. Self reported work is a hatched cube and stays out of rankings. An empty desk from the gap finder is a dashed ghost cube, at most three per department. When the chart would pass 60 cubes, one cube stands for 10, 100 or 1,000 full-time people and the legend says so.
