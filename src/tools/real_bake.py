# Storm Talon real-world strip bake (0.11): any place in places.json -> a 150-unit-wide game strip.
# Heights: USGS 3DEP / other national DEMs via AWS Terrain Tiles (Mapzen terrarium). Map: (c) OpenStreetMap contributors, ODbL.
# Run from the folder holding places.json and places/<key>/ (made by fetch.py):  python bake2.py <key> <outdir>
import json, math, os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
KEY, OUT = sys.argv[1], sys.argv[2]
CFG = json.load(open('places.json'))[KEY]; D = 'places/' + KEY
PAL = CFG['pal']; VS = CFG.get('vs', 170); U = 8.0; HW = 75
rng = np.random.default_rng(7)
s_, w_, n_, e_ = json.load(open(D + '/bbox.json'))['bbox']
LAT0, LON0 = (s_ + n_) / 2, (w_ + e_) / 2; KX = math.cos(math.radians(LAT0)) * 111320; KY = 110540
x0, x1, y0, y1, Z = map(int, open(D + '/dem/range.txt').read().split())
def m_to_ll(e, nn): return nn / KY + LAT0, e / KX + LON0
def ll_to_m(lat, lon): return (lon - LON0) * KX, (lat - LAT0) * KY
def ll_to_px(lat, lon):
    nn = 2 ** Z; fx = (lon + 180) / 360 * nn; r = np.radians(lat); fy = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / np.pi) / 2 * nn
    return (fx - x0) * 256, (fy - y0) * 256
def bilinear(A, px, py):
    px = np.clip(px, 0, A.shape[1] - 1.001); py = np.clip(py, 0, A.shape[0] - 1.001); ix = px.astype(int); iy = py.astype(int); fx = px - ix; fy = py - iy
    return A[iy, ix] * (1 - fx) * (1 - fy) + A[iy, ix + 1] * fx * (1 - fy) + A[iy + 1, ix] * (1 - fx) * fy + A[iy + 1, ix + 1] * fx * fy
E = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        a = np.asarray(Image.open(f'{D}/dem/{x}_{y}.png').convert('RGB')).astype(np.float32)
        E[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def elev(me, mn): la, lo = m_to_ll(me, mn); px, py = ll_to_px(la, lo); return bilinear(E, px, py)
els = json.load(open(D + '/osm.json', encoding='utf-8'))['elements']
# ---------- route ----------
if 'follow' in CFG:   # walk a river (or road) from start toward end, point to nearest point
    f = CFG['follow']; pts = []
    for e in els:
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get(f['k']) == f['v'] and ('name' not in f or t.get('name') == f['name']) and 'geometry' in e:
            g = [ll_to_m(p['lat'], p['lon']) for p in e['geometry']]
            for a, b in zip(g, g[1:]):
                k = max(1, int(math.dist(a, b) / 20))
                for j in range(k): pts.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
    pts = np.array(pts); used = np.zeros(len(pts), bool); cur = np.array(ll_to_m(*CFG['start'])); endm = np.array(ll_to_m(*CFG['end'])); path = [cur]
    while True:
        d = np.hypot(*(pts - cur).T); d[used] = 1e9; i = int(d.argmin())
        if d[i] > 150 and len(path) > 1: break   # the first step may jump to the river from the start point
        used[d < 40] = True; cur = pts[i]; path.append(cur)
        if math.dist(cur, endm) < 60: break
    P = np.array(path)
else:
    P = np.array([ll_to_m(*p) for p in CFG['wp']], float)
seg = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
S = np.arange(0, seg[-1], 4.0); C = np.c_[np.interp(S, seg, P[:, 0]), np.interp(S, seg, P[:, 1])]
for _ in range(3):  # smooth +-300 m so the strip never folds on a bend
    k = 75; pad = np.r_[np.repeat(C[:1], k, 0), C, np.repeat(C[-1:], k, 0)]
    cs = np.cumsum(np.r_[np.zeros((1, 2)), pad], 0); C = (cs[2 * k + 1:] - cs[:-2 * k - 1]) / (2 * k + 1)
if CFG.get('shift'):   # slide the whole strip sideways (metres, + is right of travel)
    T_ = np.gradient(C, axis=0); T_ /= np.hypot(*T_.T)[:, None]; C = C + np.c_[T_[:, 1], -T_[:, 0]] * CFG['shift']
seg2 = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]
NEED = CFG['len'] * 7 + 200
LEN = min(int(seg2[-1] / U) - 1, NEED); LEN -= LEN % 2
tt = np.arange(0, LEN + 1) * U
Ct = np.c_[np.interp(tt, seg2, C[:, 0]), np.interp(tt, seg2, C[:, 1])]
Tt = np.gradient(Ct, axis=0); Tt /= np.hypot(*Tt.T)[:, None]; Nt = np.c_[Tt[:, 1], -Tt[:, 0]]  # right of travel
ang = np.unwrap(np.arctan2(Tt[:, 1], Tt[:, 0])); curv = np.abs(np.gradient(ang)) / U
print(KEY, 'route m', int(seg2[-1]), 'length units', LEN, 'need', NEED, 'min bend radius m', round(1 / max(curv.max(), 1e-9)))
def frame(t):
    return np.c_[np.interp(t * U, tt, Ct[:, 0]), np.interp(t * U, tt, Ct[:, 1])], np.c_[np.interp(t * U, tt, Nt[:, 0]), np.interp(t * U, tt, Nt[:, 1])]
