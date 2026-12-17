"""Run from project root with blender --background --factory-startup --python model/blender.py."""

from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(".build/real.glb").resolve()))
scene = bpy.context.scene
tractor = list(scene.objects)
for obj in tractor:
    if obj.type != "MESH":
        continue
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    if obj.name.startswith("weight") or obj.name == "pin":
        obj.hide_render = True
        obj.hide_set(True)
    if obj.name == "hood":
        obj.rotation_mode = "XYZ"
        scene.cursor.location = (-0.114, 0, 1.733)
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        for frame, angle in [(1, 0), (42, 1.091), (78, 1.091), (120, 0)]:
            obj.rotation_euler[1] = angle
            obj.keyframe_insert(data_path="rotation_euler", frame=frame)
    else:
        bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
scene.cursor.location = (0, 0, 0)
scene.frame_set(1)
scene.frame_start = 1
scene.frame_end = 120
scene.render.fps = 30
scene.world = bpy.data.worlds.new("Studio")
if not scene.world.use_nodes:
    scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.86, 0.92, 1, 1)
bg.inputs[1].default_value = 0.54
studio = bpy.data.collections.new("Studio")
scene.collection.children.link(studio)


def place(data, name, pos, target):
    ob = bpy.data.objects.new(name, data)
    studio.objects.link(ob)
    ob.location = pos
    ob.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    return ob


def softbox(name, p, power, d):
    data = bpy.data.lights.new(name, type="AREA")
    data.energy = power
    data.shape = "DISK"
    data.size = d
    place(data, name, p, (0, 0, 1.2))


softbox("Softbox A", (-3.8, -4.2, 7), 740, 5)
softbox("Softbox B", (4, -1.2, 5), 550, 4)
softbox("Rim", (-1, 4, 4.8), 900, 3)
cam = bpy.data.cameras.new("Product")
cam.lens = 63
scene.camera = place(cam, "Camera", (-7.05, 6.83, 2.76), (0, 0, 1.39))
scene.render.engine = "CYCLES"
scene.cycles.samples = 32
scene.render.resolution_x = 1600
scene.render.resolution_y = 1100
scene.render.resolution_percentage = 100
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.008))
ground = bpy.context.object
ground.name = "Floor"
for coll in list(ground.users_collection):
    coll.objects.unlink(ground)
studio.objects.link(ground)
bpy.ops.object.select_all(action="DESELECT")
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.shading.color_type = "MATERIAL"
        area.spaces.active.overlay.show_overlays = False
scene.render.filepath = "//DF904.png"
print("Tractor objects", len(tractor), [obj.name for obj in tractor if obj.name == "hood"])
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(Path("DF904-Meshy.blend").resolve()), compress=True)
