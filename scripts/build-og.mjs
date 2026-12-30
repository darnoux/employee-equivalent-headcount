// Redraws web/og.png, the 1200 x 630 link preview: the wide share card of the demo scan, drawn by the page itself.
// Needs Playwright (the repo has no dependencies): install it next to the repo or point EEH_PLAYWRIGHT at an installed
// playwright package. Without it the script leaves og.png as it is and says so. Text and metadata chunks are stripped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, stripPng, loadPlaywright } from './lib/serve.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pw = await loadPlaywright();
if (!pw) { console.log('og.png unchanged: Playwright not found. Set EEH_PLAYWRIGHT to an installed playwright package to redraw it.'); process.exit(0); }
const srv = await serve(ROOT);
const browser = await pw.chromium.launch();
try {
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(srv.url + '/web/', { waitUntil: 'networkidle' });
  await page.waitForSelector('#sh-wide');
  await page.waitForTimeout(800);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#sh-wide')]);
  const tmp = await dl.path();
  const png = stripPng(fs.readFileSync(tmp));
  if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) throw new Error('og card is not 1200 x 630');
  fs.writeFileSync(path.join(ROOT, 'web', 'og.png'), png);
  console.log('og.png redrawn, ' + png.length + ' bytes, metadata chunks stripped');
} finally { await browser.close(); await srv.close(); }
