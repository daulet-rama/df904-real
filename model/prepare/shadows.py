import subprocess
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image, ImageFilter

s = trimesh.load_scene(".build/real.glb")
parts = []
for node in s.graph.nodes_geometry:
    m, key = s.graph.get(node)
    if node.startswith("weight") or node == "pin":
        continue
    parts.append(s.geometry[key].copy().apply_transform(m))
body = trimesh.util.concatenate(parts)
body.vertices[:, 1] -= 0.014
f = np.array(body.faces, dtype=np.uint32)
v = np.array(body.vertices, dtype=np.float32)
data = (
    np.array([len(v), len(f)], np.int32).tobytes()
    + v.tobytes()
    + np.zeros_like(v).tobytes()
    + f.tobytes()
)
Path(".build").mkdir(exist_ok=True)
print(v.shape, f.shape)
subprocess.run([".build/ambient"], input=data, stdout=subprocess.DEVNULL, check=True)
alpha = Image.frombytes("L", (512, 512), Path(".build/ground.bin").read_bytes()).filter(
    ImageFilter.GaussianBlur(1.1)
)
im = Image.new("RGBA", (512, 512), (16, 19, 23, 0))
im.putalpha(alpha)
im.save("public/ground.png", optimize=True)
