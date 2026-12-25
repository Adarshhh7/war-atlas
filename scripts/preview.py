"""Builds a private preview with few files: photos are packed by the first character of their name."""
import base64, collections, json, os, re, shutil, sys
out = sys.argv[1]; shutil.rmtree(out, ignore_errors=True)
for d in ('css', 'js', 'data', 'vendor', 'tex'): shutil.copytree(d, f'{out}/{d}')
packs = collections.defaultdict(dict)
for f in os.listdir('img'): packs[f[0]][f] = f"data:image/{'png' if f.endswith('png') else 'jpeg'};base64," + base64.b64encode(open('img/' + f, 'rb').read()).decode()
os.mkdir(out + '/img')
for k, v in packs.items(): json.dump(v, open(f'{out}/img/pack-{k}.json', 'w'))
js = """const packs = {}, get = k => packs[k] ??= fetch(`img/pack-${k}.json`).then(r => r.json());
const swap = () => document.querySelectorAll('img[src^="img/"]').forEach(async i => { const n = i.getAttribute('src').slice(4); i.removeAttribute('src'); i.src = (await get(n[0]))[n]; });
const seen = new MutationObserver(swap); seen.observe(document.body, { childList: true, subtree: true }); swap();"""
open(out + '/js/photos.js', 'w').write(js)
h = open('index.html').read().replace('<script type="module"', '<script src="js/photos.js"></script><script type="module"'); open(out + '/index.html', 'w').write(h)
