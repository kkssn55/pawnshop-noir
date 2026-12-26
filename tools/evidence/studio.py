"""The photo studio: the scans of the game, lit like its counter, seen through a macro lens."""

import json
import math
import os
from pathlib import Path

import bpy  # First: it brings bmesh and mathutils.
import bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

from paper import *

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
WORK = Path(os.environ.get("WORK", HERE / "work"))
# Where every clue lies on its scan, as the game places it
PLACES = json.loads((HERE / "places.json").read_text(encoding="utf-8"))
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # Three.js is Y up


def reset(samples=96, size=512, alpha=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces = 10
    c.transmission_bounces = 10
    c.transparent_max_bounces = 12
    c.caustics_refractive = True
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = alpha
    s.view_settings.view_transform = "Standard" if alpha else "AgX"
    if not alpha:
        s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if alpha else "RGB"
    s.render.threads_mode = "FIXED"
    s.render.threads = int(os.environ.get("THREADS", 4))
    return s


def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def rgb(h, k=1):
    v = [((h >> n) & 255) / 255 for n in (16, 8, 0)]
    return [((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) * k for x in v] + [1]


def material(name, color=0xFFFFFF, rough=0.4, metal=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color) if isinstance(color, int) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in extra.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m


def lamp(kind, color, power, where, size=1.0, target=(0, 0, 0), size_y=None):
    l = bpy.data.lights.new(kind, "AREA")
    l.color = rgb(color)[:3]
    l.energy = power
    l.shape = "RECTANGLE" if size_y else "DISK"
    l.size = size
    if size_y:
        l.size_y = size_y
    o = link(bpy.data.objects.new(kind, l))
    o.location = where
    o.rotation_euler = (Vector(target) - Vector(where)).to_track_quat("-Z", "Y").to_euler()
    return o


def world(dark, light, strength, seed=0.0):
    # A room to reflect: polished metal shows what stands around it
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    n = w.node_tree
    L = n.links.new
    tc = n.nodes.new("ShaderNodeTexCoord")
    no = n.nodes.new("ShaderNodeTexNoise")
    no.noise_dimensions = "4D"
    no.inputs["W"].default_value = seed
    no.inputs["Scale"].default_value = 1.7
    no.inputs["Detail"].default_value = 1.5
    r = n.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position = 0.42
    r.color_ramp.elements[1].position = 0.66
    r.color_ramp.elements[0].color = rgb(dark)
    r.color_ramp.elements[1].color = rgb(light)
    L(tc.outputs["Generated"], no.inputs["Vector"])
    L(no.outputs[0], r.inputs[0])
    L(r.outputs[0], n.nodes["Background"].inputs[0])
    n.nodes["Background"].inputs[1].default_value = strength
    # Behind the item it is dark
    lp = n.nodes.new("ShaderNodeLightPath")
    mx = n.nodes.new("ShaderNodeMixShader")
    bg = n.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = rgb(dark)
    bg.inputs[1].default_value = 0.6
    L(lp.outputs["Is Camera Ray"], mx.inputs[0])
    L(n.nodes["Background"].outputs[0], mx.inputs[1])
    L(bg.outputs[0], mx.inputs[2])
    L(mx.outputs[0], next(x for x in n.nodes if x.type == "OUTPUT_WORLD").inputs[0])
    return w


def scan(model):
    bpy.ops.import_scene.gltf(filepath=str(WORK / "scans" / (model + ".glb")))
    mesh = max((o for o in bpy.context.scene.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
    m = PLACES[model]["matrix"]
    mesh.parent = None
    mesh.matrix_world = C @ Matrix([m[i::4] for i in range(4)]) @ C.inverted()
    bpy.context.view_layer.update()
    return mesh


def place(model, clue):
    p = next(c for c in PLACES[model]["clues"] if c["id"] == clue)
    q = p["q"]
    # Local X right, Y up, Z out of the surface, as the game projects its picture
    frame = C @ Matrix.LocRotScale(Vector(p["p"]), Quaternion((q[3], q[0], q[1], q[2])), None)
    return frame, p


def camera(frame, distance, lens=85, tilt=(0, 0), fstop=None, shift=(0, 0), focus=None):
    cam = bpy.data.cameras.new("cam")
    o = link(bpy.data.objects.new("cam", cam))
    cam.lens = lens
    cam.sensor_width = 36
    r = Matrix.Rotation(tilt[0], 4, "Y") @ Matrix.Rotation(-tilt[1], 4, "X")
    o.matrix_world = frame @ Matrix.Translation((shift[0], shift[1], 0)) @ r @ Matrix.Translation((0, 0, distance))
    cam.clip_start = 0.01
    if fstop:
        cam.dof.use_dof = True
        cam.dof.focus_distance = focus or distance
        cam.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o
    return o


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def picture(name, rgba, colour=True):
    a = np.dstack([rgba] * 3 + [np.ones_like(rgba)]) if rgba.ndim == 2 else rgba
    h, w = a.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Linear Rec.709"
    px = a.astype("float32").copy()
    if colour:
        px[..., :3] = np.where(px[..., :3] <= 0.04045, px[..., :3] / 12.92, ((px[..., :3] + 0.055) / 1.055) ** 2.4)
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(px[::-1].ravel())
    img.update()
    return img


def textured(m, img, socket, alpha=False, vector=None):
    n = m.node_tree
    t = n.nodes.new("ShaderNodeTexImage")
    t.image = img
    t.extension = "EXTEND"
    if vector is not None:
        n.links.new(vector, t.inputs[0])
    b = n.nodes["Principled BSDF"]
    n.links.new(t.outputs["Alpha" if alpha else "Color"], b.inputs[socket])
    return t


def obj(name, verts, faces, mat, smooth_=True, uv=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    if uv is not None:
        layer = me.uv_layers.new()
        idx = np.empty(len(me.loops), "i")
        me.loops.foreach_get("vertex_index", idx)
        layer.uv.foreach_set("vector", np.asarray(uv, "f")[idx].ravel())
    if smooth_:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if mat:
        me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def relief(name, height, size, mat, floor=None, step=1):
    # A height map as a surface. Faces below the floor are left out.
    H = height[::step, ::step]
    h, w = H.shape
    x, y = grid(h, w)
    verts = np.stack([x * size[0] / 2, y * size[1] / 2, H], -1).reshape(-1, 3)
    uv = np.stack([x * 0.5 + 0.5, y * 0.5 + 0.5], -1).reshape(-1, 2)
    i = np.arange(h * w).reshape(h, w)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    if floor is not None:
        f = floor[::step, ::step].ravel()
        q = q[f[q].any(1)]
    return obj(name, verts, q, mat, True, uv)


def tube(name, points, radius, mat, taper=None, sides=10):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 1
    cu.bevel_resolution = max(1, sides // 4)
    cu.use_fill_caps = True
    s = cu.splines.new("POLY")
    s.points.add(len(points) - 1)
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1)
        s.points[i].radius = radius * (taper(i / (len(points) - 1)) if taper else 1)
    s.use_smooth = True
    cu.materials.append(mat)
    return link(bpy.data.objects.new(name, cu))


def curve(points, n=80):
    # Catmull-Rom through the given points
    P = [np.array(p, float) for p in points]
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n // (len(P) - 3), endpoint=False):
            a, b, c, d = P[i - 1 : i + 3]
            out.append(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
            )
    return out + [P[-2]]


def ball(name, where, radius, mat, scale=(1, 1, 1), detail=4, rough=0, seed=0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=radius)
    if rough:
        r = rng(seed)
        for v in bm.verts:
            v.co *= 1 + rough * r.normal()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    if not rough:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = link(bpy.data.objects.new(name, me))
    o.location = where
    o.scale = scale
    return o


# ---- on the item -------------------------------------------------------------
def settle(objects, frame, scan=None, lift=0.0):
    # Put things on the scan. Every point keeps its height above the real surface.
    inv = frame.inverted()
    tree = None
    if scan:
        dg = bpy.context.evaluated_depsgraph_get()
        ev = scan.evaluated_get(dg)
        me = ev.to_mesh()
        m = inv @ scan.matrix_world
        co = np.empty(len(me.vertices) * 3, "f")
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        M = np.array(m)
        co = co @ M[:3, :3].T + M[:3, 3]
        me.calc_loop_triangles()
        tri = np.empty(len(me.loop_triangles) * 3, "i")
        me.loop_triangles.foreach_get("vertices", tri)
        tri = tri.reshape(-1, 3)
        near = np.abs(co[:, :2]).max(1) < 0.8
        tri = tri[near[tri].any(1)]
        tree = BVHTree.FromPolygons(co.tolist(), tri.tolist())
        ev.to_mesh_clear()

    def ground(x, y):
        hit = tree.ray_cast(Vector((x, y, 0.6)), Vector((0, 0, -1)), 1.4)[0]
        return hit.z if hit else None

    for o in objects:
        local = o.matrix_world.copy() if o.parent is None else o.matrix_basis.copy()
        if tree and o.get("drape"):
            o.matrix_world = local
            if o.type == "CURVE":
                for s in o.data.splines:
                    for p in s.points:
                        z = ground(p.co.x, p.co.y)
                        if z is not None:
                            p.co.z += z
            else:
                co = np.empty(len(o.data.vertices) * 3, "f")
                o.data.vertices.foreach_get("co", co)
                co = co.reshape(-1, 3)
                last = 0.0
                g = np.array([(lambda z: np.nan if z is None else z)(ground(*c[:2])) for c in co])
                g = np.where(np.isnan(g), np.nanmedian(g), g)
                if o.get("rows"):  # a stiff band rests on what stands up under it
                    high = nd.maximum_filter1d(g.reshape(-1, o["rows"]).max(1), 25, mode="nearest")
                    g = np.repeat(nd.gaussian_filter1d(high, 9, mode="nearest"), o["rows"])
                co[:, 2] += g
                o.data.vertices.foreach_set("co", co.ravel())
                o.data.update()
            o.matrix_world = frame @ Matrix.Translation((0, 0, lift)) @ local
        else:
            z = (ground(*o.get("at", (local.translation.x, local.translation.y))) or 0) if tree else 0
            o.matrix_world = frame @ Matrix.Translation((0, 0, lift + z)) @ local


def ink(scan, frame, size, rgba, emit=0.0, rough=0.45, depth=0.35, bump=None, strength=0.3):
    # Ink printed onto the scan itself, straight through the texture of its surface
    m = scan.data.materials[0]
    n = m.node_tree
    L = n.links.new
    e = bpy.data.objects.new("ink", None)
    link(e)
    e.matrix_world = frame
    tc = n.nodes.new("ShaderNodeTexCoord")
    tc.object = e
    mp = n.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.5, 0.5, 0)
    mp.inputs["Scale"].default_value = (1 / size[0], 1 / size[1], 1)
    L(tc.outputs["Object"], mp.inputs["Vector"])
    t = n.nodes.new("ShaderNodeTexImage")
    t.image = picture("ink", rgba)
    t.extension = "CLIP"
    L(mp.outputs[0], t.inputs[0])
    xyz = n.nodes.new("ShaderNodeSeparateXYZ")
    L(tc.outputs["Object"], xyz.inputs[0])
    near = n.nodes.new("ShaderNodeMath")
    near.operation = "COMPARE"
    near.inputs[1].default_value = 0
    near.inputs[2].default_value = depth
    L(xyz.outputs["Z"], near.inputs[0])
    geo = n.nodes.new("ShaderNodeNewGeometry")
    up = n.nodes.new("ShaderNodeVectorMath")
    up.operation = "DOT_PRODUCT"
    up.inputs[1].default_value = (frame.to_3x3() @ Vector((0, 0, 1))).normalized()
    L(geo.outputs["Normal"], up.inputs[0])
    front = n.nodes.new("ShaderNodeMath")
    front.operation = "GREATER_THAN"
    front.inputs[1].default_value = 0.1
    L(up.outputs["Value"], front.inputs[0])
    a = n.nodes.new("ShaderNodeMath")
    a.operation = "MULTIPLY"
    L(near.outputs[0], a.inputs[0])
    L(front.outputs[0], a.inputs[1])
    b = n.nodes.new("ShaderNodeMath")
    b.operation = "MULTIPLY"
    L(a.outputs[0], b.inputs[0])
    L(t.outputs["Alpha"], b.inputs[1])
    p = n.nodes.new("ShaderNodeBsdfPrincipled")
    L(t.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    if emit:
        L(t.outputs["Color"], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = emit
        p.inputs["Base Color"].default_value = (0, 0, 0, 1)
    out = next(x for x in n.nodes if x.type == "OUTPUT_MATERIAL")
    old = out.inputs["Surface"].links[0].from_socket
    mix = n.nodes.new("ShaderNodeMixShader")
    L(b.outputs[0], mix.inputs[0])
    L(old, mix.inputs[1])
    L(p.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs["Surface"])


def carve(scan, frame, size, height, rgba, depth=0.35, strength=1.0, metal=1.0, rough=0.28, far=0.02):
    # Scratches, cracks and dents: the scan keeps its surface, and bends the light where it is hurt
    m = scan.data.materials[0]
    n = m.node_tree
    L = n.links.new
    e = bpy.data.objects.new("carve", None)
    link(e)
    e.matrix_world = frame
    tc = n.nodes.new("ShaderNodeTexCoord")
    tc.object = e
    mp = n.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.5, 0.5, 0)
    mp.inputs["Scale"].default_value = (1 / size[0], 1 / size[1], 1)
    L(tc.outputs["Object"], mp.inputs["Vector"])

    def tex(img):
        t = n.nodes.new("ShaderNodeTexImage")
        t.image = img
        t.extension = "CLIP"
        L(mp.outputs[0], t.inputs[0])
        return t

    c, h = tex(picture("carved", rgba)), tex(picture("height", height, False))
    xyz = n.nodes.new("ShaderNodeSeparateXYZ")
    L(tc.outputs["Object"], xyz.inputs[0])
    near = n.nodes.new("ShaderNodeMath")
    near.operation = "COMPARE"
    near.inputs[1].default_value = 0
    near.inputs[2].default_value = depth
    L(xyz.outputs["Z"], near.inputs[0])
    b = n.nodes.new("ShaderNodeMath")
    b.operation = "MULTIPLY"
    L(near.outputs[0], b.inputs[0])
    L(c.outputs["Alpha"], b.inputs[1])
    bump = n.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = far
    L(h.outputs["Color"], bump.inputs["Height"])
    p = n.nodes.new("ShaderNodeBsdfPrincipled")
    L(c.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    L(bump.outputs[0], p.inputs["Normal"])
    out = next(x for x in n.nodes if x.type == "OUTPUT_MATERIAL")
    old = out.inputs["Surface"].links[0].from_socket
    mix = n.nodes.new("ShaderNodeMixShader")
    L(b.outputs[0], mix.inputs[0])
    L(old, mix.inputs[1])
    L(p.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs["Surface"])


class Wound:
    # A height map (in units of the picture), its colours and how far it reaches
    def __init__(self, height, rgba, metal=1.0, rough=0.28, scale=0.05):
        self.height, self.rgba, self.metal, self.rough, self.scale = height, rgba, metal, rough, scale

    def patch(self, size):
        m = material("wound", 0xFFFFFF, self.rough, self.metal)
        textured(m, picture("c", np.dstack([self.rgba[..., :3], np.ones(self.height.shape)])), "Base Color")
        textured(m, picture("a", self.rgba[..., 3], False), "Alpha")
        return [relief("wound", self.height * max(size) * self.scale, size, m, self.rgba[..., 3] > 0.004, 1)]
