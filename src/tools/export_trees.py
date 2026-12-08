# Real-time trees for Storm Talon (seen from a tilted camera, so they need real volume, not cards).
# Each tree: a trunk and a canopy of displaced, smooth leaf clumps (broad, dry) or stacked tiers (pine),
# with colour baked into vertex colours: darker inside and underneath, sunlit tops, per-clump variation.
# Exported as GLB, about 500 triangles each, height 1, base at 0. Usage: python3 export_trees.py OUTDIR
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, noise
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/storm-talon/models/trees'
SETS = {'broad': ((.24, .36, .14), 7, False), 'dry': ((.36, .33, .17), 5, False), 'pine': ((.13, .24, .15), 0, True)}
N = 3

def clump(bm, c, r, col, seed, sub=2):
    g = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in g['verts']:
        p = v.co.copy(); d = noise.noise(p * 2.2 / r + Vector((seed, seed * .7, 0)))
        v.co = c + p * (1 + .28 * d) * Vector((1, 1, .8))
    return None

def build(kind, i):
    random.seed(i * 31 + len(kind)); tint, n, pine = SETS[kind]
    me = bpy.data.meshes.new(kind); bm = bmesh.new(); cl = bm.verts.layers.float_color.new('Col')
    groups = []
    # trunk
    n0 = len(bm.verts); t = bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=.05, radius2=.03, depth=.45)
    for v in t['verts']: v.co.z += .22
    groups.append(((n0, len(bm.verts)), (.18, .13, .09), 'trunk'))
    if pine:
        for k in range(4):
            h = .32 + k * .17; rr = .3 * (1 - k * .2)
            n0 = len(bm.verts); c = bmesh.ops.create_cone(bm, cap_ends=True, segments=9, radius1=rr, radius2=.02, depth=.3)
            for v in c['verts']:
                a = math.atan2(v.co.y, v.co.x); v.co.x *= 1 + .12 * math.sin(a * 9 + k); v.co.y *= 1 + .12 * math.sin(a * 9 + k); v.co.z += h
            groups.append(((n0, len(bm.verts)), tint, 'leaf'))
    else:
        for k in range(n):
            a = random.random() * math.tau; d = math.sqrt(random.random()) * .2
            z = .58 + (1 - d / .22) * .12 + random.random() * .1
            r = random.uniform(.17, .25)
            n0 = len(bm.verts); clump(bm, Vector((math.cos(a) * d, math.sin(a) * d, z)), r, tint, random.random() * 10)
            groups.append(((n0, len(bm.verts)), tuple(c * random.uniform(.8, 1.2) for c in tint), 'leaf'))
    bm.verts.ensure_lookup_table(); bm.normal_update()
    zmax = max(v.co.z for v in bm.verts)
    for (a0, a1), col, kind_ in groups:
        for v in (bm.verts[j] for j in range(a0, a1)):
            if kind_ == 'trunk': v[cl] = (*col, 1); continue
            up = v.normal.z if v.normal.length > 0 else 0
            h = v.co.z / zmax; rad = math.hypot(v.co.x, v.co.y)
            k = .55 + .45 * h + .25 * max(0, up) + .2 * min(1, rad * 3) + random.uniform(-.06, .06)
            v[cl] = (col[0] * k, col[1] * k, col[2] * k, 1)
    for v in bm.verts: v.co /= zmax
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(f'{kind}_{i}', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    m = bpy.data.materials.new('tree'); me.materials.append(m)
    return o

os.makedirs(OUT, exist_ok=True)
for kind in SETS:
    for i in range(N):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        o = build(kind, i)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{kind}_{i}.glb'), export_format='GLB', use_selection=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_texcoords=False)
        print('TREE', kind, i, len(o.data.polygons))
