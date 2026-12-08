# Pre-renders Storm Talon's jets (Raptor-style pre-rendered sprites, done with Cycles).
# Source meshes: Zuujis free game assets, aircraft pack (CC0). Each jet is smoothed and bevelled, painted
# (panel lines, wear, camo for the enemy), lit by the game's sun (upper left) and a sky HDRI, then rendered:
#   - a top-down strip of 7 bank angles (for flight)
#   - a 24-frame turntable at a 3/4 view (for the hangar, scrubbed by dragging)
# Usage: python3 render_jets.py OUTDIR [keys...]
import bpy, math, os, sys, json
from mathutils import Vector

SRC = '/tmp/zac/models/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/jets_out'
ONLY = sys.argv[2:]
HDRI = '/home/claude/apps/storm-talon/env/sky.exr'
BANKS = [-40, -26, -13, 0, 13, 26, 40]
TOP = 256          # top-down cell size
HERO = 384         # turntable cell size
HERO_N = 24

# key: (file, paint scheme, turntable?)
JETS = {
    'f16':   ('f16/F16.glb', 'player_grey', True),
    'fa18':  ('fa18/fa18.glb', 'player_navy', True),
    'f15':   ('f15/f15.glb', 'player_dark', True),
    'f22':   ('f22/f22.glb', 'player_stealth', True),
    't38':   ('t38/t38.glb', 'player_grey', False),
    'mig15': ('mig15/mig15.glb', 'enemy_olive', False),
    'mig29': ('mig29/mig29.glb', 'enemy_desert', False),
    'f4':    ('f4/f4.glb', 'enemy_camo', False),
    'a10':   ('a10/a10.glb', 'enemy_olive', False),
    'typhoon': ('typhoon/typhoon.glb', 'enemy_red', False),
    'su27':  ('su27/su27.glb', 'enemy_red', False),
}
# main, secondary, accent (linear-ish sRGB hex), camo
PAINT = {
    'player_grey':    ('#8d98a2', '#626d77', '#2f8fd8', None),
    'player_navy':    ('#8b98a6', '#5d6a77', '#e8a020', None),
    'player_dark':    ('#6f7a84', '#4e5862', '#2f8fd8', None),
    'player_stealth': ('#5f666c', '#4a5157', '#d8a030', None),
    'enemy_olive':    ('#5a5f3a', '#3e4228', '#8c2e22', ('#5a5f3a', '#3e4228', '#6f6a48')),
    'enemy_desert':   ('#9a8460', '#6e5c40', '#8c2e22', ('#9a8460', '#7a6446', '#b5a07a')),
    'enemy_camo':     ('#55603d', '#3b4229', '#8c2e22', ('#55603d', '#6d6146', '#2f3524')),
    'enemy_red':      ('#6a6f74', '#4a3a36', '#b03a2a', ('#6a6f74', '#8c2e22', '#4a4f54')),
}

