# Shoot cards to PNG at 1200 wide, print the layout audit, keep only IHDR/IDAT/IEND chunks.
# usage: python3 shoot.py <root> [--plain] [--scale 2] [--out2x DIR] [--outdir png/sub] [--pages list.txt] <page.html>:<outname>:<1500|1200>[:<2x filename>] ...
# --scale N also writes a real high resolution set (rendered at device_scale_factor=N, never upscaled)
# to --out2x (default png/winner), named <2x filename> or <outname>-<1200N>x<hN>.png.
import sys, pathlib, struct, json
from playwright.sync_api import sync_playwright
args = sys.argv[1:]; scale = 1; out2x = None; out1x = None
# --plain: no house footer and no photo, the method row points at the repository (kit.js reads ?plain=1)
plain = '--plain' in args; args = [a for a in args if a != '--plain']
while '--outdir' in args: i = args.index('--outdir'); out1x = args[i+1]; del args[i:i+2]
while '--pages' in args:
    i = args.index('--pages'); lst = args[i+1]; del args[i:i+2]; args += [l.strip() for l in open(lst) if l.strip()]
while '--scale' in args: i = args.index('--scale'); scale = int(args[i+1]); del args[i:i+2]
while '--out2x' in args: i = args.index('--out2x'); out2x = pathlib.Path(args[i+1]).expanduser(); del args[i:i+2]
root = pathlib.Path(args[0]).resolve()
outdir = root / (out1x or 'png/winner')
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
    jobs = []
    for arg in args[1:]:
        bits = arg.split(':'); page, name, h = bits[:3]; h = int(h)
        jobs.append((page, name, h, 1, outdir / f'{name}-1200x{h}.png'))
        if scale > 1:
            d = out2x or outdir; d.mkdir(parents=True, exist_ok=True)
            jobs.append((page, name, h, scale, d / (bits[3] if len(bits) > 3 else f'{name}-{1200*scale}x{h*scale}.png')))
    for page, name, h, sf, dst in jobs:
        pg = b.new_page(viewport={'width': 1200, 'height': h}, device_scale_factor=sf)
        pg.on('pageerror', lambda e: print('pageerror:', e))
        pg.on('console', lambda m: print('console:', m.text) if m.type in ('error', 'warning') else None)
        pg.goto((root / page).as_uri() + f'?capture=1&h={h}' + ('&plain=1' if plain else ''))
        pg.wait_for_function('window.__ready===true', timeout=60000); pg.wait_for_timeout(300)
        a = pg.evaluate('({overlaps:window.__overlaps,small:window.__small,off:window.__off,dropped:window.__dropped||[],placeholders:window.__placeholders||0,noYband:window.__noYband||0,miss:window.__miss||[]})')
        print(f'{name}-{h}@{sf}x', json.dumps(a, ensure_ascii=False))
        raw = dst.with_suffix('.raw.png')
        pg.screenshot(path=str(raw), clip={'x': 0, 'y': 0, 'width': 1200, 'height': h}); pg.close()
        scrub(raw, dst); raw.unlink()
    b.close()
