# Packs the tree renders into fx/trees/<set>.webp (6 variants in a row)
import sys, os
from PIL import Image
src = sys.argv[1]; dst = os.path.join(os.path.dirname(__file__), '../../fx/trees'); os.makedirs(dst, exist_ok=True)
for k in ('broad', 'dry', 'pine'):
    fr = [Image.open(os.path.join(src, f'{k}_{i}.png')).convert('RGBA') for i in range(6)]
    S = fr[0].width; sh = Image.new('RGBA', (S * 6, S))
    for i, f in enumerate(fr): sh.paste(f, (i * S, 0))
    sh.save(os.path.join(dst, k + '.webp'), quality=88, method=6)
print('packed trees')
