# Remasters one Storm Talon jet in Blender (free, no Meshy): the game keeps painting it (camo, panel seams),
# and this adds what the plain silhouette was missing from above:
#   - air-to-air missiles on pylons under the wings (part of the airframe mesh, so enemy batching still works)
#   - one 512 px "detail" texture, baked: soft shadows (ambient occlusion) and markings (national stars,
#     light nose cone, exhaust soot, white missiles)
# The texture is packed so the game can lay it over any paint:  final = paint * A + RGB
#   (A = shadow * (1 - marking), RGB = marking colour * marking * shadow)
# Usage (headless): blender -b --python remaster_jet.py -- KEY IN.glb OUT.glb [OUT.blend]
import bpy, bmesh, sys, math, os
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
KEY, SRC, OUT = argv[0], argv[1], argv[2]
BLEND = argv[3] if len(argv) > 3 else None
RES = 512

# per jet: markings and stores. x/y in model space (Blender: +Y nose, X span, length 1)
CFG = {
    'mig29': {'star': (0.215, -0.115, 0.052), 'radome': 0.095, 'soot': True,
              'stores': [(0.42, 0.17, 0.0095), (0.64, 0.14, 0.008)]},  # (fraction of half-span, length, radius)
}
C = CFG[KEY]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
air = [o for o in bpy.data.objects if o.type == 'MESH'][0]
air.name = 'airframe'
bpy.context.view_layer.objects.active = air
# the GLB stores every face with its own corners (flat panels), which unwraps into hundreds of slivers:
# weld it back into one skin, keeping creases sharp by angle
bpy.ops.object.select_all(action='DESELECT'); air.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40), keep_sharp_edges=True)
V = np.array([v.co[:] for v in air.data.vertices])
half = np.abs(V[:, 0]).max()
store_attr = air.data.attributes.new('store', 'FLOAT', 'FACE')

def wing_under(x):
    """lowest wing skin and chord middle at span position x (right side)."""
    sel = V[np.abs(V[:, 0] - x) < 0.02]
    sel = sel[np.abs(sel[:, 2] - np.median(sel[:, 2])) < 0.03]
    return (sel[:, 1].min() + sel[:, 1].max()) / 2, sel[:, 2].min(), sel[:, 1].max() - sel[:, 1].min()

def missile(bm, cx, cy, cz, L, r):
    """an 8-sided body, ogive nose, 4 tail fins and 4 canards, nose toward +Y; returns new faces"""
    faces = []
    n = 8; rings = [(-L / 2, r), (L / 2 - L * .16, r), (L / 2 - L * .05, r * .55), (L / 2, r * .05)]
    vs = [[bm.verts.new((cx + rr * math.cos(a), cy + y, cz + rr * math.sin(a))) for a in (2 * math.pi * i / n for i in range(n))] for y, rr in rings]
    for a, b in zip(vs, vs[1:]):
        for i in range(n): faces.append(bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])))
    faces.append(bm.faces.new(list(reversed(vs[0]))))
    for y0, span, ch in ((-L / 2, r * 2.6, L * .16), (L * .18, r * 1.7, L * .07)):
        for a in (math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4):
            d = Vector((math.cos(a), 0, math.sin(a)))
            p0 = Vector((cx, cy + y0, cz)) + d * r * .9; p1 = p0 + Vector((0, ch, 0))
            p2 = Vector((cx, cy + y0 + ch * .35, cz)) + d * (r * .9 + span); p3 = Vector((cx, cy + y0, cz)) + d * (r * .9 + span)
            f = [bm.verts.new(p) for p in (p0, p1, p2, p3)]
            faces.append(bm.faces.new(f)); faces.append(bm.faces.new(list(reversed([bm.verts.new(p) for p in (p0, p1, p2, p3)]))))
    # pylon: a thin plate from the missile up into the wing
    return faces

bm = bmesh.new(); bm.from_mesh(air.data)
st = bm.faces.layers.float.get('store')
main_idx = [m.name for m in air.data.materials].index('main')
for frac, L, r in C['stores']:
    x = half * frac
    cy, zlow, chord = wing_under(x)
    for s in (-1, 1):
        cz = zlow - r * 1.6
        fs = missile(bm, s * x, cy - chord * .05, cz, L, r)
        # pylon
        pv = [bm.verts.new(p) for p in ((s * x - .0015, cy + L * .2, zlow + .004), (s * x - .0015, cy - L * .25, zlow + .004), (s * x - .0015, cy - L * .25, cz), (s * x - .0015, cy + L * .2, cz))]
        pv2 = [bm.verts.new(p) for p in ((s * x + .0015, cy + L * .2, zlow + .004), (s * x + .0015, cy - L * .25, zlow + .004), (s * x + .0015, cy - L * .25, cz), (s * x + .0015, cy + L * .2, cz))]
        fs += [bm.faces.new(pv), bm.faces.new(list(reversed(pv2)))]
        for f in fs: f[st] = 1.0; f.material_index = main_idx; f.smooth = False
bm.normal_update(); bm.to_mesh(air.data); bm.free()

# ---- unwrap (one atlas for every part; flat top surfaces matter most from the game camera)
bpy.ops.object.select_all(action='DESELECT'); air.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.012, area_weight=0.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- bakes (Cycles): object-space position, object normal, the store mask, ambient occlusion
sc = bpy.context.scene
try: sc.render.engine = 'CYCLES'
except TypeError: pass
sc.cycles.device = 'CPU'; sc.cycles.samples = 64
sc.render.bake.margin = 6
orig_mats = list(air.data.materials)
bake = bpy.data.materials.new('bake'); bake.use_nodes = True; nt = bake.node_tree
for n in list(nt.nodes): nt.nodes.remove(n)
out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(em.outputs[0], out.inputs[0])
img_node = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = img_node
air.data.materials.clear(); air.data.materials.append(bake)

