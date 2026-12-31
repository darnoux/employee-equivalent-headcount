// Builds the page as one self-contained folder named eeh/, ready for any static host.
//   node scripts/build-docs.mjs /some/site/eeh
// web/ goes to the root of that folder. core/, schema/ and the method pages sit beside it, the country pages under
// countries/. web/paths.js is the only module with paths out of web/, so this script writes its own version of it.
// Options, all by environment variable:
//   EEH_DOCS_COUNTRIES     folder with the built country pages (index.html, charts/, country-winner/). Required.
//   EEH_DOCS_FOUNDER_SCAN  a result file to show as the real example. Without it the illustrative one is shown.
//   EEH_DOCS_SCRIPT        a script of the host to load at the end of the page, as its URL path.
//   EEH_DOCS_SCRIPT_FILE   the same script on disk. Its one injected style block is allowed by hash in the CSP.
//   EEH_DOCS_CSS           a style sheet of the host to load after book.css.
// Nothing here deploys.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { stripPng } from './lib/serve.mjs';
import { validate } from '../core/validate.js';
import { seal, check } from '../core/integrity.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env, COUNTRIES = env.EEH_DOCS_COUNTRIES;
if (!process.argv[2] || !COUNTRIES) { console.error('Usage: EEH_DOCS_COUNTRIES=<folder> node scripts/build-docs.mjs <site>/eeh'); process.exit(1); }
const DEST = path.resolve(process.argv[2]);
if (path.basename(DEST) !== 'eeh') throw new Error('The destination folder must be named eeh: ' + DEST);
fs.rmSync(DEST, { recursive: true, force: true });

const rd = p => fs.readFileSync(path.join(ROOT, p));
const put = (rel, data) => { const f = path.join(DEST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
function copyDir(from, to, filter = () => true) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const src = path.join(from, e.name), out = path.join(to, e.name);
    if (e.isDirectory()) copyDir(src, out, filter);
    else if (filter(e.name)) put(out, /\.png$/.test(e.name) ? stripPng(fs.readFileSync(src)) : fs.readFileSync(src));
  }
}

