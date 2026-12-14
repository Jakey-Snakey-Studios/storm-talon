# Repaints the Void Ace warship hulls in Storm Talon's military colours (The Sky Fleet, 0.19.0) by recolouring the base-colour
# texture inside each GLB; geometry, normal and metal/roughness maps are untouched. Reads the Meshy originals from the Game Assets
# library and writes models/warships/<name>.glb. Usage (from the game folder): python src/tools/repaint_warships.py
#   pircarrier -> EDS Valiant: rust orange becomes navy grey (flying aircraft carrier)
#   requiem    -> Requiem: crimson becomes gunmetal, a little of the red kept as command stripes
#   ashwar     -> Project Ash: black carapace kept, the ember glow turns Hive violet (Earth grew it from Hive wrecks)
import io, json, struct, pathlib, colorsys
import numpy as np
from PIL import Image

SRC = pathlib.Path.home() / 'Downloads/Game Assets/Meshy/Void Ace'
OUT = pathlib.Path(__file__).resolve().parents[2] / 'models/warships'

def rgb_to_hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(-1); mn = a.min(-1); d = mx - mn
    h = np.zeros_like(mx); m = d > 1e-6
    rc = np.where(m, (mx - r) / np.where(m, d, 1), 0); gc = np.where(m, (mx - g) / np.where(m, d, 1), 0); bc = np.where(m, (mx - b) / np.where(m, d, 1), 0)
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2 + rc - bc, 4 + gc - rc)); h = (h / 6) % 1; h = np.where(m, h, 0)
    s = np.where(mx > 1e-6, d / np.where(mx > 1e-6, mx, 1), 0); return h, s, mx

def hsv_to_rgb(h, s, v):
    i = np.floor(h * 6).astype(int) % 6; f = h * 6 - np.floor(h * 6); p = v * (1 - s); q = v * (1 - s * f); t = v * (1 - s * (1 - f))
    r = np.choose(i, [v, q, p, p, t, v]); g = np.choose(i, [t, v, v, q, p, p]); b = np.choose(i, [p, p, t, v, v, q]); return np.stack([r, g, b], -1)

def carrier(a):
    lum = a @ np.array([.299, .587, .114]); h, s, v = rgb_to_hsv(a)
    warm = np.clip((s - .2) * 2.5, 0, 1) * ((h < .14) | (h > .95))  # the rust-orange plating
    navy = np.stack([lum * .78 + .03, lum * .86 + .04, lum * .98 + .06], -1)  # navy grey, keeping the panel detail
    return a * (1 - warm[..., None]) + navy * warm[..., None]

def requiem(a):
    h, s, v = rgb_to_hsv(a); red = ((h < .06) | (h > .92)) & (s > .3)
    s2 = np.where(red, s * .55, s * .5); v2 = np.where(red, v * .42, v)  # crimson to gunmetal, a hint of red left as stripes
    out = hsv_to_rgb(h, s2, v2); lum = out @ np.array([.299, .587, .114])
    return out * .75 + np.stack([lum * .95, lum * 1.0, lum * 1.08], -1) * .25  # cool steel cast

def ash(a):
    h, s, v = rgb_to_hsv(a); glow = ((h < .12) | (h > .9)) & (s > .35) & (v > .25)
    return hsv_to_rgb(np.where(glow, .79, h), s, np.where(glow, np.minimum(1, v * 1.08), v))  # ember to Hive violet

def rewrite(name, fn):
    b = (SRC / f'warship_{name}.glb').read_bytes(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
    bl = struct.unpack('<I', b[20 + jl:24 + jl])[0]; binc = bytes(b[28 + jl:28 + jl + bl])
    img = j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
    bv = j['bufferViews'][img['bufferView']]; o0, n0 = bv.get('byteOffset', 0), bv['byteLength']; end0 = o0 + n0; end0 += (-end0) % 4
    im = np.asarray(Image.open(io.BytesIO(binc[o0:o0 + n0])).convert('RGB')).astype(np.float32) / 255
    out = Image.fromarray((np.clip(fn(im), 0, 1) * 255 + .5).astype(np.uint8)); buf = io.BytesIO(); out.save(buf, 'JPEG', quality=90); nb = buf.getvalue()
    bv['byteLength'] = len(nb); nb += b'\0' * ((-len(nb)) % 4); delta = len(nb) - (end0 - o0)  # the new image in place; later views move by the size change
    newbin = binc[:o0] + nb + binc[end0:]
    for v in j['bufferViews']:
        if v is not bv and v.get('byteOffset', 0) >= end0: v['byteOffset'] = v.get('byteOffset', 0) + delta
    newbin += b'\0' * ((-len(newbin)) % 4); j['buffers'][0]['byteLength'] = len(newbin)
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(newbin)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(newbin), 0x004E4942) + newbin
    (OUT / f'{name}.glb').write_bytes(glb); out.save(SRC / f'storm_talon_repaint_{name}.jpg', quality=85)  # a copy of the new paint for the library
    print(name, len(glb))

for n, f in [('pircarrier', carrier), ('requiem', requiem), ('ashwar', ash)]: rewrite(n, f)
