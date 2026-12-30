// Writes country/<ISO3>.html for every economy in data/countries-eeh.json plus country/index.html.
// Each page is a shell: it loads data/countries-eeh.js and country/card.js, which render from the data at view time.
// Re-run after the data file changes only if economies are added or removed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data/countries-eeh.json'), 'utf8'));
// public copy of the card data: same numbers, internal ids mapped for display. data/countries-eeh.js stays untouched.
{ const src = fs.readFileSync(path.join(DIR, 'data/countries-eeh.js'), 'utf8');
  const pub = src; // the data already uses public ids
  fs.writeFileSync(path.join(DIR, 'data/countries-eeh.public.js'), pub); }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TITLE = data.meta.labels.title;
const shell = (pageTitle, iso) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(pageTitle)}</title><link rel="stylesheet" href="../_kit/book/card.css"></head><body><div id="wrap"><div id="s"></div></div><script>window.ISO=${JSON.stringify(iso)};</script><script src="../data/countries-eeh.public.js"></script><script src="../_kit/book/iso.js"></script><script src="../_kit/book/card.js"></script><script src="../_kit/book/quad.js"></script><script src="card.js"></script></body></html>\n`;
fs.mkdirSync(path.join(DIR, 'country'), { recursive: true });
const rows = [];
for (const c of data.countries) {
  fs.writeFileSync(path.join(DIR, 'country', `${c.iso3}.html`), shell(`${c.name}. ${TITLE}`, c.iso3));
  rows.push(c);
}
const est = rows.filter(c => c.kind === 'estimate').sort((a, b) => a.rank24 - b.rank24);
const rng = rows.filter(c => c.kind === 'range').sort((a, b) => a.name.localeCompare(b.name));
const li = c => `<li><a href="${c.iso3}.html">${esc(c.name)}</a></li>`;
const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(TITLE)} One page per economy</title><style>@font-face{font-family:"Young Serif";src:url(../_kit/book/fonts/young-serif.woff2) format("woff2")}@font-face{font-family:"Space Grotesk";src:url(../_kit/book/fonts/space-grotesk.woff2) format("woff2");font-weight:300 700}body{margin:0;background:#FBF8F2;color:#141210;font:400 18px/1.55 "Space Grotesk",system-ui,sans-serif}main{max-width:880px;margin:0 auto;padding:48px 24px}h1{font:400 40px/1.15 "Young Serif",Georgia,serif;margin:0 0 8px}h2{font-size:20px;margin:32px 0 8px}p{color:#4A453D;margin:0 0 16px}ol,ul{columns:2;padding-left:24px}li{min-height:44px;line-height:44px}a{color:#1C2B6B;text-decoration-thickness:1.5px;text-underline-offset:3px}</style></head><body><main><h1>${esc(TITLE)}</h1><p>${esc(data.meta.labels.subtitle)}</p><p>${esc(data.meta.labels.basis)}</p><h2>24 estimated economies, by size in the base calculation</h2><ol>${est.map(li).join('')}</ol><h2>12 range economies, A to Z. No rank.</h2><ul>${rng.map(li).join('')}</ul><p><a href="../ranking/card.html">Ranking</a> · <a href="../ranking-per-worker/card.html">Per worker</a> · <a href="../quadrant/card.html">The 2x2</a> · <a href="../method.html">Method</a></p></main></body></html>\n`;
fs.writeFileSync(path.join(DIR, 'country', 'index.html'), index);
console.log(`wrote ${rows.length} country pages and country/index.html`);
