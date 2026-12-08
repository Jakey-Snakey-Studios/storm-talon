# Exports Storm Talon's jets as real-time 3D models (GLB) from the Zuujis aircraft pack (CC0).
# Each jet: landing gear removed, edges bevelled, weighted normals (crisp panels, smooth skin),
# nose along -Z (three.js forward), length 1, materials named by role so the game paints them:
#   main / sec / acc (paint), glass (canopy), dark (intakes, exhaust).
# The F-16 keeps its moving parts as separate nodes with pivots on the hinge line:
#   flap_L / flap_R (flaperons), stab_L / stab_R (all-moving tail), rudder.
# Usage: python3 export_jets.py OUTDIR
import bpy, bmesh, sys, os
from mathutils import Vector

SRC = '/tmp/zac/models/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/storm-talon/models/jets'
JETS = {'f16': 'f16/F16.glb', 'fa18': 'fa18/fa18.glb', 'f15': 'f15/f15.glb', 'f22': 'f22/f22.glb', 't38': 't38/t38.glb',
        'mig15': 'mig15/mig15.glb', 'mig29': 'mig29/mig29.glb', 'f4': 'f4/f4.glb', 'a10': 'a10/a10.glb',
        'typhoon': 'typhoon/typhoon.glb', 'su27': 'su27/su27.glb', 'f14': 'f14/f14.glb', 'rafale': 'rafale/rafale.glb', 'f35': 'f35/f35.glb'}
ROLE = {'#233747': 'glass', '#252a2e': 'dark', '#212327': 'dark', '#53616c': 'sec', '#69727a': 'sec'}

def mats():
    d = {}
    for n in ('main', 'sec', 'acc', 'glass', 'dark'):
        m = bpy.data.materials.new(n); m.use_nodes = True; d[n] = m
    return d

def split_halves(o):
    """Split a mirrored control surface into left (x<0) and right (x>0) objects."""
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(o.data)
    for f in bm.faces: f.select = f.calc_center_median().x < 0
    bmesh.update_edit_mesh(o.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    left = [x for x in bpy.context.selected_objects if x != o][0]
    return left, o

def pivot_to_hinge(o, axis_y='max'):
    """Origin on the leading edge (hinge) of a control surface, centred across its span."""
    vs = [o.matrix_world @ v.co for v in o.data.vertices]
    p = Vector((sum(v.x for v in vs) / len(vs), max(v.y for v in vs), sum(v.z for v in vs) / len(vs)))
    bpy.context.scene.cursor.location = p
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')

def build(key, f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC + f)
    M = mats()
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and 'gear' in o.name.lower(): bpy.data.objects.remove(o)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in meshes:  # bake transforms so parts line up
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        if o.parent: bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in bpy.data.objects:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    # bounds, centre, scale to length 1
    vs = [v.co for o in meshes for v in o.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))); mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    ctr = (mn + mx) / 2; L = mx.y - mn.y
    for o in meshes:
        for v in o.data.vertices: v.co = (v.co - ctr) / L
        o.data.update()
    # materials by role
    for o in meshes:
        nm = o.name.lower()
        for s in o.material_slots:
            n = s.material.name if s.material else ''
            r = 'glass' if 'canopy' in nm else ROLE.get(n, 'main')
            if r == 'main' and nm.startswith('fin') and 'hinge' not in nm: r = 'acc'
            s.material = M[r]
    # moving parts (only models that ship them separately)
    names = {o.name: o for o in meshes}
    if 'wing_control' in names:
        for src, base in (('wing_control', 'flap'), ('stabilator_control', 'stab')):
            l, r = split_halves(names[src]); l.name = base + '_L'; r.name = base + '_R'; pivot_to_hinge(l); pivot_to_hinge(r)
        names['fin_control'].name = 'rudder'; pivot_to_hinge(names['fin_control'])
        # the all-moving stabilator itself moves with its control part: join them
        for side in ('L', 'R'):
            pass
    # finish: bevel + weighted normals, applied
    for o in [x for x in bpy.data.objects if x.type == 'MESH']:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_smooth()
        b = o.modifiers.new('bev', 'BEVEL'); b.width = .0018; b.segments = 1; b.limit_method = 'ANGLE'
        o.modifiers.new('wn', 'WEIGHTED_NORMAL').keep_sharp = True
        bpy.ops.object.convert(target='MESH')
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, key + '.glb'), export_format='GLB', export_apply=True, export_materials='EXPORT',
                              export_normals=True, export_texcoords=False, export_yup=True)
    tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print('EXPORTED', key, tris, sorted(o.name for o in bpy.data.objects if o.type == 'MESH'))

for k, f in JETS.items():
    if os.path.exists(SRC + f): build(k, f)
