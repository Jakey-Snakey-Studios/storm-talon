# Bakes a real-world strip for Storm Talon (0.10.0): run in a folder holding osm.json (Overpass export), dem/ (terrarium z15 tiles) and route.json
# (the chained highway); writes <out>/redrock.json, redrock_h.png and redrock/c##.webp, s##.webp. Needs numpy and Pillow.
# Red Rock strip bake (Storm Talon style frame): real elevation (USGS via Terrain Tiles) and OpenStreetMap data
# for Moab, Utah, turned into a 150-unit-wide game strip that follows US 191 from Moab Canyon through town.
import json, math, numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
from real_lib import *
U = 8.0              # metres per game unit
I0, I1 = 85, 300     # route points used (canyon -> bridge -> Main Street)
HW = 75              # half width in units
OUT = sys.argv[1]
rng = np.random.default_rng(7)
# ---------- centerline ----------
P = np.array(R['path'][I0:I1 + 1], float)
seg = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
S = np.arange(0, seg[-1], 4.0); C = np.c_[np.interp(S, seg, P[:, 0]), np.interp(S, seg, P[:, 1])]
for _ in range(3):  # smooth +-300 m so the strip never folds on a bend
    k = 75; pad = np.r_[np.repeat(C[:1], k, 0), C, np.repeat(C[-1:], k, 0)]
    cs = np.cumsum(np.r_[np.zeros((1, 2)), pad], 0); C = (cs[2 * k + 1:] - cs[:-2 * k - 1]) / (2 * k + 1)
seg2 = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]
LEN = int(seg2[-1] / U) - 1
tt = np.arange(0, LEN + 1) * U
Ct = np.c_[np.interp(tt, seg2, C[:, 0]), np.interp(tt, seg2, C[:, 1])]
Tt = np.gradient(Ct, axis=0); Tt /= np.hypot(*Tt.T)[:, None]; Nt = np.c_[Tt[:, 1], -Tt[:, 0]]  # right of travel
ang = np.unwrap(np.arctan2(Tt[:, 1], Tt[:, 0])); curv = np.abs(np.gradient(ang)) / U
print('length units', LEN, 'min bend radius m', round(1 / max(curv.max(), 1e-9)))
def frame(t):  # t in units (float array) -> C, N
    return np.c_[np.interp(t * U, tt, Ct[:, 0]), np.interp(t * U, tt, Ct[:, 1])], np.c_[np.interp(t * U, tt, Nt[:, 0]), np.interp(t * U, tt, Nt[:, 1])]
def to_m(x, t):
    c, n = frame(t.ravel()); x = x.ravel()[:, None] * U; m = c + n * x; return m[:, 0].reshape(t.shape), m[:, 1].reshape(t.shape)
# ---------- OSM rasters on a metric canvas ----------
E = dem_mosaic()
ex, ny = to_m(np.array([-HW - 10, HW + 10, -HW - 10, HW + 10] * 2, float).reshape(2, 4), np.array([0, 0, LEN, LEN] * 2, float).reshape(2, 4))
xs, ys = to_m(np.meshgrid(np.linspace(-HW - 10, HW + 10, 9), np.linspace(0, LEN, 60))[0], np.meshgrid(np.linspace(-HW - 10, HW + 10, 9), np.linspace(0, LEN, 60))[1])
RES = 1.0; E0, E1, N0, N1 = xs.min() - 50, xs.max() + 50, ys.min() - 50, ys.max() + 50
CWp, CHp = int((E1 - E0) / RES), int((N1 - N0) / RES); print('canvas', CWp, CHp)
cv = lambda la, lo: (((lo - LON0) * KX - E0) / RES, (N1 - (la - LAT0) * KY) / RES)
layers = {k: Image.new('L', (CWp, CHp), 0) for k in ('water', 'road', 'dirt', 'bld', 'lot', 'park', 'resid', 'wood', 'line')}
dr = {k: ImageDraw.Draw(v) for k, v in layers.items()}
els = json.load(open('osm.json', encoding='utf-8'))['elements']
RW = {'motorway': 16, 'trunk': 15, 'primary': 13, 'secondary': 11, 'tertiary': 10, 'residential': 8, 'unclassified': 8, 'trunk_link': 8, 'service': 5}
def rings(members):
    segs = [[cv(p['lat'], p['lon']) for p in m['geometry']] for m in members if m.get('role', 'outer') == 'outer' and 'geometry' in m]
    out = []
    while segs:
        r = segs.pop(0)
        while True:
            if math.dist(r[0], r[-1]) < 1: break
            for i, s in enumerate(segs):
                if math.dist(r[-1], s[0]) < 1: r += s[1:]; segs.pop(i); break
                if math.dist(r[-1], s[-1]) < 1: r += s[::-1][1:]; segs.pop(i); break
            else: break
        out.append(r)
    return out
