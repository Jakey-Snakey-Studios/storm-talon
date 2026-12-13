# Downloads OSM (Overpass) and terrarium height tiles for each place in places.json into places/<key>/
# Run: python fetch.py [key ...]   (one place at a time, spaced out, skips what is already there)
import json, math, os, sys, time, urllib.request, urllib.parse
UA = {'User-Agent': 'jss-terrain-tool/1.0'}
P = json.load(open('places.json'))
keys = sys.argv[1:] or list(P)
def get(url, data=None, tries=6):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=UA)
            with urllib.request.urlopen(req, timeout=240) as r: return r.read()
        except Exception as e:
            print('  retry', k, str(e)[:80]); time.sleep(20 + 20 * k)
    raise RuntimeError('failed ' + url)
for key in keys:
    c = P[key]; d = 'places/' + key; os.makedirs(d + '/dem', exist_ok=True)
    pts = c['wp'] if 'wp' in c else [c['start'], c['end']]
    la = [p[0] for p in pts]; lo = [p[1] for p in pts]
    pad = c.get('pad', .014); padl = pad / math.cos(math.radians(sum(la) / len(la)))
    if 'follow' in c: pad, padl = pad * 1.6, padl * 1.6
    s, n, w, e = min(la) - pad, max(la) + pad, min(lo) - padl, max(lo) + padl
    json.dump({'bbox': [s, w, n, e]}, open(d + '/bbox.json', 'w'))
    if not os.path.exists(d + '/osm.json'):
        q = f"""[out:json][timeout:200];(way[building]({s},{w},{n},{e});relation[building]({s},{w},{n},{e});way[highway]({s},{w},{n},{e});
way[waterway]({s},{w},{n},{e});way[natural]({s},{w},{n},{e});relation[natural=water]({s},{w},{n},{e});relation[water]({s},{w},{n},{e});
way[landuse]({s},{w},{n},{e});way[leisure]({s},{w},{n},{e});way[amenity=parking]({s},{w},{n},{e});way[man_made]({s},{w},{n},{e});
node[man_made=petroleum_well]({s},{w},{n},{e});way[aeroway]({s},{w},{n},{e}););out geom;"""
        b = get('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode())
        open(d + '/osm.json', 'wb').write(b); print(key, 'osm', round(len(b) / 1e6, 1), 'MB'); time.sleep(15)
    Z = 15 if abs(sum(la) / len(la)) < 55 else 14
    def tile(lat, lon):
        nn = 2 ** Z; r = math.radians(lat)
        return int((lon + 180) / 360 * nn), int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * nn)
    x0, y1 = tile(s, w); x1, y0 = tile(n, e)
    open(d + '/dem/range.txt', 'w').write(f'{x0} {x1} {y0} {y1} {Z}')
    got = 0
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            f = f'{d}/dem/{x}_{y}.png'
            if os.path.exists(f): continue
            open(f, 'wb').write(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png')); got += 1
    print(key, 'dem tiles', (x1 - x0 + 1) * (y1 - y0 + 1), 'new', got)
