// Tiny static file server for the build scripts (og image, docs build checks). Binds to 127.0.0.1 on a free port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.md': 'text/plain; charset=utf-8' };

/** serve(dir) -> Promise<{ url, close }>. Paths outside dir are refused. */
export function serve(dir) {
  const root = path.resolve(dir);
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.resolve(root, '.' + p);
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + srv.address().port, close: () => new Promise(r => srv.close(r)) })));
}

/** Keep only the PNG chunks needed to draw the image (IHDR, PLTE, tRNS, IDAT, IEND). Drops text, time, colour profile and EXIF chunks. */
export function stripPng(buf) {
  const sig = buf.subarray(0, 8);
  if (sig.toString('hex') !== '89504e470d0a1a0a') throw new Error('not a PNG');
  const keep = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);
  const out = [sig];
  for (let i = 8; i < buf.length;) {
    const n = buf.readUInt32BE(i), t = buf.toString('latin1', i + 4, i + 8);
    if (keep.has(t)) out.push(buf.subarray(i, i + 12 + n));
    i += 12 + n;
  }
  return Buffer.concat(out);
}

/** Playwright from the project, or from EEH_PLAYWRIGHT (a path to an installed playwright package). null when neither exists. */
export async function loadPlaywright() {
  const tries = [process.env.EEH_PLAYWRIGHT, 'playwright'].filter(Boolean);
  for (const t of tries) {
    try { const m = await import(t.startsWith('/') ? path.join(t, 'index.mjs') : t); return m.chromium ? m : m.default; } catch { /* next */ }
  }
  return null;
}
