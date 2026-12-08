# Packs prop renders into fx/props/<key>.webp (variants in a row: coast, desert, arctic, or one 'sea') and <key>_t.webp turrets
import sys, os, json
from PIL import Image
src = sys.argv[1]; dst = os.path.join(os.path.dirname(__file__), '../../fx/props'); os.makedirs(dst, exist_ok=True)
meta = json.load(open(os.path.join(src, 'props.json'))); out = {}
for k, m in meta.items():
    vs = [v for v in ('coast', 'desert', 'arctic') if os.path.exists(os.path.join(src, f'{k}_{v}.png'))] or ['sea']
    for suf in ('', '_t'):
        fs = [os.path.join(src, f'{k}_{v}{suf}.png') for v in vs]
        if not all(os.path.exists(f) for f in fs): continue
        im = [Image.open(f).convert('RGBA') for f in fs]; S = im[0].width; sh = Image.new('RGBA', (S * len(im), S))
        for i, f in enumerate(im): sh.paste(f, (i * S, 0))
        sh.save(os.path.join(dst, k + suf + '.webp'), quality=90, method=6)
    out[k] = {'n': len(vs), **({'turret': m['turret']} if 'turret' in m else {})}
json.dump(out, open(os.path.join(dst, 'props.json'), 'w')); print('packed props', list(out))
