# Writes base64 .json copies of every .glb and .exr (for Claude artifact previews, which can't serve those types).
# Water boats are re-packed first so their texture is inside the GLB. Usage: python3 pack_b64.py (from the game folder)
import base64, json, pathlib, subprocess
root = pathlib.Path(__file__).resolve().parents[2]
for p in list(root.glob('models/**/*.glb')) + list(root.glob('env/*.exr')):
    out = p.with_name(p.name + '.json'); out.write_text(json.dumps({'b64': base64.b64encode(p.read_bytes()).decode()}))
    print(out.relative_to(root), out.stat().st_size)