def run(kind, src=None, floaty=True):
    im = bpy.data.images.new('b_' + kind, RES, RES, alpha=True, float_buffer=floaty)
    im.colorspace_settings.name = 'Non-Color'
    img_node.image = im
    for l in list(em.inputs[0].links): nt.links.remove(l)
    if src is not None: nt.links.new(src, em.inputs[0])
    if kind == 'ao':
        sc.cycles.samples = 128; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.12
        bpy.ops.object.bake(type='AO')
    elif kind == 'nrm':
        sc.render.bake.normal_space = 'OBJECT'; bpy.ops.object.bake(type='NORMAL')
    else:
        sc.cycles.samples = 1; bpy.ops.object.bake(type='EMIT')
    return np.array(im.pixels[:], dtype=np.float32).reshape(RES, RES, 4)

tc = nt.nodes.new('ShaderNodeTexCoord'); attr = nt.nodes.new('ShaderNodeAttribute'); attr.attribute_name = 'store'
sep = nt.nodes.new('ShaderNodeVectorMath'); sep.operation = 'ADD'; sep.inputs[1].default_value = (.5, .5, .5)
nt.links.new(tc.outputs['Object'], sep.inputs[0])
POS = run('pos', sep.outputs[0])[..., :3] - .5
NRM = run('nrm')[..., :3] * 2 - 1
STO = run('sto', attr.outputs['Fac'])[..., 0]
AO = run('ao')[..., 0]
cover = run('cov', None)  # emission black: alpha marks texels inside islands

# ---- paint the markings per texel
x, y, z = POS[..., 0], POS[..., 1], POS[..., 2]
up = NRM[..., 2]
mask = np.zeros((RES, RES), np.float32); col = np.zeros((RES, RES, 3), np.float32)
def put(m, rgb):
    global mask, col
    m = np.clip(m, 0, 1); rgb = np.array(rgb, np.float32)
    col = col * (1 - m[..., None]) + rgb * m[..., None]; mask = np.maximum(mask, m)
def srgb2lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def star_inside(px, py, cx, cy, R, rot=0.0):
    """5-point star (inner radius 0.382 R) as a polygon; even-odd test, vectorised"""
    pts = [(cx + (R if i % 2 == 0 else R * .382) * math.sin(rot + i * math.pi / 5), cy + (R if i % 2 == 0 else R * .382) * math.cos(rot + i * math.pi / 5)) for i in range(10)]
    ins = np.zeros(px.shape, bool)
    for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
        c = ((y1 > py) != (y2 > py)) & (px < (x2 - x1) * (py - y1) / (y2 - y1 + 1e-9) + x1)
        ins ^= c
    return ins.astype(np.float32)
top = (up > .35).astype(np.float32)
ymax, ymin = y[cover[..., 3] > 0].max(), y[cover[..., 3] > 0].min()
if 'radome' in C:  # light grey nose cone, soft edge
    put(np.clip((y - (ymax - C['radome'])) / .012, 0, 1), srgb2lin('#b9b8ad'))
if C.get('soot'):  # exhaust soot fading forward from the tail
    put(np.clip((ymin + .1 - y) / .1, 0, 1) * .55 * (np.abs(x) < .09), srgb2lin('#15130f'))
if 'star' in C:
    sx, sy, R = C['star']
    for s in (-1, 1):
        ring = star_inside(x, y, s * sx, sy, R * 1.22) * top
        red = star_inside(x, y, s * sx, sy, R) * top
        put(ring, srgb2lin('#e9e6dc')); put(red, srgb2lin('#b3261e'))
put(STO, srgb2lin('#dcdcd4'))  # missiles: white bodies

ao = np.clip(AO, 0, 1) ** 1.3
ao = 1 - .7 * (1 - ao)
A = ao * (1 - mask)
RGB = col * mask[..., None] * ao[..., None]
lin2srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, 1), 1 / 2.4) - .055)
pix = np.concatenate([lin2srgb(RGB), A[..., None]], -1).astype(np.float32)
pix[cover[..., 3] <= 0] = (0, 0, 0, 1)

det = bpy.data.images.new(KEY + '_detail', RES, RES, alpha=True)
det.colorspace_settings.name = 'sRGB'; det.alpha_mode = 'STRAIGHT'
det.pixels[:] = pix.ravel()
png = os.path.join(os.path.dirname(OUT), KEY + '_detail.png')
det.filepath_raw = png; det.file_format = 'PNG'; det.save()

# ---- back to the role materials (main / sec / acc / glass / dark), each carrying the detail texture
air.data.materials.clear()
for m in orig_mats:
    m.use_nodes = True; t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    tx = t.nodes.new('ShaderNodeTexImage'); tx.image = det
    t.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    air.data.materials.append(m)
bpy.data.materials.remove(bake)
air.data.attributes.remove(air.data.attributes['store'])
tris = sum(len(p.vertices) - 2 for p in air.data.polygons)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True,
                          export_image_format='AUTO', export_yup=True)
if BLEND: bpy.ops.wm.save_as_mainfile(filepath=BLEND)
msg = 'REMASTER %s tris %d bytes %d islands-ok' % (KEY, tris, os.path.getsize(OUT)); print(msg); open(OUT + '.log', 'w').write(msg)