// ---------- files
copyDir(path.join(ROOT, 'web'), '.', n => !['README.md', 'index.html', 'paths.js', 'meta.js'].includes(n));
copyDir(path.join(ROOT, 'core'), 'core', n => /\.(js|json)$/.test(n));
put('schema/profile.schema.json', rd('schema/profile.schema.json'));
copyDir(path.join(ROOT, 'schema/examples'), 'schema/examples', n => n.endsWith('.json') && n !== 'david-real.json');
if (env.EEH_DOCS_FOUNDER_SCAN) {
  // an older scan can carry an older generator stamp. Restamp and reseal it, the counts stay as they are.
  const scan = JSON.parse(fs.readFileSync(env.EEH_DOCS_FOUNDER_SCAN, 'utf8')), schema = JSON.parse(rd('schema/profile.schema.json'));
  const { url } = JSON.parse(rd('schema/examples/solo-builder.json')).generator;
  scan.generator = { name: scan.generator.name, url, version: scan.generator.version };
  const sealed = seal(scan) || scan, ok = validate(schema, sealed);
  if (!ok.ok || !check(sealed)) throw new Error('The founder scan does not validate: ' + ok.errors.join(', '));
  put('schema/examples/david-real.json', JSON.stringify(sealed, null, 2));
}
copyDir(path.resolve(COUNTRIES), 'countries');
put('countries/data/countries-eeh.public.js', rd('countries/data/countries-eeh.public.js'));
put('paths.js', `// Written by scripts/build-docs.mjs: the paths of the single folder version.
export const PATHS = {
  params: './core/params.json',
  baselines: './core/baselines.json',
  referenceOrg: './core/reference-org.json',
  schema: './schema/profile.schema.json',
  founderScan: ${!!env.EEH_DOCS_FOUNDER_SCAN},
  example: src => './' + src,
  methodCompanies: 'docs/method.html',
  methodChart: 'docs/method-companies.html#well-known-companies',
  privacy: 'docs/privacy.html',
  countriesData: './countries/data/countries-eeh.public.js',
  countriesMethod: 'countries/',
  countryCard: iso3 => 'countries/country-winner/' + iso3 + '.html',
  countryCards: 'countries/country-winner/',
  quadrant: 'countries/charts/eeh-countries-2x2.png',
  slope: 'countries/charts/eeh-countries-slope.png'
};
export default PATHS;
`);
// modules read core/ through static imports too
for (const f of fs.readdirSync(DEST).filter(f => f.endsWith('.js'))) {
  const s = fs.readFileSync(path.join(DEST, f), 'utf8');
  put(f, s.replace(/(['"`])\.\.\/(core|schema)\//g, '$1./$2/'));
}

// ---------- index.html
let html = rd('web/index.html').toString('utf8').replace(/<!--[\s\S]*?-->/g, '')
  .replace('href="../docs/METHOD.md"', 'href="docs/method.html"').replace('href="../countries/method.html"', 'href="countries/"');
if (env.EEH_DOCS_CSS) { put('host.css', fs.readFileSync(env.EEH_DOCS_CSS)); html = html.replace('</head>', '<link rel="stylesheet" href="host.css">\n</head>'); }
if (env.EEH_DOCS_SCRIPT) {
  const m = fs.readFileSync(env.EEH_DOCS_SCRIPT_FILE, 'utf8').match(/var css = (\[[\s\S]*?\])\.join\(''\);/);
  if (!m) throw new Error('The host script changed shape: no css block to hash');
  const hash = "'sha256-" + crypto.createHash('sha256').update(vm.runInNewContext(m[1]).join(''), 'utf8').digest('base64') + "'";
  html = html.replace("default-src 'self';", "default-src 'self'; style-src 'self' " + hash + ';');
  // the script moves this empty block down, never the page
  html = html.replace('</body>', '<div data-book-push hidden></div>\n<script src="' + env.EEH_DOCS_SCRIPT + '" defer></script>\n</body>');
}
put('index.html', html);

// ---------- the method and privacy notes as small HTML pages
const PAGES = [['docs/METHOD.md', 'method.html', 'Method'], ['docs/METHOD-companies.md', 'method-companies.html', 'Company method'], ['docs/PRIVACY.md', 'privacy.html', 'Privacy']];
const REPO = 'https://github.com/darnoux/employee-equivalent-headcount/blob/main/';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = s => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-');
function link(u) {
  if (/^(https:\/\/|#)/.test(u)) return u;
  const [p, hash] = u.split('#'), page = PAGES.find(x => path.basename(x[0]) === path.basename(p));
  return (page ? page[1] : REPO + path.posix.normalize('docs/' + p)) + (hash ? '#' + hash : '');
}
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => '<a href="' + link(u) + '">' + t + '</a>')
    .replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,])/g, '$1<a href="$2">$2</a>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + esc(codes[+i]) + '</code>');
}
function md2html(md) {
  const out = [], lines = md.replace(/\r|<!--[\s\S]*?-->/g, '').split('\n'), para = [];
  const flush = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para.length = 0; } };
  const LI = /^\s*([-*]|\d+\.)\s+/;
  let i = 0;
  while (i < lines.length) {
    const l = lines[i], hm = l.match(/^(#{1,4})\s+(.*)$/);
    if (/^```/.test(l)) { flush(); const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push('<pre tabindex="0"><code>' + esc(buf.join('\n')) + '</code></pre>'); } else if (hm) {
      flush(); out.push(`<h${hm[1].length} id="${slug(hm[2])}">${inline(hm[2])}</h${hm[1].length}>`); i++;
    } else if (/^\|/.test(l)) {
      flush(); const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()), body = rows.filter((r, k) => k !== 1);
      out.push('<div class="tbl" tabindex="0"><table><thead><tr>' + cells(body[0]).map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
        body.slice(1).map(r => '<tr>' + cells(r).map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
    } else if (LI.test(l)) {
      flush(); const tag = /^\s*\d+\./.test(l) ? 'ol' : 'ul', items = [];
      while (i < lines.length && (LI.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (LI.test(lines[i])) items.push(lines[i].replace(LI, '')); else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push(`<${tag}>` + items.map(t => '<li>' + inline(t) + '</li>').join('') + `</${tag}>`);
    } else { if (l.trim()) para.push(l.trim()); else flush(); i++; }
  }
  flush();
  return out.join('\n');
}
put('docs/doc.css', `@font-face{font-family:"Young Serif";src:url(../fonts/young-serif.woff2) format("woff2")}
@font-face{font-family:"Space Grotesk";src:url(../fonts/space-grotesk.woff2) format("woff2")}
@font-face{font-family:"Geist Mono";src:url(../fonts/geist-mono.woff2) format("woff2")}
*{box-sizing:border-box}
body{margin:0;background:#FBF8F2;color:#141210;font:18px/1.6 "Space Grotesk",system-ui,sans-serif;overflow-wrap:break-word}
main{max-width:760px;margin:0 auto;padding:48px 24px 64px}
h1,h2,h3,h4{font-family:"Young Serif",Georgia,serif;font-weight:400;line-height:1.2;font-variant-numeric:lining-nums}
h1{font-size:40px;margin:0 0 24px}h2{font-size:28px;margin:48px 0 16px}h3{font-size:22px;margin:32px 0 8px}
a{color:#1C2B6B}a:hover{color:#B8125E}
code{font:16px "Geist Mono",ui-monospace,monospace;background:#F4EFE6;padding:0 4px;overflow-wrap:anywhere}
pre{background:#F4EFE6;padding:16px;overflow-x:auto}pre code{padding:0;overflow-wrap:normal}
.tbl{overflow-x:auto;margin:16px 0}table{border-collapse:collapse;font-size:16px;min-width:100%}
th,td{border-bottom:1.5px solid #CFC6B6;padding:8px;text-align:left;vertical-align:top}
.back{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
@media (max-width:640px){main{padding:24px 16px 48px}h1{font-size:32px}}
`);
const SITE_URL = html.match(/rel="canonical" href="([^"]+)"/)[1];
for (const [file, out, title] of PAGES) {
  put('docs/' + out, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>Employee Equivalent Headcount · ${title}</title>
<link rel="canonical" href="${SITE_URL}docs/${out}">
<link rel="stylesheet" href="doc.css">
</head>
<body><main><a class="back" href="../">Back to the page</a>
${md2html(rd(file).toString('utf8'))}
</main></body>
</html>
`);
}

// ---------- checks: every local link and path resolves inside the folder, no path climbs out, no path of this machine
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(DEST), bad = [];
const has = p => { const f = path.resolve(DEST, p.replace(/[?#].*$/, '')); return f.startsWith(DEST) && fs.existsSync(f.endsWith('eeh') || fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f); };
for (const f of files.filter(f => /\.(js|html|css)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8'), rel = path.relative(DEST, f);
  if (/\/Users\/|\/private\/tmp|\/home\//.test(s)) bad.push('local path in ' + rel);
  if (!rel.includes(path.sep) && f.endsWith('.js') && /['"`]\.\.\//.test(s.replace(/^\s*\/\/.*$/gm, ''))) bad.push('path climbs out in ' + rel);
}
for (const f of ['index.html', ...PAGES.map(p => 'docs/' + p[1])]) {
  const s = fs.readFileSync(path.join(DEST, f), 'utf8');
  for (const m of s.matchAll(/(?:href|src)="(?!https?:|data:|#|\/|\?)([^"]+)"/g)) if (!has(path.posix.join(path.posix.dirname(f), m[1]))) bad.push(f + ' links to a missing file: ' + m[1]);
}
const { PATHS } = await import(path.join(DEST, 'paths.js'));
for (const [k, v] of Object.entries(PATHS)) {
  const p = k === 'countryCard' ? v('USA') : k === 'example' ? v('schema/examples/solo-builder.json') : v;
  if (typeof p === 'string' && !has(p)) bad.push('paths.js ' + k + ' is missing: ' + p);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('Built ' + files.length + ' files into ' + DEST);
