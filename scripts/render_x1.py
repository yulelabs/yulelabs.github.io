"""Render the YuleLabs X1 imagery with Blender (Cycles, CPU).

Usage:
  blender -b --factory-startup -P scripts/render_x1.py -- <scene> <out.png> [samples]

Scenes: hero, hero_land (no seed: the page draws a live one), code, counsel, space, ground
Post-processing (glow, WebP) is done by scripts/post_x1.py.
"""
import math
import sys

import bpy
import numpy as np

ICE = (0.49, 0.97, 1.0)
SEED = (0.08, 0.85, 1.0)  # saturated so the hue survives AgX
HERO_SEED = (1.8, 15, 3.4)
WARM = (1.0, 0.78, 0.55)

argv = sys.argv[sys.argv.index("--") + 1:]
SCENE = argv[0]
OUT = argv[1]
SAMPLES = int(argv[2]) if len(argv) > 2 else 128
rng = np.random.default_rng(7)


# ---------------------------------------------------------------- setup
def reset(res):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - High Contrast"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "16"
    world = bpy.data.worlds.new("void")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    sc.world = world
    return sc


def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def emission_by_attr(name, strength):
    """Emission whose colour comes from the 'col' point attribute."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "col"
    em.inputs["Strength"].default_value = strength
    nt.links.new(at.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def surface(name, color, rough=0.35, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def points(name, xyz, radius, colors, mat):
    """A point cloud (rendered natively by Cycles) from an Nx3 array."""
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(xyz))
    me.vertices.foreach_set("co", xyz.astype(np.float32).ravel())
    attr = me.attributes.new("col", "FLOAT_COLOR", "POINT")
    rgba = np.ones((len(xyz), 4), np.float32)
    rgba[:, :3] = colors
    attr.data.foreach_set("color", rgba.ravel())
    rad = me.attributes.new("rad", "FLOAT", "POINT")
    rad.data.foreach_set("value", np.asarray(radius, np.float32).ravel())
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)

    ng = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    gi = ng.nodes.new("NodeGroupInput")
    go = ng.nodes.new("NodeGroupOutput")
    m2p = ng.nodes.new("GeometryNodeMeshToPoints")
    na = ng.nodes.new("GeometryNodeInputNamedAttribute")
    na.data_type = "FLOAT"
    na.inputs["Name"].default_value = "rad"
    sm = ng.nodes.new("GeometryNodeSetMaterial")
    sm.inputs["Material"].default_value = mat
    ng.links.new(gi.outputs[0], m2p.inputs["Mesh"])
    ng.links.new(na.outputs["Attribute"], m2p.inputs["Radius"])
    ng.links.new(m2p.outputs[0], sm.inputs["Geometry"])
    ng.links.new(sm.outputs[0], go.inputs[0])
    mod = ob.modifiers.new("pts", "NODES")
    mod.node_group = ng
    return ob


def sphere(loc, r, mat, seg=96):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    ob = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob


def ring(loc, R, r, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=loc, major_radius=R, minor_radius=r,
                                     major_segments=256, minor_segments=16, rotation=rot)
    ob = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob


def camera(loc, target, lens=50, fstop=None, focus=None):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    if fstop:
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = focus
    ob = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    d = np.array(target) - np.array(loc)
    # aim the camera at the target
    import mathutils
    ob.rotation_euler = mathutils.Vector(d).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = ob
    return ob


def terrain(nx, ny, sx, sy, f):
    xs = np.linspace(-sx, sx, nx)
    ys = np.linspace(0, sy, ny)
    X, Y = np.meshgrid(xs, ys)
    X = X + rng.normal(0, sx / nx * 0.15, X.shape)
    Y = Y + rng.normal(0, sy / ny * 0.15, Y.shape)
    Z = f(X, Y)
    return np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)


def fade_colors(xyz, near, far, base=(0.92, 0.94, 0.96)):
    d = np.clip((xyz[:, 1] - near) / (far - near), 0, 1)
    k = (1 - d) ** 1.6
    return np.outer(k, base)


# ---------------------------------------------------------------- scenes
def hero(with_seed=True):
    reset((2560, 1440))
    hills = lambda X, Y: (0.55 * np.sin(X * 0.21 + 1.3) * np.cos(Y * 0.17)
                          + 0.35 * np.sin(X * 0.53 + Y * 0.31)
                          + 0.12 * np.sin(X * 1.7 - Y * 1.1)
                          + 0.012 * Y ** 1.35)
    xyz = terrain(440, 260, 34, 60, hills)
    col = fade_colors(xyz, 2, 60)
    points("land", xyz, np.full(len(xyz), 0.011), col, emission_by_attr("pt", 0.9))
    if with_seed:
        seed_mat = emission("seed", SEED, 2.6)
        sphere(HERO_SEED, 0.16, seed_mat)
        ring(HERO_SEED, 0.9, 0.0035, emission("orbit", ICE, 2.2), rot=(math.radians(74), math.radians(-12), 0))
        ring(HERO_SEED, 1.55, 0.0025, emission("orbit2", ICE, 0.9), rot=(math.radians(68), math.radians(18), 0))
    cam = camera((0, -4.5, 2.6), (0.6, 18, 1.6), lens=32, fstop=2.2, focus=19.5)
    # Report where the seed lands in the frame: the web page places its live seed there.
    from bpy_extras.object_utils import world_to_camera_view
    import mathutils
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    c = world_to_camera_view(sc, cam, mathutils.Vector(HERO_SEED))
    for r in (0.16, 0.9, 1.55):
        e = world_to_camera_view(sc, cam, mathutils.Vector(HERO_SEED) + mathutils.Vector((r, 0, 0)))
        print("SEED_PROJ r=%.2f x=%.4f y=%.4f rad_w=%.4f" % (r, c.x, 1 - c.y, e.x - c.x))


def code():
    reset((1600, 1600))
    n = 13
    g = np.linspace(-3, 3, n)
    X, Y, Z = np.meshgrid(g, g, g)
    xyz = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    # rotate the lattice slightly
    a, b = math.radians(28), math.radians(18)
    Rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    xyz = xyz @ Rz.T @ Rx.T
    col = np.tile([0.85, 0.88, 0.9], (len(xyz), 1))
    lit = rng.random(len(xyz)) < 0.035
    col[lit] = np.array(ICE) * 2.2
    rad = np.where(lit, 0.05, 0.022)
    points("lattice", xyz, rad, col, emission_by_attr("pt", 1.1))
    camera((14, -17.5, 7.5), (0, 0, 0), lens=80, fstop=2.0, focus=23.6)


def counsel():
    reset((1600, 1600))
    dark = surface("obsidian", (0.012, 0.012, 0.014), rough=0.18)
    sphere((-1.35, 0, 0), 1.15, dark)
    sphere((1.35, 0, 0), 1.15, dark)
    sphere((0, 0, 0), 0.06, emission("thought", SEED, 3.5))
    for loc, power, col in (((0, 6, 1.5), 900, (0.8, 0.9, 1.0)),):
        L = bpy.data.lights.new("rim", "AREA")
        L.energy, L.size, L.color = power, 3, col
        ob = bpy.data.objects.new("rim", L)
        bpy.context.collection.objects.link(ob)
        ob.location = loc
        ob.visible_camera = False
        import mathutils
        ob.rotation_euler = mathutils.Vector(np.array((0, 0, 0)) - np.array(loc)).to_track_quat("-Z", "Y").to_euler()
    dust = rng.normal(0, 1, (900, 3)) * [3.5, 2.5, 2.5]
    points("dust", dust, rng.uniform(0.004, 0.012, len(dust)),
           np.tile([0.6, 0.62, 0.65], (len(dust), 1)), emission_by_attr("pt", 1.0))
    camera((0, -7.2, 0.7), (0, 0, 0), lens=60, fstop=2.8, focus=7.2)


def space():
    reset((1600, 1600))
    flat = lambda X, Y: 0.15 * np.sin(X * 0.6) * np.cos(Y * 0.4) + 0.05 * np.sin(X * 2.1 + Y)
    xyz = terrain(330, 260, 16, 30, flat)
    points("meadow", xyz, np.full(len(xyz), 0.011), fade_colors(xyz, 1, 30), emission_by_attr("pt", 0.8))
    # a doorway of light standing in the field
    frame = emission("frame", WARM, 4)
    w, h, t, y = 1.25, 2.4, 0.018, 9.0
    for (cx, cz, sx, sz) in ((-w / 2, h / 2, t, h), (w / 2, h / 2, t, h), (0, h, w + t, t)):
        bpy.ops.mesh.primitive_cube_add(location=(cx, y, cz + 0.05))
        ob = bpy.context.active_object
        ob.scale = (sx / 2, t / 2, sz / 2)
        ob.data.materials.append(frame)
    camera((2.4, -1.5, 1.35), (0, y, 1.15), lens=45, fstop=2.0, focus=11.6)


def ground():
    reset((1600, 1600))
    furrows = lambda X, Y: 0.14 * np.sin(X * 3.2) + 0.25 * np.sin(Y * 0.12 + X * 0.05)
    xyz = terrain(420, 300, 12, 26, furrows)
    col = fade_colors(xyz, 0, 26, base=(0.95, 0.9, 0.82))
    crest = np.sin(xyz[:, 0] * 3.2) > 0.55
    col[~crest] *= 0.35
    points("furrows", xyz, np.full(len(xyz), 0.011), col, emission_by_attr("pt", 0.9))
    sphere((0.98, 6.0, 0.32), 0.07, emission("seed", SEED, 2.6))
    camera((0.2, -2.6, 3.2), (0.6, 7.5, 0), lens=40, fstop=1.8, focus=7.6)


{"hero": hero, "hero_land": lambda: hero(False), "code": code, "counsel": counsel, "space": space, "ground": ground}[SCENE]()
bpy.context.scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
