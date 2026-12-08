# Packs the Cycles renders into game sheets: fx/jets/<key>.webp (7 bank frames in a row) and <key>_hero.webp (24-frame turntable, 6x4)
import sys, os, json, glob
from PIL import Image
src = sys.argv[1]; dst = os.path.join(os.path.dirname(__file__), '../../fx/jets'); os.makedirs(dst, exist_ok=True)
meta = json.load(open(os.path.join(src, 'jets.json')))
for k in meta:
    fr = [Image.open(os.path.join(src, f'{k}_b{i}.png')).convert('RGBA') for i in range(7)]
    S = fr[0].width; sheet = Image.new('RGBA', (S * 7, S))
    for i, f in enumerate(fr): sheet.paste(f, (i * S, 0))
    sheet.save(os.path.join(dst, k + '.webp'), quality=90, method=6)
    hs = sorted(glob.glob(os.path.join(src, f'{k}_h*.png')))
    if len(hs) == 24:
        H = Image.open(hs[0]).width; g = Image.new('RGBA', (H * 6, H * 4))
        for i, h in enumerate(hs): g.paste(Image.open(h).convert('RGBA'), ((i % 6) * H, (i // 6) * H))
        g.save(os.path.join(dst, k + '_hero.webp'), quality=88, method=6); meta[k]['hero'] = 1
json.dump(meta, open(os.path.join(dst, 'jets.json'), 'w'))
print('packed', list(meta))
