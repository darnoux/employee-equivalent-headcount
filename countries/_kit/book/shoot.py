# Shoot cards to PNG at 1200 wide, print the layout audit, keep only IHDR/IDAT/IEND chunks.
# usage: python3 shoot.py <root> <page.html>:<outname>:<1500|1200> ...
import sys, pathlib, struct, json
from playwright.sync_api import sync_playwright
root = pathlib.Path(sys.argv[1]).resolve()
outdir = root / 'png' / 'cards'
outdir.mkdir(parents=True, exist_ok=True)

def scrub(src, dst):
    d = open(src, 'rb').read(); assert d[:8] == b'\x89PNG\r\n\x1a\n'; i = 8; out = [d[:8]]
    while i < len(d):
        n, = struct.unpack('>I', d[i:i+4]); t = d[i+4:i+8]
        if t in (b'IHDR', b'IDAT', b'IEND'): out.append(d[i:i+12+n])
        i += 12 + n
    open(dst, 'wb').write(b''.join(out))

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for arg in sys.argv[2:]:
        page, name, h = arg.split(':'); h = int(h)
        pg = b.new_page(viewport={'width': 1200, 'height': h}, device_scale_factor=1)
        pg.on('pageerror', lambda e: print('pageerror:', e))
        pg.on('console', lambda m: print('console:', m.text) if m.type in ('error', 'warning') else None)
        pg.goto((root / page).as_uri() + f'?capture=1&h={h}')
        pg.wait_for_function('window.__ready===true', timeout=60000); pg.wait_for_timeout(300)
        a = pg.evaluate('({overlaps:window.__overlaps,small:window.__small,off:window.__off,dropped:window.__dropped||[],placeholders:window.__placeholders||0,noYband:window.__noYband||0,miss:window.__miss||[]})')
        print(f'{name}-{h}', json.dumps(a, ensure_ascii=False))
        raw = outdir / f'{name}-1200x{h}.raw.png'
        pg.screenshot(path=str(raw), clip={'x': 0, 'y': 0, 'width': 1200, 'height': h}); pg.close()
        scrub(raw, outdir / f'{name}-1200x{h}.png'); raw.unlink()
    b.close()
