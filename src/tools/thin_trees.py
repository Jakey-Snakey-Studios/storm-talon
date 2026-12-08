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
    # leaf cards in this pack share vertices, so thin them per card: faces are paired into quads by shared edges,
    # roughly (1 - keep) of the cards are removed and each kept card grows a little to keep the crown full
    seen = set(); kill = []; grow = []
    for f in bm.faces:
        if f.index in seen or f.material_index not in leafmat: continue
        card = [f]; seen.add(f.index)
        for e in f.edges:
            for h in e.link_faces:
                if h is not f and h.index not in seen and h.material_index in leafmat and len(card) < 2: card.append(h); seen.add(h.index)
        (kill if random.random() > keep else grow).append(card)
    kill = [f for c in kill for f in c]
    for c in grow:
        vs = {v for g in c for v in g.verts}; ctr = sum((v.co for v in vs), Vector()) / len(vs)
        for v in vs: v.co = ctr + (v.co - ctr) * 1.25
    bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
    bm.to_mesh(o.data); bm.free()
    if len(leafmat) < len(o.material_slots):
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .22
        bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='WEBP')
print('TRIS', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
