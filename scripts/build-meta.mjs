// Rewrites the absolute URLs in web/index.html from SITE_URL in web/copy.js, and the title, descriptions,
// and noscript line from web/meta.js and the view toggle from web/views.js (all of them work without running the page).
// Run after changing SITE_URL: npm run meta. test/web.test.mjs fails while index.html and SITE_URL disagree.
import fs from 'node:fs';
import { SITE_URL } from '../web/copy.js';
import { headMeta } from '../web/meta.js';
import { tabsHtml } from '../web/views.js';

const file = new URL('../web/index.html', import.meta.url);
let html = fs.readFileSync(file, 'utf8');
const set = (re, value) => { if (!re.test(html)) throw new Error('missing ' + re); html = html.replace(re, (m, a, b) => a + value + b); };
set(/(<link rel="canonical" href=")[^"]*(")/, SITE_URL);
set(/(<meta property="og:url" content=")[^"]*(")/, SITE_URL);
set(/(<meta property="og:image" content=")[^"]*(")/, SITE_URL + 'og.png');
set(/(<meta name="twitter:image" content=")[^"]*(")/, SITE_URL + 'og.png');
const m = headMeta();
set(/(<title>)[^<]*(<\/title>)/, m.title);
set(/(<meta name="description" content=")[^"]*(")/, m.description);
set(/(<meta property="og:title" content=")[^"]*(")/, m.ogTitle);
set(/(<meta property="og:description" content=")[^"]*(")/, m.ogDescription);
set(/(<noscript>)[\s\S]*?(<\/noscript>)/, '<p>' + m.noscript + '</p><p>' + m.noscriptLinks.map(([u, t]) => '<a href="' + u + '">' + t + '</a>').join(' ') + '</p>');
// the toggle sits in the page itself, so it shows before any script runs
set(/(<div class="views" id="views">)[\s\S]*?(<\/div>\n  <noscript>)/, tabsHtml());
html = html.replace(/\n<meta name="author" content="[^"]*">/, '');
if (m.author) html = html.replace(/(<meta name="description" content="[^"]*">)/, '$1\n<meta name="author" content="' + m.author + '">');
fs.writeFileSync(file, html);
console.log('index.html now points at ' + SITE_URL + '.');
