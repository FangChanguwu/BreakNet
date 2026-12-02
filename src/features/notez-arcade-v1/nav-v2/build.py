"""Rebuild this static-only hotfix using the existing Notez feature's serving artifacts."""
from pathlib import Path
from patch_host import patch

ROOT = Path(__file__).resolve().parent
OLD_HOST, HOST = 'NotezIdleView-arcade-v1.js', 'NotezIdleView-arcade-nav-v2.js'
OLD_ENTRY, ENTRY = 'index-notez-arcade-v1.js', 'index-notez-arcade-nav-v2.js'
BAG = 'notez-arcade-v1'


def one(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f'Unexpected number of references to {old!r}')
    return source.replace(old, new, 1)


def build(before=ROOT/'before', out=ROOT/'site'):
    ad = out/'assets'; ad.mkdir(exist_ok=True, parents=True)
    old = (before/'assets'/OLD_HOST).read_bytes().decode('utf8')
    host = patch(old)
    if host == old: raise ValueError('Patch did not change the host')
    (ad/HOST).write_bytes(one(host.encode('utf8'),b'./notez-arcade-v1/bag.js',b'./notez-arcade-v1/bag-floor-v2.js'))
    old_bag = before/'assets'/BAG; bag = ad/BAG; bag.mkdir(exist_ok=True)
    (bag/'bag-floor-v2.js').write_bytes(one((old_bag/'bag.js').read_bytes(), b"new URL('./bag.css',import.meta.url)", b"new URL('./bag-floor-v2.css',import.meta.url)"))
    (bag/'bag-floor-v2.css').write_bytes((old_bag/'bag.css').read_bytes().rstrip()+b'\n'+(ROOT/'open-floor.css').read_bytes())
    loader = (before/'assets'/OLD_ENTRY).read_bytes()
    (ad/ENTRY).write_bytes(one(loader, OLD_HOST.encode(), HOST.encode()))
    html = (before/'index.html').read_bytes()
    (out/'index.html').write_bytes(one(one(html, OLD_HOST.encode(), HOST.encode()), OLD_ENTRY.encode(), ENTRY.encode()))


if __name__ == '__main__': build()