def to_m(x, t):
    c, n = frame(t.ravel()); x = x.ravel()[:, None] * U; m = c + n * x; return m[:, 0].reshape(t.shape), m[:, 1].reshape(t.shape)
# ---------- OSM rasters on a metric canvas (1 m) ----------
gxx, gtt = np.meshgrid(np.linspace(-HW - 10, HW + 10, 9), np.linspace(0, LEN, 80)); xs, ys = to_m(gxx, gtt)
RES = 1.0; E0, E1, N0, N1 = xs.min() - 60, xs.max() + 60, ys.min() - 60, ys.max() + 60
CWp, CHp = int((E1 - E0) / RES), int((N1 - N0) / RES); print('canvas', CWp, CHp)
cv = lambda la, lo: (((lo - LON0) * KX - E0) / RES, (N1 - (la - LAT0) * KY) / RES)
layers = {k: Image.new('L', (CWp, CHp), 0) for k in ('water', 'road', 'dirt', 'bld', 'lot', 'park', 'resid', 'wood', 'salt', 'sand', 'well', 'ind')}
dr = {k: ImageDraw.Draw(v) for k, v in layers.items()}
RW = {'motorway': 16, 'trunk': 15, 'primary': 13, 'secondary': 11, 'tertiary': 10, 'residential': 8, 'unclassified': 8, 'trunk_link': 8, 'motorway_link': 8, 'service': 5, 'living_street': 6}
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
blds, fuel = [], []
for e in els:
    t = e.get('tags', {})
    if e['type'] == 'node':
        if t.get('man_made') == 'petroleum_well': fuel.append(ll_to_m(e['lat'], e['lon'])); c = cv(e['lat'], e['lon']); dr['well'].rectangle([c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6], fill=255)
        continue
    if e['type'] == 'relation':
        if t.get('natural') == 'water' or t.get('water'):
            for r in rings(e.get('members', [])): dr['salt' if t.get('intermittent') == 'yes' or t.get('water') == 'salt' else 'water'].polygon(r, fill=255)
        continue
    if 'geometry' not in e: continue
    g = [cv(p['lat'], p['lon']) for p in e['geometry']]; closed = len(g) > 3 and math.dist(g[0], g[-1]) < .5
    hw = t.get('highway'); nat = t.get('natural'); lu = t.get('landuse')
    if 'building' in t and closed:
        dr['bld'].polygon(g, fill=255); blds.append(e['geometry'])
    elif t.get('man_made') == 'storage_tank' and closed:
        dr['ind'].polygon(g, fill=255); m = np.array([ll_to_m(p['lat'], p['lon']) for p in e['geometry']]); fuel.append(tuple(m.mean(0)))
    elif (nat == 'water' or t.get('waterway') in ('riverbank', 'dock') or t.get('leisure') == 'swimming_pool') and closed:
        dr['salt' if t.get('intermittent') == 'yes' or t.get('water') == 'salt' else 'water'].polygon(g, fill=255)
    elif lu == 'salt_pond' and closed: dr['salt'].polygon(g, fill=255)
    elif t.get('waterway') == 'river': dr['water'].line(g, fill=255, width=int(40 / RES))
    elif t.get('waterway') in ('stream', 'ditch', 'canal'): (dr['water'] if t.get('waterway') == 'canal' else dr['wood']).line(g, fill=255, width=int((24 if t.get('waterway') == 'canal' else 12) / RES))
    elif hw in RW: dr['road'].line(g, fill=255, width=max(3, int(RW[hw] * 1.8 / RES)))
    elif hw in ('track', 'path', 'footway', 'cycleway', 'bridleway'): dr['dirt'].line(g, fill=255, width=int((4 if hw == 'track' else 2) / RES))
    elif t.get('aeroway') in ('runway', 'taxiway'): dr['road'].line(g, fill=255, width=int((40 if t['aeroway'] == 'runway' else 18) / RES))
    elif t.get('amenity') == 'parking' and closed: dr['lot'].polygon(g, fill=255)
    elif nat in ('beach', 'sand', 'shingle') and closed: dr['sand'].polygon(g, fill=255)
    elif nat in ('glacier',) and closed: dr['salt'].polygon(g, fill=255)
    elif (t.get('leisure') in ('park', 'pitch', 'golf_course', 'playground') or lu in ('grass', 'meadow', 'orchard', 'farmland', 'cemetery', 'recreation_ground', 'village_green')) and closed: dr['park'].polygon(g, fill=255)
    elif lu in ('residential', 'commercial', 'retail') and closed: dr['resid'].polygon(g, fill=255)
    elif lu in ('industrial', 'port', 'railway', 'quarry') and closed: dr['ind'].polygon(g, fill=255)
    elif (nat in ('wood', 'scrub', 'wetland', 'heath') or lu == 'forest') and closed: dr['wood'].polygon(g, fill=255)