blds = []
for e in els:
    t = e.get('tags', {})
    if e['type'] == 'relation':
        if t.get('natural') == 'water' or t.get('water'):
            for r in rings(e.get('members', [])): dr['water'].polygon(r, fill=255)
        continue
    if 'geometry' not in e: continue
    g = [cv(p['lat'], p['lon']) for p in e['geometry']]; closed = len(g) > 3 and math.dist(g[0], g[-1]) < .5
    hw = t.get('highway')
    if 'building' in t and closed:
        dr['bld'].polygon(g, fill=255); blds.append(e['geometry'])
    elif t.get('natural') == 'water' or t.get('waterway') in ('riverbank',) or t.get('leisure') == 'swimming_pool':
        if closed: dr['water'].polygon(g, fill=255)
    elif t.get('waterway') in ('river',): dr['water'].line(g, fill=255, width=int(60 / RES))
    elif t.get('waterway') in ('stream', 'ditch', 'canal'): dr['wood'].line(g, fill=255, width=int(14 / RES))
    elif hw in RW: dr['road'].line(g, fill=255, width=max(3, int(RW[hw] * 1.8 / RES))); dr['line'].line(g, fill=255 if hw in ('trunk', 'primary', 'secondary') else 0, width=1)
    elif hw in ('track', 'path', 'footway', 'cycleway'): dr['dirt'].line(g, fill=255, width=int((4 if hw == 'track' else 2) / RES))
    elif t.get('amenity') == 'parking' and closed: dr['lot'].polygon(g, fill=255)
    elif (t.get('leisure') in ('park', 'pitch', 'golf_course', 'playground') or t.get('landuse') in ('grass', 'meadow', 'orchard', 'farmland', 'cemetery', 'recreation_ground')) and closed: dr['park'].polygon(g, fill=255)
    elif t.get('landuse') in ('residential', 'commercial', 'retail', 'industrial') and closed: dr['resid'].polygon(g, fill=255)
    elif t.get('natural') in ('wood', 'scrub', 'wetland') and closed: dr['wood'].polygon(g, fill=255)
