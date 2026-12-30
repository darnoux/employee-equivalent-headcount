# Copy sweep over the rendered text of every generated page (cards render in Chrome, the method page as body text).
# Fails on any hit. Text inside <code> on the method page (scenario identifiers such as CN_a_floor) is excluded.
# usage: python3 sweep.py <root>
import sys, re, pathlib, json
from playwright.sync_api import sync_playwright
root = pathlib.Path(sys.argv[1]).resolve()
data = json.load(open(root / 'data' / 'countries-eeh.json'))
CLAIMS = {c['id']: c['text'] for c in data['claims']}
ALLOWED_EVERY = [CLAIMS[i] for i in range(9, 17) if i in CLAIMS]  # claims 9 to 16 may say "every scenario"

pages = ['ranking/card.html', 'ranking-per-worker/card.html', 'quadrant/card.html', 'method.html', 'country/index.html'] + \
        sorted(str(p.relative_to(root)) for p in (root / 'country').glob('[A-Z][A-Z][A-Z].html'))

BANNED_WORDS = ['seats', 'hire a tool', 'hire an agent', 'hire software', 'delve', 'dive into', 'tapestry', 'safeguard', 'resonates', 'bustling',
  'shift', 'navigating', 'landscape', 'testament', 'in the world of', 'realm', 'embark', 'virtuoso', 'symphony', 'debunk', 'game-changer', 'game changer',
  'game-changing', 'harness', 'strides', 'supercharge', 'trailblazing', 'unleash', 'unlock', 'yield', 'seamless', 'pave the way', 'push the boundaries',
  'a gateway to', "it's important to note", 'it is worth noting', 'remember that', 'in summary', 'in conclusion', 'fast-paced', 'making waves', 'rapidly evolving',
  'basically', 'clearly', 'interestingly', "here's the thing", "that's the shift", 'buckle up', "let's take a look", 'join me']
METHOD_BANNED = ['validated', 'unbiased', 'transfer tested', 'transfer-tested', 'independent routes', 'every run', 'always', 'could place anywhere from',
  'anywhere from', 'during 2026', 'in 2026 ai did', 'hours saved in 2026', 'middle estimate', 'the one measured number', "the fed's 3.6m", 'readings agree',
  'jobs replaced', 'workers displaced', ' bound', 'floor', 'at most']
CUT = ['same five lead', 'fourth and the us fifth', '1.5 per 100', 'stays first of the 24 even', 'four times the next of the 24 in every',
  "middle of china's range", 'i read them as level', 'about 3% of the total', '27 million ai employees', '43% of that autonomous', '43% of the 36', '385,000 autonomous',
  'the us has 385,000', 'china has 200,000']
ANTI = [r"\bnot just\b", r"\b(isn'?t|is not|aren'?t|are not)\b[^.]*,\s*(it'?s|it is|they'?re)\b", r"\bit'?s not\b", r"\bdoesn'?t\b[^.]*,\s*it\b",
  r"\b(isn'?t|is not)\b[^.]*\.\s*(it'?s|it is)\b", r"\bnot\b[^.,]*,\s*but\b", r",\s*not (a|an|the)\b"]

def hits_for(txt):
    hits = []
    low = txt.lower()
    for name, s in [('em dash', '\u2014'), ('en dash', '\u2013'), ('comma and', ', and'), ('spaced hyphen', ' - ')]:
        for m in re.finditer(re.escape(s), txt): hits.append((name, txt[max(0, m.start()-50):m.end()+50]))
    for w in BANNED_WORDS:
        for m in re.finditer(r'(?<![a-z])' + re.escape(w), low): hits.append(('banned ' + w, txt[max(0, m.start()-50):m.end()+50]))
    for w in METHOD_BANNED + CUT:
        for m in re.finditer(re.escape(w), low): hits.append(('section 8 ' + w, txt[max(0, m.start()-50):m.end()+50]))
    # "at least" only inside an allowed claim; "every scenario" only inside claims 9 to 16
    scrub = re.sub(r'\s+', ' ', txt)
    for t in ALLOWED_EVERY: scrub = scrub.replace(re.sub(r'\s+', ' ', t), '')
    for w in ['every scenario', 'at least', 'measured']:
        for m in re.finditer(w, scrub.lower()): hits.append(('restricted ' + w, scrub[max(0, m.start()-60):m.end()+60]))
    # prose colons (times, ratios and URLs excepted)
    for m in re.finditer(r'(?<!https)(?<!http)(?<!\d):(?!\d|//)', txt): hits.append(('colon', txt[max(0, m.start()-50):m.end()+50]))
    for line in re.split(r'(?<=[.!?])\s+|\n', txt):
        for a in ANTI:
            if re.search(a, line, re.I): hits.append(('antithesis?', line[:200]))
        if re.search(r'\btick\b', line, re.I) and re.search(r'\bestimate\b', line, re.I) and 'range' in line.lower(): hits.append(('tick called estimate?', line[:200]))
    return hits

tot = 0; report = {}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for pg_ in pages:
        pg = b.new_page(viewport={'width': 1200, 'height': 1500})
        pg.goto((root / pg_).as_uri() + ('?capture=1' if 'card' in pg_ or pg_.startswith('country/') and 'index' not in pg_ else ''))
        if pg_.endswith('card.html') or (pg_.startswith('country/') and 'index' not in pg_):
            pg.wait_for_function('window.__ready===true', timeout=60000)
            txt = pg.evaluate('window.__text')
            txt += '\n' + pg.evaluate('document.title')
        else:
            txt = pg.evaluate("(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('code,pre').forEach(e=>e.textContent='ID');c.querySelectorAll('details').forEach(d=>d.setAttribute('open',''));return c.innerText+'\\n'+document.title})()")
        h = hits_for(txt); report[pg_] = h; tot += len(h)
        pg.close()
    b.close()
for k, v in report.items():
    if v:
        print(k, len(v))
        for x in v: print('   ', x[0], '|', x[1].replace('\n', ' | '))
print('PAGES', len(pages), 'TOTAL HITS', tot)