L = {k: np.asarray(v, np.float32) / 255 for k, v in layers.items()}
if PAL in ('coast', 'arctic'):   # the sea: OSM coastlines (land on the left of each line) flood-filled, plus deep water from the height data
    q = 4; GW, GH = CWp // q, CHp // q
    gx, gy = np.meshgrid(E0 + (np.arange(GW) + .5) * q * RES, N1 - (np.arange(GH) + .5) * q * RES); eg = elev(gx, gy)
    cim = Image.new('L', (GW, GH), 0); cd = ImageDraw.Draw(cim); seeds = eg < -2
    gc = lambda me_, mn_: ((me_ - E0) / RES / q, (N1 - mn_) / RES / q)
    ncoast = 0
    for e in els:
        if e.get('tags', {}).get('natural') != 'coastline' or 'geometry' not in e: continue
        m = [ll_to_m(p['lat'], p['lon']) for p in e['geometry']]; cd.line([gc(*p) for p in m], fill=255, width=2); ncoast += 1
        for (ax, ay), (bx, by) in zip(m, m[1:]):
            L_ = math.hypot(bx - ax, by - ay)
            if L_ < 1: continue
            for f_ in (.25, .5, .75):
                sx, sy = ax + (bx - ax) * f_ + (by - ay) / L_ * 12, ay + (by - ay) * f_ - (bx - ax) / L_ * 12   # 12 m to the right: the water side
                i_, j_ = gc(sx, sy)
                if 0 <= int(j_) < GH and 0 <= int(i_) < GW: seeds[int(j_), int(i_)] = True
    coast = np.asarray(cim) > 0; sl0 = float(np.median(eg[seeds])) if seeds.any() else 0.0; sl0 = min(max(sl0, 0.0), 10.0)
    wall = coast | (eg > sl0 + 3)   # the sea surface in the height data is not always 0 m (about 6 m at Nome)
    sea = seeds & ~wall; print('sea surface in data', round(sl0, 1))
    if ncoast:
        for it in range(4000):
            g2 = sea.copy(); g2[1:] |= sea[:-1]; g2[:-1] |= sea[1:]; g2[:, 1:] |= sea[:, :-1]; g2[:, :-1] |= sea[:, 1:]; g2 &= ~wall
            if it % 50 == 0 and (g2 == sea).all(): break
            sea = g2
        sea = sea | (coast & (eg < sl0 + 1.5))
    else: sea = eg < .4
    print('coastlines', ncoast, 'sea share', round(float(sea.mean()), 2))
    sea = np.asarray(Image.fromarray((sea * 255).astype(np.uint8)).resize((CWp, CHp), Image.BILINEAR), np.float32) / 255
    L['water'] = np.maximum(L['water'], (sea > .5).astype(np.float32) * (1 - L['bld']))
    layers['water'] = Image.fromarray((L['water'] * 255).astype(np.uint8))
