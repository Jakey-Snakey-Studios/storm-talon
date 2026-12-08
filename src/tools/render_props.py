# Pre-renders Storm Talon's ground and sea units seen from straight above (Cycles), Raptor style.
# Sources: Quaternius tanks and trucks, Kenney boats (CC0), already in the game's models folder.
# Each is smoothed and bevelled, repainted (camo per biome, panel seams, grime), lit by the game's sun.
# Tanks render twice: hull without turret, turret alone (so the turret can still turn in game).
# Output: OUT/<key>_<variant>.png (+ <key>_<variant>_t.png turret) and props.json (turret pivot offset).
# Usage: python3 render_props.py OUTDIR
import bpy, math, os, sys, json
from mathutils import Vector
SRC = '/tmp/props_src/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/props_out'
HDRI = '/home/claude/apps/storm-talon/env/sky.exr'
RES = 192
CAMO = {'coast': ('#5a6640', '#3c4630', '#7e8a5c'), 'desert': ('#a68a5c', '#7c623e', '#c2a676'), 'arctic': ('#c9d0d6', '#7e8a96', '#e6ebef')}
UNITS = {  # key: (file, kind, variants)
    'tank1': ('tank1.glb', 'tank', CAMO), 'tank2': ('tank2.glb', 'tank', CAMO), 'tank3': ('tank3.glb', 'tank', CAMO), 'tank4': ('tank4.glb', 'tank', CAMO),
    'truck_q': ('truck_q.glb', 'truck', CAMO), 'truck_k': ('truck_k.glb', 'truck', CAMO), 'truckflat_k': ('truckflat_k.glb', 'truck', CAMO),
    'boat_speed': ('boat-speed-a.glb', 'boat', {'sea': ('#6c747c', '#3e454c', '#a9b1b8')}),
    'boat_tug': ('boat-tug-a.glb', 'boat', {'sea': ('#5b6670', '#2f363d', '#8c2e22')}),
    'ship_cargo': ('ship-cargo-a.glb', 'boat', {'sea': ('#4d5862', '#2a3036', '#8c2e22')}),
}

def hexc(h):
    h = h.lstrip('#'); return [(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)] + [1]

def paint(name, col, rough=.55, metal=.3):
    m = bpy.data.materials.new(name); nt = m.node_tree; n = nt.nodes; L = nt.links; p = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord')
    br = n.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = .9; br.inputs['Mortar Size'].default_value = .006; br.inputs['Brick Width'].default_value = 1.3; br.inputs['Row Height'].default_value = .6
    br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.92, .92, .92, 1); br.inputs['Mortar'].default_value = (.68, .68, .68, 1)
    L.new(tc.outputs['Object'], br.inputs['Vector'])
    gn = n.new('ShaderNodeTexNoise'); gn.inputs['Scale'].default_value = 2.5; gn.inputs['Detail'].default_value = 6; L.new(tc.outputs['Object'], gn.inputs['Vector'])
    gr = n.new('ShaderNodeMapRange'); gr.inputs['From Min'].default_value = .3; gr.inputs['From Max'].default_value = .75; gr.inputs['To Min'].default_value = .72; gr.inputs['To Max'].default_value = 1.08; L.new(gn.outputs['Fac'], gr.inputs['Value'])
    rgb = n.new('ShaderNodeRGB'); rgb.outputs[0].default_value = hexc(col)
    m1 = n.new('ShaderNodeMix'); m1.data_type = 'RGBA'; m1.blend_type = 'MULTIPLY'; m1.inputs['Factor'].default_value = 1
    L.new(rgb.outputs[0], m1.inputs['A']); L.new(br.outputs['Color'], m1.inputs['B'])
    m2 = n.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs['Factor'].default_value = 1
    cc = n.new('ShaderNodeCombineColor')
    for i in range(3): L.new(gr.outputs['Result'], cc.inputs[i])
    L.new(m1.outputs['Result'], m2.inputs['A']); L.new(cc.outputs[0], m2.inputs['B']); L.new(m2.outputs['Result'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    return m

def lum(c): return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]

def load(key, var):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f, kind, vs = UNITS[key]; c = vs[var]
    bpy.ops.import_scene.gltf(filepath=SRC + f)
    mats = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        for slot in o.material_slots:
            old = slot.material; nm = old.name if old else ''
            if nm not in mats:
                base = (old.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value if old and old.use_nodes and 'Principled BSDF' in old.node_tree.nodes else (.5, .5, .5, 1))
                L = lum(base); low = nm.lower()
                if kind == 'boat': col = '#b4bbc1' if L > .55 else c[0] if L > .12 else c[1]
                elif 'wheel' in low or 'track' in low or 'detail' in low or L < .03: col = '#2a2d30'
                elif 'dark' in low: col = c[1]
                elif 'light' in low: col = c[2]
                else: col = c[0]
                mats[nm] = paint(nm + var, col, .6 if kind != 'boat' else .45, .25)
            slot.material = mats[nm]
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_smooth(); o.select_set(False)
        b = o.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 2; b.limit_method = 'ANGLE'
        o.modifiers.new('w', 'WEIGHTED_NORMAL')
    return kind

def world_bbox(objs):
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    return mn, mx

def lights_cam(scale, ctr):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 40; s.cycles.use_denoising = True
    s.render.resolution_x = s.render.resolution_y = RES; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); s.world = w; nt = w.node_tree; env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
    nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = .4
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.6; sun.angle = math.radians(6); sun.color = (1, .93, .82)
    so = bpy.data.objects.new('sun', sun); s.collection.objects.link(so); so.rotation_euler = Vector((-.42, .5, .74)).normalized().to_track_quat('Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = scale
    co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); co.location = (ctr.x, ctr.y, 60); s.camera = co

def turret_objs():
    t = bpy.data.objects.get('turret')
    return t, ([c for c in t.children_recursive if c.type == 'MESH'] if t else [])

os.makedirs(OUT, exist_ok=True); meta = {}
for key, (f, kind, vs) in UNITS.items():
    for var in vs:
        load(key, var)
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        mn, mx = world_bbox(meshes); ctr = (mn + mx) / 2; scale = max(mx.x - mn.x, mx.y - mn.y) * 1.08
        lights_cam(scale, ctr)
        t, tobjs = turret_objs()
        for o in tobjs: o.hide_render = True
        bpy.context.scene.render.filepath = os.path.join(OUT, f'{key}_{var}.png'); bpy.ops.render.render(write_still=True)
        entry = {'scale': scale}
        if tobjs:
            for o in meshes: o.hide_render = o not in tobjs
            piv = t.matrix_world.translation
            bpy.context.scene.camera.location = (piv.x, piv.y, 60)
            bpy.context.scene.render.filepath = os.path.join(OUT, f'{key}_{var}_t.png'); bpy.ops.render.render(write_still=True)
            # pivot offset in three.js top-down terms: x right, z down the screen (Blender -Y)
            entry['turret'] = [(piv.x - ctr.x) / scale, -(piv.y - ctr.y) / scale]
        meta[key] = entry
json.dump(meta, open(os.path.join(OUT, 'props.json'), 'w'))
print('DONE')
