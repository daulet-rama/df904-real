import numpy as np
from pygltflib import GLTF2

g = GLTF2().load("source/meshy.glb")
blob = g.binary_blob()
p = g.meshes[0].primitives[0]


def get(ix, k):
    a = g.accessors[ix]
    b = g.bufferViews[a.bufferView]
    return np.frombuffer(
        blob,
        dtype={5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a.componentType],
        count=a.count * k,
        offset=(a.byteOffset or 0) + (b.byteOffset or 0),
    ).reshape(-1, k)


v = get(p.attributes.POSITION, 3).copy()
n = get(p.attributes.NORMAL, 3).copy()
t = get(p.attributes.TEXCOORD_0, 2)
f = get(p.indices, 1).reshape(-1, 3)
v *= np.array([2.175, 2.15, 2.162])
v += np.array([0.258, 1.384, 0])
vc = v[f].mean(axis=1)
x, y, z = vc.T
Z = abs(z)


def image_data(i):
    view = g.bufferViews[g.images[i].bufferView]
    offset = view.byteOffset or 0
    return blob[offset : offset + view.byteLength]