L['watS'] = np.asarray(layers['water'].filter(ImageFilter.GaussianBlur(7)), np.float32) / 255
L['ripar'] = np.asarray(layers['water'].filter(ImageFilter.MaxFilter(51)).filter(ImageFilter.GaussianBlur(12)), np.float32) / 255
L['shore'] = np.asarray(layers['water'].filter(ImageFilter.MaxFilter(31)).filter(ImageFilter.GaussianBlur(6)), np.float32) / 255
L['yard'] = np.asarray(layers['bld'].filter(ImageFilter.MaxFilter(41)).filter(ImageFilter.GaussianBlur(10)), np.float32) / 255
def samp(name, me, mn): return bilinear(L[name], (me - E0) / RES, (N1 - mn) / RES)
# ---------- heights (1 per unit) ----------
gx, gt = np.meshgrid(np.arange(-HW, HW + 1, dtype=float), np.arange(0, LEN + 1, dtype=float))
me, mn = to_m(gx, gt); el = elev(me, mn); wat = samp('water', me, mn); watS = samp('watS', me, mn)
if PAL in ('coast', 'arctic'): base = float(np.percentile(el[wat > .5], 50)) if (wat > .5).any() else 0.0; base = min(max(base, 0.0), 10.0)
elif (wat > .5).any(): base = float(np.percentile(el[wat > .5], 30))
else: base = float(np.percentile(el, 2))
print('base level', round(base, 1), 'elev', round(float(el.min()), 1), round(float(el.max()), 1))
above = np.maximum(0, el - base - 1.0)
yU = 7.6 * np.tanh(above / VS) + .25
road = samp('road', me, mn); yU = np.where(road > .3, np.minimum(yU, yU * .9 + .02), yU)
kW = np.clip((watS - .25) / .5, 0, 1); kW = kW * kW * (3 - 2 * kW); yU = yU * (1 - kW) - 1.4 * kW
br = np.clip((road - .3) / .4, 0, 1); yU = np.where(br > 0, np.maximum(yU, .3 * br + yU * (1 - br)), yU)   # bridges and causeways
# ---------- ground colour ----------
def C3(*v): return np.array(v, np.float32)[None, None] / 255.
def bake(ppu, t0, t1):
    W_, H_ = 2 * HW * ppu, int((t1 - t0) * ppu)
    px, pt = np.meshgrid((np.arange(W_) + .5) / ppu - HW, t1 - (np.arange(H_) + .5) / ppu)
    me, mn = to_m(px, pt); el = elev(me, mn)
    ex_, ey_ = elev(me + 3, mn) - elev(me - 3, mn), elev(me, mn + 3) - elev(me, mn - 3)
    slope = np.clip(np.hypot(ex_, ey_) / 6, 0, 3)
    nse = lambda s, o: np.asarray(Image.fromarray((rng.random((H_ // s + 2, W_ // s + 2)) * 255).astype(np.uint8)).resize((W_, H_), Image.BICUBIC), np.float32)[:H_, :W_, None] / 255
    n1, n2, n3 = nse(max(2, ppu * 6), 0), nse(max(2, ppu * 2), 1), nse(max(2, ppu // 2), 2)
    a = (el - base)[..., None]; sl = slope[..., None]
    s = lambda n: samp(n, me, mn)[..., None]
    mix = lambda col, k, c: col * (1 - k) + c * k
    if PAL == 'redrock':
        col = mix(C3(196, 150, 112), n1 * .35, C3(210, 168, 126))
        band = .5 + .5 * np.sin(a / 9.0 + n1 * 2.5); rock = C3(150, 74, 44) * band + C3(110, 52, 34) * (1 - band)
        col = mix(col, np.clip((sl - .35) * 2.2, 0, 1), rock); grass = C3(92, 104, 52); lawn = C3(104, 124, 58); wet = C3(70, 86, 70); grade = (1.18, .74)
    elif PAL == 'dunes':
        col = mix(C3(214, 178, 128), n1 * .4, C3(226, 194, 146)); col = mix(col, np.clip((sl - .25) * 1.5, 0, 1) * .5, C3(186, 148, 104))
        grass = C3(120, 120, 70); lawn = C3(110, 126, 60); wet = C3(60, 84, 80); grade = (1.12, .76)
    elif PAL == 'plain':
        col = mix(C3(186, 166, 130), n1 * .4, C3(170, 150, 112)); scrub = np.clip(n3 * 2.2 - 1.25, 0, 1) * .55; col = mix(col, scrub, C3(112, 110, 76))
        col = mix(col, np.clip((sl - .3) * 1.6, 0, 1), C3(140, 118, 92)); grass = C3(110, 112, 66); lawn = C3(108, 122, 62); wet = C3(64, 84, 84); grade = (1.08, .76)
    elif PAL == 'coast':
        col = mix(C3(98, 116, 62), n1 * .5, C3(122, 128, 74)); col = mix(col, np.clip(n3 * 2 - 1.1, 0, 1) * .35, C3(80, 96, 50))
        col = mix(col, np.clip((sl - .45) * 1.8, 0, 1), C3(118, 112, 100)); grass = C3(54, 76, 42); lawn = C3(96, 124, 60); wet = C3(28, 58, 66); grade = (1.06, .82)
        bch = np.clip(s('shore') * 1.4, 0, 1) * np.clip((6 - a) / 4, 0, 1) * (1 - np.clip((sl - .3) * 2, 0, 1)); col = mix(col, bch, C3(206, 192, 150) * (1 + (n2 - .5) * .1))
    else:  # arctic
        col = mix(C3(214, 222, 230), n1 * .5, C3(192, 204, 218)); col *= (1 + (n3 - .5) * .06)
        col = mix(col, np.clip((sl - .5) * 1.5, 0, 1) * (.6 + n2 * .4), C3(86, 88, 96)); grass = C3(108, 122, 112); lawn = C3(214, 222, 228); wet = C3(22, 42, 58); grade = (1.0, .8)
        bch = np.clip(s('shore') * 1.4, 0, 1) * np.clip((4 - a) / 3, 0, 1); col = mix(col, bch * .7, C3(120, 118, 112))
    col = col * (1 + (n3 - .5) * .12)
    col *= np.clip(1 + (-ex_ * .55 + ey_ * .45)[..., None] / (10 if PAL == 'dunes' else 14), .65, 1.3)
    if PAL in ('redrock', 'plain', 'dunes'): col = mix(col, np.clip(s('ripar') * 1.6, 0, 1) * (n2 * .6 + .4) * .8, C3(86, 88, 50))
    col = mix(col, np.clip(s('wood'), 0, 1) * (n2 * .5 + .5) * .85, grass)
    col = mix(col, np.clip(s('yard') * 1.3, 0, 1) * np.clip(n2 * 1.6 - .3, 0, 1) * .6, lawn)
    col = mix(col, s('park') * .85, lawn)
    col = mix(col, s('sand') * .9, C3(206, 190, 150) if PAL != 'arctic' else C3(150, 146, 136))
    col = mix(col, s('salt') * .9, C3(232, 230, 222) * (1 + (n1 - .5) * .08))
    col = mix(col, s('water'), wet)
    col = mix(col, s('resid') * .08, C3(150, 140, 128))
    col = mix(col, s('ind') * .55, C3(150, 146, 138))
    col = mix(col, s('lot') * .8, C3(124, 118, 110))
    col = mix(col, s('well') * .45, C3(196, 186, 160))
    col = mix(col, s('dirt') * .7, C3(176, 140, 104) if PAL != 'arctic' else C3(170, 176, 184))
    col = mix(col, s('road'), (C3(62, 60, 58) if PAL != 'arctic' else C3(92, 96, 102)) * (1 + (n2 - .5) * .12))
    if PADS is not None:
        im = Image.new('L', (W_, H_), 0); d = ImageDraw.Draw(im)
        for x, t, ag, sm in PADS:
            if t < t0 - 8 or t > t1 + 8: continue
            hu, hv = (2.6, 2.1) if sm else (4.2, 3.5); ca, sa = math.cos(ag), math.sin(ag)
            d.polygon([((x + ca * u - sa * v + HW) * ppu, (t1 - (t + sa * u + ca * v)) * ppu) for u, v in ((-hu, -hv), (hu, -hv), (hu, hv), (-hu, hv))], fill=255)
        pd = np.asarray(im.filter(ImageFilter.GaussianBlur(ppu * .4)), np.float32)[..., None] / 255
        col = mix(col, pd * .85, C3(118, 112, 104) * (1 + (n2 - .5) * .2) if PAL != 'arctic' else C3(150, 154, 160))
    g_ = col.mean(-1, keepdims=True); col = (g_ + (col - g_) * grade[0]) * grade[1]
    return Image.fromarray(np.clip(col * 255, 0, 255).astype(np.uint8))
PADS = None
# ---------- outputs ----------
os.makedirs(OUT + '/' + KEY, exist_ok=True)
h16 = np.clip((yU + 4) / 16 * 65535, 0, 65535).astype(np.uint32)
veg = np.clip((samp('wood', me, mn) * .9 + samp('park', me, mn) * .5 + (samp('ripar', me, mn) * .7 if PAL in ('redrock', 'plain', 'dunes') else 0) + samp('yard', me, mn) * .35) * 255, 0, 255) * (wat < .3) * (road < .2)
bu = samp('bld', me, mn); msk = np.where(road > .4, 255, np.where(np.asarray(Image.fromarray((bu * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)), np.float32) > 60, 128, 0))
bB = (np.clip(veg / 4, 0, 63).astype(np.uint8) | np.where(msk == 128, 64, 0).astype(np.uint8) | np.where(msk == 255, 128, 0).astype(np.uint8))
Image.fromarray(np.stack([(h16 >> 8).astype(np.uint8), (h16 & 255).astype(np.uint8), bB], -1)[::-1]).save(f'{OUT}/{KEY}_h.png', optimize=True)
def to_strip(mx, my):  # metric point -> (x, t) in units, or None
    d = np.hypot(Ct[:, 0] - mx, Ct[:, 1] - my); i = int(d.argmin()); x = float(np.dot(np.array([mx, my]) - Ct[i], Nt[i]) / U)
    return x, i
ctr = []
for g in blds:
    m = np.array([ll_to_m(p['lat'], p['lon']) for p in g]); A = .5 * abs(np.dot(m[:-1, 0], m[1:, 1]) - np.dot(m[1:, 0], m[:-1, 1]))
    if A < 40: continue
    c = m.mean(0); x, i = to_strip(*c)
    if abs(x) > 40 or i < 4 or i > LEN - 6: continue
    e = np.diff(m, axis=0); j = int(np.hypot(*e.T).argmax()); ag = math.atan2(e[j, 1], e[j, 0]) - math.atan2(Tt[i, 1], Tt[i, 0])
    ctr.append((A, x, float(i), ag))
ctr.sort(reverse=True); keep = []
for A, x, t, ag in ctr:
    small = A < 260; rr = 3.4 if small else 5.2
    if any((x - k[0]) ** 2 + (t - k[1]) ** 2 < (rr + (3.4 if k[3] else 5.2)) ** 2 * .72 for k in keep): continue
    ix, it = int(round(x)) + HW, int(round(t)); win = yU[max(0, it - 4):it + 5, max(0, ix - 4):ix + 5]
    if win.max() - win.min() > .8 or win.min() < .05: continue
    keep.append((round(x, 1), round(t, 1), round((ag + math.pi / 2) % math.pi, 2), 1 if small else 0))
fk = []
for mx, my in fuel:
    x, i = to_strip(mx, my)
    if abs(x) > 38 or i < 6 or i > LEN - 6: continue
    if any((x - k[0]) ** 2 + (i - k[1]) ** 2 < 100 for k in fk) or any((x - k[0]) ** 2 + (i - k[1]) ** 2 < 49 for k in keep): continue
    fk.append((round(x, 1), i))
# the main road line (roadX): the biggest road nearest the middle, every 2 units
mr = []
for e in els:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('highway') in ('motorway', 'trunk', 'primary', 'secondary') and 'geometry' in e:
        g = [ll_to_m(p['lat'], p['lon']) for p in e['geometry']]
        for a, b in zip(g, g[1:]):
            n = max(1, int(math.dist(a, b) / 4))
            for k in range(n): mr.append((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
mr = np.array(mr) if mr else np.zeros((0, 2)); rx = []; prev = 0.0
for i in range(0, LEN + 1, 2):
    if not len(mr): rx.append(None); continue
    d = mr - Ct[i]; ok = (np.abs(d @ Tt[i]) < 6) & (np.abs(d @ Nt[i]) < (HW - 3) * U)
    if not ok.any(): rx.append(None); continue
    xx = (d[ok] @ Nt[i]) / U; v = float(xx[np.abs(xx - prev).argmin()] if rx and rx[-1] is not None else xx[np.abs(xx).argmin()]); prev = v; rx.append(round(v, 2))
PADS = keep; SEG = 40
for k in range(0, (LEN + SEG - 1) // SEG):
    t0, t1 = k * SEG, (k + 1) * SEG
    bake(8, t0, t1).save(f'{OUT}/{KEY}/c{k:02d}.webp', quality=82, method=6)
    bake(5, t0, t1).save(f'{OUT}/{KEY}/s{k:02d}.webp', quality=80, method=6)
json.dump({'name': CFG['name'], 'seg': SEG, 'segs': (LEN + SEG - 1) // SEG, 'u': U, 'len': LEN, 'hw': HW, 'yEnc': [16, -4], 'ppu': [8, 5], 'b': keep, 'f': fk, 'road': rx,
           'src': 'Elevation: AWS Terrain Tiles (Mapzen terrarium; USGS 3DEP and national DEMs). Roads, buildings, water: (c) OpenStreetMap contributors, ODbL.'},
          open(f'{OUT}/{KEY}.json', 'w'), separators=(',', ':'))
# a small picture of the whole strip, far end at the top, for checking by eye
prev_ = bake(1, 0, LEN); prev_.save(f'{OUT}/{KEY}_preview.png')
print(KEY, 'buildings', len(ctr), 'kept', len(keep), 'fuel', len(fk), 'road', sum(v is not None for v in rx), '/', len(rx))
