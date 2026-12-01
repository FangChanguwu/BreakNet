"""Vendor only rule-used Twemoji SVGs into a same-origin sprite (CC-BY 4.0)."""
import concurrent.futures, json, re, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
RULES=Path('/data/breaknet/Break-Bot-v1/break_bot/plugins/bot/rngdle/assets/rules.json')
OUT=ROOT/'src/views/game/emoji'
OUT.mkdir(exist_ok=True)
emojis=sorted({b['emoji'] for b in json.loads(RULES.read_text())['badges']})
family='👨\u200d👩\u200d👧\u200d👦'
pair='👯\u200d♀️'
def parts(s):
    if s==family+'👯':return [family,'👯']
    if s==pair+'👯':return [pair,'👯']
    if s in ['➖➖','➖➖➖','➖➖➖➖','💰💰','💰💰💰','🖼️🖼️','🖼️🖼️🖼️','🦘🦘']:
        return re.findall('[^\ufe0f]\ufe0f?',s)
    return [s]
def code(s):
    # Twemoji retains FE0F inside ZWJ filenames, drops it otherwise.
    if '\u200d' not in s:s=s.replace('\ufe0f','')
    return '-'.join(format(ord(c),'x') for c in s)
def fetch(c):
    u=f'https://raw.githubusercontent.com/jdecked/twemoji/v16.0.1/assets/svg/{c}.svg'
    data=urllib.request.urlopen(u,timeout=30).read().decode()
    assert '<svg' in data and '<script' not in data
    return c,re.sub(r'^<svg[^>]*>|</svg>$','',data)
components={code(p) for e in emojis for p in parts(e)}
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:svg=dict(pool.map(fetch,sorted(components)))
mapping={e:'e'+str(i) for i,e in enumerate(emojis)}
chunks=['<svg xmlns="http://www.w3.org/2000/svg">']
for e,id in mapping.items():
    ps=parts(e)
    chunks.append(f'<symbol id="{id}" viewBox="0 0 {36*len(ps)} 36">')
    for i,p in enumerate(ps):chunks.append(f'<svg x="{36*i}" width="36" height="36" viewBox="0 0 36 36">{svg[code(p)]}</svg>')
    chunks.append('</symbol>')
chunks.append('<symbol id="fallback" viewBox="0 0 36 36"><path fill="#e6a342" d="m18 2 5 10 11 2-8 8 2 12-10-6-10 6 2-12-8-8 11-2z"/></symbol></svg>')
(OUT/'rngdle-emoji-v3.svg').write_text(''.join(chunks))
(OUT/'map.json').write_text(json.dumps(mapping,ensure_ascii=False))
license=urllib.request.urlopen('https://raw.githubusercontent.com/jdecked/twemoji/v16.0.1/LICENSE-GRAPHICS',timeout=30).read()
(OUT/'LICENSE-GRAPHICS.txt').write_bytes(b'Twemoji graphics by Twitter, Inc and other contributors. https://github.com/jdecked/twemoji/tree/v16.0.1\nModifications: combined rule-used graphics into SVG symbols.\n\n'+license)
assert len(mapping)==len(emojis)
print(f'{len(emojis)} emoji sequences / {len(components)} source graphics; {len((OUT/"rngdle-emoji-v3.svg").read_bytes())} bytes')
