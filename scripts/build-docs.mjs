// Builds the static site for docs.heyarnoux.com/eeh/ from web/, core/, schema/ and docs/.
//   npm run build:docs                  writes ../docs-heyarnoux-deploy/eeh/ (next to this repository)
//   EEH_DOCS_DEST=/some/dir npm run build:docs
// The page under /eeh/ is one folder: web/ at its root, core/ and schema/ beside it, the method and privacy notes as
// small HTML pages under docs/. Every "../core/" style path is rewritten to "./core/". The shared GTM OS book banner
// (/assets/book-banner.js on the docs site) is included. Its one injected style block is allowed by hash in the CSP.
// Nothing here deploys. The docs site has its own deploy script.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { stripPng } from './lib/serve.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.resolve(process.env.EEH_DOCS_SITE || path.join(ROOT, '..', 'docs-heyarnoux-deploy'));
const DEST = path.resolve(process.env.EEH_DOCS_DEST || path.join(SITE, 'eeh'));
const BANNER = path.join(SITE, 'assets', 'book-banner.js');
const BANNER_SRC = '/assets/book-banner.js';

if (path.basename(DEST) !== 'eeh') throw new Error('The destination folder must be named eeh: ' + DEST);
fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });

const rd = p => fs.readFileSync(path.join(ROOT, p));
const put = (rel, data) => { const f = path.join(DEST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };

// Paths the page reads relative to /web/ that move one level down under /eeh/.
function rewrite(src) {
  return src
    .replace(/(['"`])\.\.\/(core|schema)\//g, '$1./$2/')
    .replace(/getJSON\('\.\.\/' \+ ex\.src\)/g, "getJSON('./' + ex.src)")
    .replace(/methodLocal: '\.\.\/docs\/METHOD\.md'/, "methodLocal: './docs/method.html'")
    .replace(/privacyLocal: '\.\.\/docs\/PRIVACY\.md'/, "privacyLocal: './docs/privacy.html'");
}

// The served page carries no author name in its comments. Only whole comment lines change, code and strings stay.
function anonComments(src) {
  return src.split('\n').map(l => (/^\s*(\/\/|\/\*|\*)/.test(l)
    ? l.replace(/,? by David Arnoux(,| ·) heyarnoux\.com/g, '').replace(/David Arnoux/g, 'the author').replace(/David’s|David's/g, 'the author’s')
    : l)).join('\n');
}

// ---------- web/ at the root of /eeh/
const SKIP_WEB = new Set(['README.md', 'index.html']);
const SKIP_IMG = new Set(['david-arnoux.png']); // only drawn with BRAND.showAuthor, which stays false here
function copyDir(from, to, filter = () => true) {
  for (const e of fs.readdirSync(path.join(ROOT, from), { withFileTypes: true })) {
    const rel = path.join(from, e.name), out = path.join(to, e.name);
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory()) copyDir(rel, out, filter);
    else if (filter(rel, e.name)) {
      let data = rd(rel);
      if (/\.(js|mjs)$/.test(e.name)) data = Buffer.from(rewrite(data.toString('utf8')));
      if (/\.(js|mjs|css)$/.test(e.name)) data = Buffer.from(anonComments(data.toString('utf8')));
      if (/\.png$/.test(e.name)) data = stripPng(data);
      put(out, data);
    }
  }
}
copyDir('web', '.', (rel, name) => !(path.dirname(rel) === 'web' && SKIP_WEB.has(name)) && !(SKIP_IMG.has(name)));
copyDir('core', 'core', (rel, name) => /\.(js|json)$/.test(name));
put('schema/profile.schema.json', rd('schema/profile.schema.json'));
for (const f of fs.readdirSync(path.join(ROOT, 'schema', 'examples'))) if (f.endsWith('.json')) put('schema/examples/' + f, rd('schema/examples/' + f));

// ---------- the book banner: hash its injected style block for the CSP
let styleHash = null;
if (fs.existsSync(BANNER)) {
  const src = fs.readFileSync(BANNER, 'utf8');
  const m = src.match(/var css = (\[[\s\S]*?\])\.join\(''\);/);
  if (!m) throw new Error('book-banner.js changed shape: could not find its css block to hash');
  const css = vm.runInNewContext(m[1]).join('');
  styleHash = "'sha256-" + crypto.createHash('sha256').update(css, 'utf8').digest('base64') + "'";
} else console.warn('No ' + BANNER + ', building without the book banner.');

// ---------- index.html
let html = rd('web/index.html').toString('utf8');
const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
if (!csp) throw new Error('index.html has no CSP meta tag');
if (styleHash) {
  const policy = csp[1].replace(/default-src 'self';/, "default-src 'self'; style-src 'self' " + styleHash + ';');
  html = html.replace(csp[0], '<meta http-equiv="Content-Security-Policy" content="' + policy + '">');
  html = html.replace('</body>', '<script src="' + BANNER_SRC + '" defer></script>\n</body>');
}
html = html.replace(/<!--[\s\S]*?-->/g, '');
put('index.html', html);

// ---------- docs: METHOD.md and PRIVACY.md as small HTML pages
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
      if (/^https:\/\//.test(u)) return '<a href="' + u + '" rel="noopener noreferrer">' + t + '</a>';
      const local = { 'METHOD.md': 'method.html', 'PRIVACY.md': 'privacy.html', 'docs/METHOD.md': 'method.html', 'docs/PRIVACY.md': 'privacy.html' }[u];
      return local ? '<a href="' + local + '">' + t + '</a>' : t;
    })
    .replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,])/g, '$1<a href="$2" rel="noopener noreferrer">$2</a>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + esc(codes[+i]) + '</code>');
}
function md2html(md) {
  const out = [], lines = md.replace(/\r/g, '').split('\n');
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para.length = 0; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { flush(); const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>'); continue; }
    const hm = l.match(/^(#{1,4})\s+(.*)$/);
    if (hm) { flush(); out.push('<h' + hm[1].length + '>' + inline(hm[2]) + '</h' + hm[1].length + '>'); i++; continue; }
    if (/^\|/.test(l)) {
      flush(); const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const body = rows.filter((r, k) => k !== 1 || !/^\|[\s:|-]+\|$/.test(r));
      out.push('<div class="tbl"><table><thead><tr>' + cells(body[0]).map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
        body.slice(1).map(r => '<tr>' + cells(r).map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      flush(); const ordered = /^\s*\d+\./.test(l), items = [];
      while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push('<' + (ordered ? 'ol' : 'ul') + '>' + items.map(t => '<li>' + inline(t) + '</li>').join('') + '</' + (ordered ? 'ol' : 'ul') + '>');
      continue;
    }
    if (!l.trim()) { flush(); i++; continue; }
    para.push(l.trim()); i++;
  }
  flush();
  return out.join('\n');
}
const DOC_CSS = `@font-face{font-family:"Young Serif";src:url(../fonts/young-serif.woff2) format("woff2")}
@font-face{font-family:"Space Grotesk";src:url(../fonts/space-grotesk.woff2) format("woff2")}
@font-face{font-family:"Geist Mono";src:url(../fonts/geist-mono.woff2) format("woff2")}
*{box-sizing:border-box}
body{margin:0;background:#FBF8F2;color:#141210;font:18px/1.6 "Space Grotesk",system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:48px 24px 64px}
h1,h2,h3{font-family:"Young Serif",Georgia,serif;font-weight:400;line-height:1.2}
h1{font-size:40px;margin:0 0 24px}h2{font-size:28px;margin:48px 0 16px}h3{font-size:22px;margin:32px 0 8px}
a{color:#1C2B6B}a:hover{color:#B8125E}
code{font:16px "Geist Mono",ui-monospace,monospace;background:#F4EFE6;padding:0 4px}
pre{background:#F4EFE6;padding:16px;overflow-x:auto}pre code{padding:0}
.tbl{overflow-x:auto;margin:16px 0}table{border-collapse:collapse;font-size:16px;min-width:100%}
th,td{border-bottom:1.5px solid #CFC6B6;padding:8px;text-align:left;vertical-align:top}
.back{display:inline-flex;align-items:center;min-height:44px;font:500 16px "Geist Mono",monospace}
@media (max-width:640px){main{padding:24px 16px 48px}h1{font-size:32px}}`;
put('docs/doc.css', DOC_CSS);
for (const [file, out, title] of [['docs/METHOD.md', 'docs/method.html', 'Method'], ['docs/PRIVACY.md', 'docs/privacy.html', 'Privacy']]) {
  const body = md2html(rd(file).toString('utf8'));
  put(out, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>Employee Equivalent Headcount · ${title}</title>
<link rel="canonical" href="https://docs.heyarnoux.com/eeh/docs/${path.basename(out)}">
<link rel="stylesheet" href="doc.css">
</head>
<body><main><a class="back" href="../">Back to the calculator</a>
${body}
</main></body>
</html>
`);
}

// ---------- checks on the built folder: no path climbs out of /eeh/, no local paths, nothing left that points at /web/
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(DEST);
for (const f of files.filter(f => /\.(js|html|css)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8');
  const code = s.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  if (/(['"`(])\.\.\/(core|schema|docs|web)\//.test(code)) throw new Error('path climbs out of /eeh/ in ' + path.relative(DEST, f));
  if (/\/Users\/|\/private\/tmp/.test(s)) throw new Error('local path in ' + path.relative(DEST, f));
}
console.log('Built ' + files.length + ' files into ' + DEST + (styleHash ? ', book banner on (style ' + styleHash + ')' : ', no book banner'));
