# Thins Quaternius Stylized Nature MegaKit trees (CC0) for a mobile web game seen from above:
# keeps about 45% of the leaf cards (each kept card grows a little so the crown stays full)
# and decimates the bark to 35%. Input/output: GLB. Usage: python3 thin_trees.py IN.glb OUT.glb [keep]
import bpy, bmesh, random, sys
from mathutils import Vector
src, dst = sys.argv[1], sys.argv[2]; keep = float(sys.argv[3]) if len(sys.argv) > 3 else .45
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
random.seed(7)
for o in [x for x in bpy.data.objects if x.type == 'MESH']:
    for i, s in enumerate(o.material_slots):
        m = s.material.name.lower() if s.material else ''
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    leafmat = {i for i, s in enumerate(o.material_slots) if s.material and 'leaf' in s.material.name.lower()}
    # islands of leaf faces
    seen = set(); kill = []
    for f in bm.faces:
        if f.index in seen or f.material_index not in leafmat: continue
        stack = [f]; isl = []
        while stack:
            g = stack.pop()
            if g.index in seen: continue
            seen.add(g.index); isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen and h.material_index in leafmat: stack.append(h)
        if random.random() > keep: kill.extend(isl)
        else:
            vs = {v for g in isl for v in g.verts}; c = sum((v.co for v in vs), Vector()) / len(vs)
            for v in vs: v.co = c + (v.co - c) * 1.28
    bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
    bm.to_mesh(o.data); bm.free()
    if len(leafmat) < len(o.material_slots):
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .5
        bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='WEBP')
print('TRIS', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