# lots round buildings and a green margin along the river
L = {k: np.asarray(v, np.float32) / 255 for k, v in layers.items()}
L['watS'] = np.asarray(layers['water'].filter(ImageFilter.GaussianBlur(7)), np.float32) / 255
L['ripar'] = np.asarray(layers['water'].filter(ImageFilter.MaxFilter(51)).filter(ImageFilter.GaussianBlur(12)), np.float32) / 255
L['yard'] = np.asarray(layers['bld'].filter(ImageFilter.MaxFilter(41)).filter(ImageFilter.GaussianBlur(10)), np.float32) / 255
def samp(name, me, mn): return bilinear(L[name], (me - E0) / RES, (N1 - mn) / RES)
def elev(me, mn): la, lo = m_to_ll(me, mn); px, py = ll_to_px(la, lo); return bilinear(E, px, py)
# ---------- heights (1 per unit) ----------
gx, gt = np.meshgrid(np.arange(-HW, HW + 1, dtype=float), np.arange(0, LEN + 1, dtype=float))
me, mn = to_m(gx, gt); el = elev(me, mn); wat = samp('water', me, mn); watS = samp('watS', me, mn)
riv = np.percentile(el[wat > .5], 30) if (wat > .5).any() else el.min(); print('river level', round(float(riv), 1), 'elev', el.min(), el.max())
above = np.maximum(0, el - riv - 1.5)
yU = 7.6 * np.tanh(above / 170.0) + .25          # valley floor ~.3-1, 300 m cliffs -> ~7.2 units (under the planes at 8)
road = samp('road', me, mn); yU = np.where(road > .3, np.minimum(yU, yU * .9 + .02), yU)
kW = np.clip((watS - .25) / .5, 0, 1); kW = kW * kW * (3 - 2 * kW); yU = yU * (1 - kW) - 1.4 * kW   # smooth banks, no stair steps
# ---------- ground colour (3 px per unit) ----------
def bake(ppu, t0, t1):
    W_, H_ = 2 * HW * ppu, int((t1 - t0) * ppu)
    px, pt = np.meshgrid((np.arange(W_) + .5) / ppu - HW, t1 - (np.arange(H_) + .5) / ppu)  # row 0 = far end (t = t1)
    me, mn = to_m(px, pt); el = elev(me, mn)
    ex_, ey_ = elev(me + 3, mn) - elev(me - 3, mn), elev(me, mn + 3) - elev(me, mn - 3)
    slope = np.clip(np.hypot(ex_, ey_) / 6, 0, 3)
    nse = lambda s, o: np.asarray(Image.fromarray((rng.random((H_ // s + 2, W_ // s + 2)) * 255).astype(np.uint8)).resize((W_, H_), Image.BICUBIC), np.float32)[:H_, :W_] / 255
    n1, n2 = nse(max(2, ppu * 6), 0), nse(max(2, ppu * 2), 1); n3 = nse(max(2, ppu // 2), 2)
    a = el - riv
    sand = np.stack([196, 150, 112], -1) / 255.; dune = np.stack([210, 168, 126], -1) / 255.
    red = np.stack([150, 74, 44], -1) / 255.; redD = np.stack([110, 52, 34], -1) / 255.; rim = np.stack([196, 140, 100], -1) / 255.
    col = sand[None, None] * (1 - n1[..., None] * .35) + dune[None, None] * n1[..., None] * .35
    col *= (1 + (n3[..., None] - .5) * .14)   # grit
    band = .5 + .5 * np.sin(a / 9.0 + n1 * 2.5)  # sandstone strata
    rock = red[None, None] * band[..., None] + redD[None, None] * (1 - band[..., None])
    rock = np.where((a > 200)[..., None], rock * .6 + rim[None, None] * .4, rock)
    k = np.clip((slope - .35) * 2.2, 0, 1)[..., None]; col = col * (1 - k) + rock * k
    shade = np.clip(1 + (-ex_ * .55 + ey_ * .45) / 14, .7, 1.25)[..., None]; col *= shade
    green = np.stack([92, 104, 52], -1) / 255.; lawn = np.stack([104, 124, 58], -1) / 255.; olive = np.stack([86, 88, 50], -1) / 255.
    s = lambda n: samp(n, me, mn)[..., None]
    rp = np.clip(s('ripar') * 1.6, 0, 1) * (n2[..., None] * .6 + .4); col = col * (1 - rp * .8) + olive[None, None] * rp * .8
    wd = np.clip(s('wood'), 0, 1) * (n2[..., None] * .5 + .5); col = col * (1 - wd * .85) + green[None, None] * wd * .85
    yd = np.clip(s('yard') * 1.3, 0, 1) * np.clip(n2[..., None] * 1.6 - .3, 0, 1); col = col * (1 - yd * .6) + lawn[None, None] * yd * .6
    pk = s('park'); col = col * (1 - pk * .85) + lawn[None, None] * pk * .85
    rs = s('resid') * .08; col = col * (1 - rs) + np.stack([150, 140, 128], -1)[None, None] / 255. * rs
    lt = s('lot'); col = col * (1 - lt * .8) + (np.stack([124, 118, 110], -1) / 255.)[None, None] * lt * .8
    dt = s('dirt') * .7; col = col * (1 - dt) + np.stack([176, 140, 104], -1)[None, None] / 255. * dt
    rd = s('road'); asph = np.stack([62, 60, 58], -1)[None, None] / 255. * (1 + (n2[..., None] - .5) * .12); col = col * (1 - rd) + asph * rd
    ln = s('line') * 0; col = col * (1 - ln) + np.stack([200, 170, 90], -1)[None, None] / 255. * ln
    if PADS is not None:
        pd = np.zeros((H_, W_), np.float32); im = Image.new('L', (W_, H_), 0); d = ImageDraw.Draw(im)
        for x, t, a, sm in PADS:
            if t < t0 - 8 or t > t1 + 8: continue
            hu, hv = (2.6, 2.1) if sm else (4.2, 3.5); ca, sa = math.cos(a), math.sin(a)
            pts = [((x + ca * u - sa * v + HW) * ppu, (t1 - (t + sa * u + ca * v)) * ppu) for u, v in ((-hu, -hv), (hu, -hv), (hu, hv), (-hu, hv))]
            d.polygon(pts, fill=255)
        pd = np.asarray(im.filter(ImageFilter.GaussianBlur(ppu * .4)), np.float32)[..., None] / 255
        col = col * (1 - pd * .85) + (np.stack([118, 112, 104], -1)[None, None] / 255.) * (1 + (n2[..., None] - .5) * .2) * pd * .85
    wt = s('water'); col = col * (1 - wt) + np.stack([70, 86, 70], -1)[None, None] / 255. * wt
    g_ = col.mean(-1, keepdims=True); col = (g_ + (col - g_) * 1.18) * .74   # match the game's darker, warmer desert
    return Image.fromarray(np.clip(col * 255, 0, 255).astype(np.uint8))
PADS = None
# ---------- outputs ----------
h16 = np.clip((yU + 4) / 16 * 65535, 0, 65535).astype(np.uint32)          # y = v/65535*16 - 4
veg = np.clip((samp('wood', me, mn) * .9 + samp('park', me, mn) * .5 + samp('ripar', me, mn) * .7 + samp('yard', me, mn) * .35) * 255, 0, 255) * (wat < .3) * (road < .2)
bu = samp('bld', me, mn); msk = np.where(road > .4, 255, np.where(np.asarray(Image.fromarray((bu * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)), np.float32) > 60, 128, 0))
bB = (np.clip(veg / 4, 0, 63).astype(np.uint8) | np.where(msk == 128, 64, 0).astype(np.uint8) | np.where(msk == 255, 128, 0).astype(np.uint8))
img = np.stack([(h16 >> 8).astype(np.uint8), (h16 & 255).astype(np.uint8), bB], -1)[::-1]  # row 0 = far end; B: tree density (6 bits), 64 houses, 128 road
Image.fromarray(img).save(OUT + '/redrock_h.png', optimize=True)
# buildings: centre, size and the long side's direction, in strip units; greedy thinning so kit blocks don't overlap
ctr = []
for g in blds:
    m = np.array([ll_to_m(p['lat'], p['lon']) for p in g]); A = .5 * abs(np.dot(m[:-1, 0], m[1:, 1]) - np.dot(m[1:, 0], m[:-1, 1]))
    if A < 40: continue
    c = m.mean(0); d = np.hypot(*(Ct - c).T); i = int(d.argmin()); x = float(np.dot(c - Ct[i], Nt[i]) / U)
    if abs(x) > 40 or i < 4 or i > LEN - 6: continue   # only where the camera can see
    e = np.diff(m, axis=0); j = int(np.hypot(*e.T).argmax()); a = math.atan2(e[j, 1], e[j, 0]) - math.atan2(Tt[i, 1], Tt[i, 0])
    ctr.append((A, x, float(i), a))
ctr.sort(reverse=True); keep = []
for A, x, t, a in ctr:
    small = A < 260; rr = 3.4 if small else 5.2
    if any((x - k[0]) ** 2 + (t - k[1]) ** 2 < (rr + (3.4 if k[3] else 5.2)) ** 2 * .72 for k in keep): continue  # game blocks are bigger than real houses
    ix, it = int(round(x)) + HW, int(round(t)); win = yU[max(0, it - 4):it + 5, max(0, ix - 4):ix + 5]
    if win.max() - win.min() > .8 or win.min() < .05: continue       # no lots on slopes, cliffs or in the river
    # the real house's long side, as an angle from the strip's x axis (x right, t ahead): the kit block and its lot both use it
    keep.append((round(x, 1), round(t, 1), round((a + math.pi / 2) % math.pi, 2), 1 if small else 0))
mr = []
for e in els:
    if e['type'] == 'way' and e.get('tags', {}).get('ref') == 'US 191' and 'geometry' in e:
        g = [ll_to_m(p['lat'], p['lon']) for p in e['geometry']]
        for a, b in zip(g, g[1:]):
            n = max(1, int(math.dist(a, b) / 4))
            for k in range(n): mr.append((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
mr = np.array(mr); rx = []
for i in range(0, LEN + 1, 2):
    d = mr - Ct[i]; along = d @ Tt[i]; ok = (np.abs(along) < 10) & (np.abs(d @ Nt[i]) < HW * U * 1.3)
    rx.append(round(float(np.median(d[ok] @ Nt[i]) / U), 2) if ok.any() else None)
import os
PADS = keep
SEG = 40; os.makedirs(OUT + '/redrock', exist_ok=True)
for k in range(0, (LEN + SEG - 1) // SEG):
    t0, t1 = k * SEG, (k + 1) * SEG
    bake(8, t0, t1).save(OUT + f'/redrock/c{k:02d}.webp', quality=82, method=6)
    bake(5, t0, t1).save(OUT + f'/redrock/s{k:02d}.webp', quality=80, method=6)
json.dump({'name': 'Red Rock', 'seg': SEG, 'segs': (LEN + SEG - 1) // SEG, 'u': U, 'len': LEN, 'hw': HW, 'yEnc': [16, -4], 'ppu': [8, 5], 'b': keep, 'road': rx,
           'src': 'Elevation: USGS 3DEP via AWS Terrain Tiles (Mapzen terrarium). Roads, buildings, water: (c) OpenStreetMap contributors, ODbL.'},
          open(OUT + '/redrock.json', 'w'), separators=(',', ':'))
print('buildings', len(ctr), 'kept', len(keep), 'road samples', sum(v is not None for v in rx), '/', len(rx))