def hexc(h, a=1):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x ** 2.2 for x in c] + [a]

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def paint_mat(name, base, sec, camo, kind):
    m = bpy.data.materials.new(name); nt = m.node_tree; nodes = nt.nodes; links = nt.links
    p = nodes['Principled BSDF']
    tc = nodes.new('ShaderNodeTexCoord')
    # colour: camo blobs (enemy) or solid paint, with a slightly darker secondary tone along panel noise
    if camo:
        n1 = nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = .35; n1.inputs['Detail'].default_value = 2
        links.new(tc.outputs['Object'], n1.inputs['Vector'])
        ramp = nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
        e = ramp.color_ramp.elements; e[0].position = 0; e[0].color = hexc(camo[0]); e[1].position = .46; e[1].color = hexc(camo[1])
        e3 = e.new(.6); e3.color = hexc(camo[2])
        links.new(n1.outputs['Fac'], ramp.inputs['Fac']); col = ramp.outputs['Color']
    else:
        rgb = nodes.new('ShaderNodeRGB'); rgb.outputs[0].default_value = hexc(base); col = rgb.outputs[0]
    # panel lines: straight seams (brick mortar in the model's own space), the way real airframes are skinned
    br = nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = .55; br.inputs['Mortar Size'].default_value = .012
    br.inputs['Mortar Smooth'].default_value = .3; br.inputs['Brick Width'].default_value = 1.6; br.inputs['Row Height'].default_value = .7; br.offset = .5
    br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.93, .93, .93, 1); br.inputs['Mortar'].default_value = (0, 0, 0, 1)
    links.new(tc.outputs['Object'], br.inputs['Vector'])
    lines = nodes.new('ShaderNodeMapRange'); lines.inputs['From Min'].default_value = 0; lines.inputs['From Max'].default_value = 1
    lines.inputs['To Min'].default_value = .62; lines.inputs['To Max'].default_value = 1
    links.new(br.outputs['Color'], lines.inputs['Value'])
    # grime / wear
    gn = nodes.new('ShaderNodeTexNoise'); gn.inputs['Scale'].default_value = 3; gn.inputs['Detail'].default_value = 6
    links.new(tc.outputs['Object'], gn.inputs['Vector'])
    gr = nodes.new('ShaderNodeMapRange'); gr.inputs['From Min'].default_value = .35; gr.inputs['From Max'].default_value = .75; gr.inputs['To Min'].default_value = .82; gr.inputs['To Max'].default_value = 1.05
    links.new(gn.outputs['Fac'], gr.inputs['Value'])
    mul = nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
    links.new(col, mul.inputs['A']); comb = nodes.new('ShaderNodeMath'); comb.operation = 'MULTIPLY'
    links.new(lines.outputs['Result'], comb.inputs[0]); links.new(gr.outputs['Result'], comb.inputs[1])
    cc = nodes.new('ShaderNodeCombineColor');
    for i in range(3): links.new(comb.outputs[0], cc.inputs[i])
    links.new(cc.outputs[0], mul.inputs['B'])
    links.new(mul.outputs['Result'], p.inputs['Base Color'])
    p.inputs['Metallic'].default_value = .35 if kind != 'glass' else 0
    p.inputs['Roughness'].default_value = .48
    bump = nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .6
    links.new(lines.outputs['Result'], bump.inputs['Height']); links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def simple_mat(name, color, rough, metal, coat=0):
    m = bpy.data.materials.new(name); p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = hexc(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if coat: p.inputs['Coat Weight'].default_value = coat
    return m

def build(key):
    clear()
    f, scheme, hero = JETS[key]; base, sec, acc, camo = PAINT[scheme]
    bpy.ops.import_scene.gltf(filepath=SRC + f)
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and 'gear' in o.name.lower(): bpy.data.objects.remove(o)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    m_main = paint_mat('main', base, sec, camo, 'paint'); m_sec = paint_mat('sec', sec, sec, None, 'paint')
    m_glass = simple_mat('glass', '#1a2a3a', .05, .0, coat=1); m_dark = simple_mat('dark', '#24282c', .45, .7)
    m_acc = paint_mat('acc', acc, acc, None, 'paint')
    for o in meshes:
        for i, slot in enumerate(o.material_slots):
            n = slot.material.name if slot.material else ''
            if 'canopy' in o.name.lower() or n == '#233747': slot.material = m_glass
            elif n in ('#252a2e', '#212327'): slot.material = m_dark
            elif n in ('#53616c', '#69727a'): slot.material = m_sec
            elif 'fin' in o.name.lower() and 'hinge' not in o.name.lower() and 'control' not in o.name.lower(): slot.material = m_acc if not camo else m_main
            else: slot.material = m_main
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.shade_smooth()
        bev = o.modifiers.new('bev', 'BEVEL'); bev.width = .03; bev.segments = 2; bev.limit_method = 'ANGLE'; bev.harden_normals = False
        sm = o.modifiers.new('sm', 'WEIGHTED_NORMAL')
        o.select_set(False)
    # centre and orient: nose along +Y in the source
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in meshes:
        if o.name not in bpy.data.objects: continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    root = bpy.data.objects.new('root', None); bpy.context.scene.collection.objects.link(root)
    ctr = (mn + mx) / 2
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.parent is None: o.parent = root; o.location -= ctr
    span = max(mx.x - mn.x, mx.y - mn.y) * 1.08; length = mx.y - mn.y
    return root, span, length, hero

def scene_setup(res):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 40; s.cycles.use_denoising = True
    try: s.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    s.render.resolution_x = s.render.resolution_y = res; s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'None'
    w = bpy.data.worlds.new('w'); s.world = w; nt = w.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
    nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = .4
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.6; sun.angle = math.radians(6); sun.color = (1, .93, .82)
    so = bpy.data.objects.new('sun', sun); s.collection.objects.link(so)
    # game sun comes from the upper left of the screen and above (screen up = +Y here)
    d = Vector((-.42, .5, .74)).normalized(); so.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()

def camera_top(span):
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = span
    co = bpy.data.objects.new('c', cam); bpy.context.scene.collection.objects.link(co)
    co.location = (0, 0, 40); co.rotation_euler = (0, 0, 0); bpy.context.scene.camera = co; return co

def render_to(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

os.makedirs(OUT, exist_ok=True)
meta = {}
mp = os.path.join(OUT, 'jets.json')
if os.path.exists(mp): meta = json.load(open(mp))
HERO_ONLY = os.environ.get('HERO_ONLY') == '1'
for key in (ONLY or JETS.keys()):
    root, span, length, hero = build(key)
    scene_setup(TOP); cam = camera_top(span)
    for i, b in enumerate([] if HERO_ONLY else BANKS):
        root.rotation_euler = (0, math.radians(b), 0)
        render_to(os.path.join(OUT, f'{key}_b{i}.png'))
    meta.setdefault(key, {}).update({'span': span / length, 'banks': BANKS})
    if hero:
        bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = HERO
        cam.data.ortho_scale = span * 1.05
        el = math.radians(20)  # matches the hangar camera's height above the pad
        cam.location = (0, -span * 3 * math.cos(el), span * 3 * math.sin(el)); cam.rotation_euler = (math.radians(90) - el, 0, 0)
        for i in range(HERO_N):
            root.rotation_euler = (0, 0, math.radians(i * 360 / HERO_N + 180))
            render_to(os.path.join(OUT, f'{key}_h{i:02d}.png'))
    json.dump(meta, open(mp, 'w'))
print('DONE')
