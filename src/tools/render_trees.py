# Pre-renders tree canopies seen from above (Cycles) for Storm Talon: leafy clumps built in Blender,
# displaced with noise, coloured from the ambientCG Grass005/Grass004 photos, lit by the game's sun.
# Output: OUT/trees_<set>.png, a row of 6 variants (256 px each) with transparent background.
import bpy, math, random, sys, os
from mathutils import Vector
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/trees_out'
TEX = '/tmp/t4/'   # unzipped ambientCG sets
SETS = {  # name: (leaf colour tint, clump count, radius, pine?)
    'broad': ((.75, 1.0, .55), 26, 1.0, False),
    'dry':   ((1.05, .82, .42), 14, .75, False),
    'pine':  ((.5, .72, .55), 0, .9, True),
}
SIZE = 256; N = 6

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = True
    s.render.resolution_x = s.render.resolution_y = SIZE; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); s.world = w; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .68, .85, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .45
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = math.radians(6); sun.color = (1, .93, .82)
    so = bpy.data.objects.new('sun', sun); s.collection.objects.link(so)
    so.rotation_euler = Vector((-.42, .5, .74)).normalized().to_track_quat('Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.6
    co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); co.location = (0, 0, 20); s.camera = co

def leaf_mat(tint, seed):
    m = bpy.data.materials.new('leaf'); nt = m.node_tree; n = nt.nodes; L = nt.links; p = n['Principled BSDF']
    img = n.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(TEX + 'Grass005/Grass005_1K-JPG_Color.jpg'); img.projection = 'BOX'; img.projection_blend = .3
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.2, 2.2, 2.2); mp.inputs['Location'].default_value = (seed * .37, seed * .11, 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], img.inputs['Vector'])
    tn = n.new('ShaderNodeRGB'); tn.outputs[0].default_value = (*tint, 1)
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
    L.new(img.outputs['Color'], mix.inputs['A']); L.new(tn.outputs[0], mix.inputs['B'])
    # every leaf a slightly different shade (particle random), so the canopy reads as foliage, not clay
    pi_ = n.new('ShaderNodeParticleInfo'); oi = n.new('ShaderNodeObjectInfo')
    rr = n.new('ShaderNodeMath'); rr.operation = 'ADD'; L.new(pi_.outputs['Random'], rr.inputs[0]); L.new(oi.outputs['Random'], rr.inputs[1])
    fr = n.new('ShaderNodeMath'); fr.operation = 'FRACT'; L.new(rr.outputs[0], fr.inputs[0])
    vr = n.new('ShaderNodeMapRange'); vr.inputs['To Min'].default_value = .6; vr.inputs['To Max'].default_value = 1.35; L.new(fr.outputs[0], vr.inputs['Value'])
    vm = n.new('ShaderNodeMix'); vm.data_type = 'RGBA'; vm.blend_type = 'MULTIPLY'; vm.inputs['Factor'].default_value = 1
    cc = n.new('ShaderNodeCombineColor'); 
    for i in range(3): L.new(vr.outputs['Result'], cc.inputs[i])
    L.new(mix.outputs['Result'], vm.inputs['A']); L.new(cc.outputs[0], vm.inputs['B']); mix = vm
    # sunlit tops lighter, inner gaps darker (ambient occlusion)
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .5
    L.new(mix.outputs['Result'], ao.inputs['Color'])
    aom = n.new('ShaderNodeMix'); aom.data_type = 'RGBA'; aom.blend_type = 'MULTIPLY'; aom.inputs['Factor'].default_value = .65
    L.new(ao.outputs['Color'], aom.inputs['A']); L.new(ao.outputs['AO'], aom.inputs['Factor'])
    L.new(mix.outputs['Result'], aom.inputs['B'])
    L.new(aom.outputs['Result'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .75; p.inputs['Subsurface Weight'].default_value = .15
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 28; nz.inputs['Detail'].default_value = 4
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .8; L.new(nz.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def clump(loc, r, mat, detail=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=r, location=loc)
    o = bpy.context.active_object; o.data.materials.append(mat)
    tx = bpy.data.textures.new('n', 'CLOUDS'); tx.noise_scale = r * .45
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = r * .5; d.mid_level = .5
    bpy.ops.object.shade_smooth(); return o

def leaf_obj(mat):
    # one leaf: a pointed oval with a slight fold, used as the particle instance
    bpy.ops.mesh.primitive_circle_add(vertices=10, radius=1, fill_type='NGON', location=(60, 60, 0))
    lf = bpy.context.active_object; lf.scale = (.42, 1, 1); bpy.ops.object.transform_apply(scale=True)
    lf.data.materials.append(mat); lf.name = 'leaf'; return lf

def add_leaves(o, leaf, count, size):
    # small leaf clusters scattered over the upper surface of a clump (no particle system: plain joined geometry)
    c = o.location; r = o.dimensions.x / 2; bm_objs = []
    for _ in range(count // 10):
        th = random.random() * math.tau; ph = math.acos(random.uniform(.05, 1))
        p = c + Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph))) * r * .92
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=size * random.uniform(.8, 1.5), location=p)
        b = bpy.context.active_object; b.data.materials.append(o.data.materials[0]); b.scale = (1, random.uniform(.6, 1), random.uniform(.5, .8)); b.rotation_euler = (random.random(), random.random(), random.random() * 6)
        bm_objs.append(b)
    for b in bm_objs: b.select_set(True)
    bpy.context.view_layer.objects.active = bm_objs[0]; bpy.ops.object.join(); bpy.ops.object.shade_flat()

def tree(kind, seed):
    random.seed(seed); tint, n, R, pine = SETS[kind]
    mat = leaf_mat(tint, seed); leaf = leaf_obj(mat)
    if pine:
        # pines from above: stacked star-shaped tiers, darker towards the middle
        for t in range(5):
            h = t * .35; rr = R * (1 - t * .17)
            for k in range(9):
                a = k / 9 * math.tau + random.random() * .3 + t
                c = clump((math.cos(a) * rr * .55, math.sin(a) * rr * .55, h), rr * .32, mat, 2); add_leaves(c, leaf, 160, .07)
            clump((0, 0, h + .1), rr * .38, mat, 2)
    else:
        for k in range(n):
            a = random.random() * math.tau; d = math.sqrt(random.random()) * R * .62
            z = (1 - d / R) * .6 * R + random.random() * .2
            c = clump((math.cos(a) * d, math.sin(a) * d, z), R * random.uniform(.26, .4), mat, 2)
            add_leaves(c, leaf, 420, .1)

os.makedirs(OUT, exist_ok=True)
for kind in SETS:
    for i in range(N):
        setup(); tree(kind, i * 17 + len(kind))
        bpy.context.scene.render.filepath = os.path.join(OUT, f'{kind}_{i}.png'); bpy.ops.render.render(write_still=True)
print('DONE')
