"""Key art and portraits: python scenes.py key|portrait:<id>|weapon... [scale] [samples]"""
import math
import os
import sys

import numpy as np

from kit import *
import mats as M
import nature as T
from PIL import Image
from scipy.ndimage import gaussian_filter as blur

REGRADE = bool(os.environ.get('REGRADE'))  # reuse the last render, redo only mist and grade
OUT = os.environ.get('ART_OUT', CACHE)
C = lambda *v: np.array(v, float)


def character(kind, loc=(0, 0, 0), rz=0.0, s=1.0, rot=None, piece=0):
    """The game's own model (from its unpacked .glb), posed by its bones. rot: {bone: (rx, ry, rz)} in the model's axes."""
    if kind == 'centipede' and not piece:  # one model per piece, in a curve behind the head
        x, y, a = 0.0, 0.0, 0.0
        out = []
        for i in range(7):
            p = Vector(loc) + Matrix.Rotation(rz, 3, 'Z') @ (Vector((x, y, 0)) * s)
            out += character(kind, p, rz + a, s, rot if i == 0 else None, 1 if i == 0 else 3 if i == 6 else 2)
            a += (0.30, 0.42, 0.42, 0.30, -0.1, -0.35, 0)[i]
            x, y = x - 1.13 * math.cos(a), y - 1.13 * math.sin(a)
        return out
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, kind + '.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == 'ARMATURE')
    for o in new:  # the curled-up hedgehog, and the importer's stand-ins for bones
        if o.type == 'MESH' and (o.name.startswith('curled') or not o.find_armature()):
            o.hide_render = True
        elif o.type == 'MESH' and piece:
            o.hide_render = o.name.split('.')[0] != ('skin', 'segment', 'hindmost')[piece - 1]
    for m in {m for o in new if o.type == 'MESH' for m in o.data.materials}:
        if m.name.startswith('glow'):  # the energy arm, charged as in the game
            b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*{'goat': (1.0, 0.20, 0.015), 'salamander': (1.0, 0.26, 0.015), 'beetle': (1.0, 0.50, 0.03), 'eel': (0.10, 0.80, 1.0), 'spider': (1.0, 0.16, 0.01), 'skitter': (0.03, 0.9, 0.55), 'centipede': (1.0, 0.45, 0.03)}.get(kind, (0.06, 0.72, 1.0)), 1), 7.0
    bpy.context.view_layer.update()
    if piece > 1:  # up from where it is parked
        b = rig.pose.bones[('seg', 'tail')[piece - 2]]
        b.matrix = Matrix.Translation((0, 0, 6.0 * (piece - 1))) @ b.matrix
        bpy.context.view_layer.update()
    if rot and 'curve' in rot:
        curl(rig, *rot['curve'])
    for name, e in (rot or {}).items():
        if name == 'curve':
            continue
        b = rig.pose.bones[name]
        m = b.matrix.copy()
        at = Matrix.Translation(m.translation)
        b.matrix = at @ Matrix.Rotation(e[2], 4, 'Z') @ Matrix.Rotation(e[1], 4, 'Y') @ Matrix.Rotation(e[0], 4, 'X') @ at.inverted() @ m
        bpy.context.view_layer.update()
    place([rig], loc, rz, s)
    return [o for o in new if o.type == 'MESH' and not o.hide_render]


def curl(rig, seg, lead, yaws, pitches):
    """Lays a snake along a curve, head first: at each joint, how far the body behind it turns (yaw) and how steeply it climbs (pitch, degrees)."""
    n = sum(b.name[0] == 's' and b.name[1:].isdigit() for b in rig.pose.bones)
    yaw, p, at = 0.0, Vector((lead, 0, 0)), []
    for i in range(n):
        q = math.radians(pitches[min(i, len(pitches) - 1)])
        yaw += math.radians(yaws[min(i, len(yaws) - 1)])
        r = Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(-q, 4, 'Y')
        at.append((p.copy(), r))
        p = p - r.to_3x3() @ Vector((seg, 0, 0))
    low = min(p.z for p, _ in at)
    for b in sorted(rig.pose.bones, key=lambda b: len(b.parent_recursive)):
        i = int(b.name[1:]) if b.name[0] in 'bs' and b.name[1:].isdigit() else 0 if b.name in ('head', 'jaw', 'tongue') else None
        if i is None:
            continue
        rest = rig.data.bones[b.name].matrix_local
        joint = rig.data.bones[f's{i}'].matrix_local.translation
        q, r = at[i]
        b.matrix = Matrix.Translation(q + Vector((0, 0, joint.z - low))) @ r @ Matrix.Translation(-joint) @ rest
        bpy.context.view_layer.update()


def place(objs, loc, rz=0.0, s=1.0, tilt=(0, 0)):
    bpy.context.view_layer.update()
    m = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(tilt[1], 4, 'Y') @ Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Scale(s, 4)
    for o in objs:
        o.matrix_world = m @ o.matrix_world


def dup(objs, loc, rz=0.0, s=1.0, tilt=(0, 0)):
    out = [link(bpy.data.objects.new(o.name, o.data)) for o in objs]
    place(out, loc, rz, s, tilt)
    return out


def hide(objs):
    for o in objs:
        o.hide_render = True


def shoot(name, w, h, samples, fog, mist, grade, flip=False, shafts=0.0, seed=1, embers=0, ember_box=None):
    """Renders with depth, then adds mist, light shafts, embers and a film grade."""
    import OpenEXR
    s = bpy.context.scene
    vl = s.view_layers[0]
    vl.use_pass_z = True
    path = os.path.join(CACHE, name + '.exr')
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    c = s.cycles
    c.samples, c.use_denoising, c.denoiser = samples, True, 'OPENIMAGEDENOISE'
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.03
    c.max_bounces, c.transparent_max_bounces = 5, 14
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.image_settings.color_depth = '32'
    s.render.filepath = path
    if not REGRADE:
        bpy.ops.render.render(write_still=True)
    ch = {k: v for p in OpenEXR.File(path, separate_channels=True).parts for k, v in p.channels.items()}
    g = lambda end: next(np.array(v.pixels) for k, v in ch.items() if k.endswith(end))
    rgb = np.dstack([g('Combined.R'), g('Combined.G'), g('Combined.B')]).astype(np.float32)
    zk = next(k for k in ch if 'Depth' in k)
    z = np.array(ch[zk].pixels).astype(np.float32)
    col, near, far, dens = fog
    f = 1 - np.exp(-np.clip((z - near) / (far - near), 0, 40) * dens)
    f = blur(f, w / 900)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = xx / w, yy / h
    rng = np.random.default_rng(seed)
    n = fbm(np.stack([u * 3.2, v * 5.5, 0 * u], -1), 1.0, 5, seed) * 0.5 + 0.5
    cx, cy, rad, boost = mist
    glow = np.exp(-(((u - cx) * w / h) ** 2 + (v - cy) ** 2) / rad ** 2)
    fc = np.array(col)[None, None] * (0.55 + boost * glow)[..., None] * (0.72 + 0.55 * n)[..., None]
    rgb = rgb * (1 - f[..., None]) + fc * f[..., None]
    if shafts:
        a = np.arctan2(v - (cy - 0.75), (u - cx + 0.12) * w / h)
        ray = np.clip(fbm(np.stack([a * 9, 0 * a, 0 * a], -1), 1.0, 3, 5) * 1.6 + 0.05, 0, 1) * np.clip(1.15 - v * 1.05, 0, 1)
        rgb += np.array(col)[None, None] * (ray * shafts * (0.25 + 0.75 * f))[..., None] * 1.4
    if embers:
        layer = np.zeros((h, w), np.float32)
        x0, x1, y0, y1 = ember_box
        for _ in range(embers):
            x, y, r = int((x0 + (x1 - x0) * rng.random()) * w), int((y0 + (y1 - y0) * rng.random()) * h), h * (0.0007 + 0.0022 * rng.random() ** 3)
            q = int(r * 4 + 2)
            ys, xs = slice(max(0, y - q), min(h, y + q)), slice(max(0, x - q), min(w, x + q))
            layer[ys, xs] += np.exp(-(((xx[ys, xs] - x) * 0.8) ** 2 + (yy[ys, xs] - y) ** 2) / (r * r)) * (0.5 + 1.5 * rng.random())
        soft = blur(layer, h / 130)
        rgb += (layer * 5 + soft * 5)[..., None] * np.array([1.0, 0.36, 0.08])
    # Bloom.
    br = np.clip(rgb - 0.85, 0, 6)
    for sg, k in ((h / 200, 0.10), (h / 50, 0.07), (h / 16, 0.05)):
        rgb += k * np.dstack([blur(br[..., i], sg) for i in range(3)])
    exp, sat, tint_lo, tint_hi, vig = grade
    x = np.clip(rgb * exp, 0, None)
    x = np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)  # filmic curve
    lum = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    x = lum[..., None] + (x - lum[..., None]) * sat
    x = x * (1 - lum[..., None]) * np.array(tint_lo) + x * lum[..., None] * np.array(tint_hi)
    x = np.power(np.clip(x, 0, 1), 1 / 2.2)
    r2 = ((u - 0.5) ** 2 * 1.15 + (v - 0.5) ** 2) * 2
    x *= (1 - vig * r2 ** 1.3)[..., None]
    x += rng.normal(0, 0.008, (h, w, 1))
    im = Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8))
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im.save(os.path.join(OUT, name + '.png'))
    print('saved', name)
    return im


def ground(rng, seed=3, size=16, amp=0.5, mat=None):
    n = 220
    g = np.linspace(-size, size, n)
    X, Y = np.meshgrid(g, g, indexing='ij')
    P = np.stack([X, Y, 0 * X], -1)
    Z = amp * fbm(P, 0.28, 4, seed) + 0.08 * fbm(P, 1.7, 3, seed)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(n - 1)
    a = (i[:, None] * n + i[None]).ravel()
    return mesh_obj('ground', V, np.stack([a, a + n, a + n + 1, a + 1], 1), mat or M.rock(0.5, 0.62, (0.018, 0.014, 0.010), (0.062, 0.048, 0.034)))


def forest(rng, spots, near):
    """Trunks fading into mist, tree ferns, undergrowth."""
    trees = [T.tree(np.random.default_rng(i), h=9, r=0.62, crown=3.6, n=260, res=0.09, mossy=0.75) for i in (1, 2, 3)]
    pongas = [T.ponga(np.random.default_rng(i), h=3.0 + 0.7 * i, size=2.3) for i in (1, 2)]
    ferns = [[T.fern(np.random.default_rng(i), 1.0)] for i in range(4)]
    for i, (x, y, k, s) in enumerate(spots):
        src = trees[i % 3] if k == 't' else pongas[i % 2]
        dup(src, (x, y, -0.15), rng.random() * 6.28, s)
    for x, y, z, s in near:
        dup(ferns[rng.integers(4)], (x, y, z), rng.random() * 6.28, s, (rng.normal(0, 0.12), rng.normal(0, 0.12)))
    hide([o for t in trees + pongas + ferns for o in t])


def key(scale=1.0, samples=48):
    """Menu art. Built facing right and mirrored at the end, so the kiwi looks toward the menu on the left."""
    rng = np.random.default_rng(11)
    reset()
    if REGRADE:
        return finish_key(scale, samples)
    ground(rng, amp=0.55)
    slab = T.boulder(21, 1.9, 0.42, M.rock(0.75, 0.30), res=0.02, sharp=0.9)
    slab.location = (0.15, -0.05, -0.62)
    slab2 = T.boulder(5, 1.2, 0.5, M.rock(0.6, 0.7), res=0.025)
    slab2.location = (1.7, 1.5, -0.35)
    character('kiwi', (0, 0, 0.12), -0.12, 1.0, {'head': (0, 0.06, 0.34)})
    # Watchers: a mossy bank and a fallen trunk behind the kiwi's back (right side after mirroring).
    for i, (x, y, z, r) in enumerate(((-2.7, -1.3, 0.15, 1.15), (-3.3, 0.1, 0.55, 1.2), (-2.1, -2.7, -0.30, 1.0), (-4.2, -2.4, 0.3, 1.6))):
        b = T.boulder(30 + i, r, 0.62, M.rock(0.4, 0.95), res=0.03)
        b.location = (x, y, z)
    face = -0.55
    character('possum', (-3.25, 0.15, 1.14), face + 0.15, 0.62, {'head': (0, 0.05, -0.15)})
    character('rat', (-2.75, -1.25, 0.74), face, 0.50)
    character('cat', (-1.80, -1.98, 0.17), face + 0.25, 0.50, {'head': (0, 0.10, -0.25)})
    character('rat', (-2.2, -0.35, 0.55), face - 0.2, 0.42)
    character('boar', (-6.6, 2.0, 0.75), -0.62, 1.5, {'head': (0, 0.10, 0.10)})
    character('stoat', (-3.55, -0.75, 1.10), face, 0.44)
    lg = T.log(4, 5.0, 0.36)
    place([lg], (2.8, 1.9, 0.12), 2.2, 1.0, (0, 0.10))
    spots = [(-6.5, 5.0, 't', 1.0), (-9.5, -1.0, 't', 1.15), (-3.2, 6.6, 't', 0.95), (1.6, 7.8, 't', 1.1), (-13, 3.5, 't', 1.3), (-8, 9, 't', 1.2), (5.0, 9.5, 't', 1.2), (-15, -4, 't', 1.3),
             (-5.6, 2.6, 'p', 0.95), (-1.0, 5.2, 'p', 1.0), (-7.4, -3.4, 'p', 1.0), (3.6, 6.4, 'p', 1.0), (-11, 7, 'p', 1.2), (-4.5, 9.5, 'p', 1.2)]
    near = [(1.9, 0.85, 0.05, 0.9), (1.35, 1.9, 0.05, 1.0), (2.6, 2.6, 0.1, 1.2), (-1.3, 1.6, 0.0, 1.1), (-0.6, 2.6, 0.1, 1.3), (-3.9, 1.3, 0.8, 0.9), (-2.4, 1.1, 0.7, 0.8), (-3.2, -2.0, 0.6, 0.8), (-1.5, -1.3, -0.05, 0.7), (-0.9, -2.2, -0.1, 0.7), (0.8, -1.7, -0.15, 0.6), (2.5, -0.6, -0.1, 0.7), (-4.6, 3.2, 0.2, 1.3), (0.5, 4.0, 0.1, 1.4), (3.3, 0.6, 0.0, 0.9), (-5.2, -0.6, 0.5, 1.2)]
    forest(rng, spots, near)
    world((0.08, 0.19, 0.20), 0.38)
    area((4.5, -4.2, 5.2), (0.2, 0, 1.6), 1.3, 560, (1.0, 0.80, 0.58))
    area((-4.5, 5.0, 6.5), (0, 0, 1.8), 2.4, 1500, (0.42, 0.88, 0.90))
    area((-2.5, -6.0, 4.2), (-1.8, -1, 1.0), 2.0, 330, (0.55, 0.92, 0.92))
    area((2.6, -1.2, 0.35), (0.4, -0.4, 1.1), 0.35, 26, (1.0, 0.42, 0.12))
    camera((6.9, -4.75, 1.35), (-0.66, 0.60, 1.66), lens=46, dof=8.1, fstop=1.6)
    finish_key(scale, samples)


def finish_key(scale, samples):
    shoot('key', int(1920 * scale), int(1080 * scale), samples, ((0.050, 0.115, 0.118), 8.6, 17.0, 0.85), (0.60, 0.26, 0.50, 1.55), (1.25, 0.94, (0.84, 1.00, 1.05), (1.06, 1.00, 0.92), 0.80), True, 0.34, embers=70, ember_box=(0.55, 0.98, 0.40, 1.0))


PORTRAIT = {  # camera target height, distance, pose, scale, yaw, then how far ahead and how high up
    'hare': (1.14, 6.1, {'head': (0, 0.02, -0.35)}, 1.05, -0.05, -0.35), 'tahr': (1.12, 6.4, {'head': (0, 0.06, -0.20)}, 1.0, -0.20, -0.20), 'weasel': (0.78, 4.9, {'head': (0, -0.04, -0.35)}, 1.08, 0.0, -0.40),
    'crab': (0.62, 6.4, {'armL': (0, -0.35, 0.10), 'armR': (0, -0.20, -0.15)}, 1.05, -0.45, -0.10, -0.26), 'octopus': (0.80, 6.4, {}, 1.05, -0.45),
    'jellyfish': (1.02, 5.2, {}, 1.15, -0.45, 0.0, 1.0), 'wasp': (1.12, 6.0, {'head': (0, 0.05, -0.15)}, 1.15, -0.10, -0.25, 0.35),
    'salamander': (0.62, 5.2, {'head': (0, -0.12, -0.35), 'jaw': (0, 0.22, 0)}, 1.05, 0.15, -0.45), 'beetle': (0.62, 4.6, {'wingL': (-0.15, 0.50, -0.45), 'wingR': (0.15, 0.50, 0.45), 'belly': (0, 0.12, 0)}, 1.15, 0.05, -0.15),
    'toad': (0.72, 4.8, {'head': (0, -0.10, -0.30)}, 1.20, 0.12), 'dartfrog': (0.66, 4.4, {'head': (0, -0.10, -0.30)}, 1.12, 0.15),
    'otter': (0.78, 5.2, {'head': (0, -0.05, -0.45)}, 1.10, 0.10, -0.40),
    'eel': (0.62, 5.0, {'curve': (0.30, 0.45, (0, 12, 25, 35, 20, -40, -60, -55, 30, 50, 45, 30, 20), (0, 28, 42, 20, 0)), 'jaw': (0, 0.24, 0)}, 1.10, -0.35),
    'kiwi': (1.62, 6.7, {'head': (0, 0.05, -0.12)}, 1.0, -0.35), 'rat': (0.72, 5.2, {'head': (0, -0.10, -0.25)}, 1.0, -0.25), 'cat': (1.05, 5.4, {'head': (0, 0.08, -0.30)}, 1.0, -0.25), 'possum': (0.86, 5.2, {'head': (0, -0.05, -0.30)}, 1.0, -0.25),
    'dog': (1.12, 5.9, {'head': (0, 0.05, -0.30)}, 1.0, -0.25), 'stoat': (0.80, 4.9, {'head': (0, -0.05, -0.30)}, 1.0, -0.30), 'matriarch': (0.86, 4.7, {'head': (0, 0.05, -0.25)}, 1.05, -0.30), 'hedgehog': (0.62, 4.6, {'head': (0, -0.10, -0.15)}, 1.0, -0.35),
    'goat': (1.38, 7.2, {'head': (0, 0.05, -0.12)}, 1.0, -0.32), 'stag': (2.02, 9.0, {'head': (0, 0.05, -0.10)}, 1.0, -0.34), 'whitepossum': (0.92, 5.3, {'head': (0, -0.05, -0.25)}, 1.05, -0.28),
    'ferret': (0.86, 4.9, {'head': (0, 0.0, -0.25)}, 1.05, -0.30), 'wallaby': (1.55, 6.9, {'head': (0, 0.05, -0.20)}, 1.0, -0.36),
    'spider': (0.86, 6.9, {'body': (0, -0.10, 0)}, 1.0, -0.42), 'skitter': (0.66, 4.5, {}, 1.0, -0.42), 'centipede': (0.62, 6.4, {'head': (0, -0.16, 0), 'clawL': (0, 0, 0.35), 'clawR': (0, 0, -0.35)}, 1.0, -0.40),
    'leech': (0.42, 4.3, {'fore1': (0, -0.45, 0), 'fore2': (0, 0.10, 0)}, 1.15, 0.05), 'lizard': (0.66, 5.3, {'head': (0, -0.10, -0.40)}, 1.0, 0.18, -0.55),
    'basilisk': (0.84, 5.3, {'head': (0, -0.05, -0.40)}, 1.0, 0.22, -0.40), 'croc': (0.62, 7.0, {'head': (0, -0.16, -0.18), 'jaw': (0, 0.26, 0)}, 0.95, 0.14, -0.95),
    'scorpion': (0.98, 7.0, {'clawL': (0, 0, 0.25), 'clawR': (0, 0, -0.25), 'sting': (0, 0.25, 0)}, 1.0, -0.42, -0.10),
    'rattler': (0.66, 5.2, {'curve': (0.29, 0.35, (0, 10, -15, -25, -62, -62, -58, -54, -50, -46, -42, -38, -20, 0), (0, 35, 72, 55, 12, 0, 0, 0, 0, 0, 0, -25, -55, -60)), 'jaw': (0, 0.30, 0)}, 1.05, -0.35),
    'viper': (0.52, 4.7, {'curve': (0.27, 0.55, (0, 15, 35, 45, 10, -55, -70, -40, 40, 60, 40, 20), (0, 30, 45, 15, 0)), 'jaw': (0, 0.25, 0)}, 1.10, -0.35),
    'cobra': (1.42, 7.2, {'curve': (0.34, 0.30, (0, 0, 0, 0, 0, -10, -40, -55, -52, -50, -47, -44, -42, -40, -36, -30, -20), (-4, 60, 80, 86, 84, 72, 40, 10, 0)), 'jaw': (0, 0.32, 0)}, 1.05, -0.25),
    'bighog': (0.70, 4.5, {'head': (0, -0.05, -0.15)}, 1.05, -0.35), 'boar': (1.02, 6.2, {'head': (0, 0.05, -0.28)}, 1.0, -0.30),
}
TONE = {'bush': ((0.050, 0.115, 0.118), (0.42, 0.88, 0.90)), 'winter': (( 0.16, 0.225, 0.30), (0.62, 0.84, 1.0)), 'coast': ((0.17, 0.165, 0.135), (0.55, 0.85, 0.95)),
        'volcano': ((0.105, 0.040, 0.026), (1.0, 0.42, 0.16)), 'autumn': ((0.215, 0.120, 0.045), (1.0, 0.72, 0.36)), 'caves': ((0.012, 0.050, 0.075), (0.25, 0.80, 1.0)),
        'swamp': ((0.082, 0.098, 0.050), (0.80, 1.0, 0.55)), 'desert': ((0.27, 0.150, 0.075), (1.0, 0.80, 0.52)),
        'geysers': ((0.190, 0.200, 0.190), (0.45, 0.95, 0.92)), 'fiord': ((0.050, 0.078, 0.105), (0.55, 0.70, 1.0))}
HOME = {'hare': 'winter', 'tahr': 'winter', 'crab': 'coast', 'octopus': 'coast', 'jellyfish': 'coast', 'wasp': 'autumn', 'weasel': 'autumn', 'salamander': 'volcano', 'beetle': 'volcano', 'toad': 'geysers', 'dartfrog': 'geysers', 'otter': 'fiord', 'eel': 'fiord', 'stoat': 'winter', 'matriarch': 'winter', 'hedgehog': 'coast', 'bighog': 'coast', 'goat': 'volcano', 'stag': 'autumn', 'whitepossum': 'caves', 'ferret': 'geysers', 'wallaby': 'fiord', 'spider': 'caves', 'skitter': 'caves', 'centipede': 'caves',
        'leech': 'swamp', 'lizard': 'swamp', 'basilisk': 'swamp', 'croc': 'swamp', 'rattler': 'desert', 'viper': 'desert', 'scorpion': 'desert', 'cobra': 'desert'}


def portrait(kind, scale=1.0, samples=32):
    rng = np.random.default_rng(3)
    reset()
    M._cache.clear()
    biome = HOME.get(kind, 'bush')
    fogc, rimc = TONE[biome]
    ty, dist, rot, sc, yaw, *ahead = PORTRAIT[kind]
    stage = {'bush': M.rock(0.6, 0.55), 'winter': M.rock(0.2, 0.2, (0.42, 0.50, 0.58), (0.80, 0.86, 0.92)), 'coast': M.rock(0.7, -1.0, (0.10, 0.085, 0.066), (0.30, 0.25, 0.19)),
             'volcano': M.rock(0.5, -1.2, (0.018, 0.015, 0.015), (0.075, 0.062, 0.058)), 'autumn': M.rock(0.3, 0.5), 'caves': M.rock(0.9, -1.2, (0.028, 0.036, 0.045), (0.10, 0.125, 0.145)),
             'swamp': M.rock(0.35, 0.8, (0.016, 0.018, 0.008), (0.060, 0.058, 0.026)), 'desert': M.rock(0.35, -1.2, (0.20, 0.095, 0.040), (0.46, 0.25, 0.115)),
             'geysers': M.rock(0.7, -1.2, (0.20, 0.155, 0.105), (0.46, 0.40, 0.31)), 'fiord': M.rock(0.95, 0.6, (0.026, 0.031, 0.036), (0.125, 0.138, 0.145))}[biome]
    ground(rng, amp=0.4, mat=stage)
    slab = T.boulder(21, 2.0, 0.34, stage, res=0.03, sharp=0.9)
    slab.location = (0.1, 0, -0.52)
    back = ahead[0] if ahead else 0
    character(kind, (back * math.cos(yaw), back * math.sin(yaw), 0.09 + (ahead[1] if len(ahead) > 1 else 0)), yaw, sc, rot)
    if biome == 'bush':
        forest(rng, [(-6, 3, 't', 1.0), (-8, -1.5, 't', 1.1), (-5, 6, 'p', 1.0), (-9, 4, 't', 1.2), (-4.5, -3.5, 'p', 1.0)], [(-1.8, 1.7, 0, 1.0), (-2.4, 0.3, 0, 1.1), (-2.0, -1.4, 0, 1.0), (-3.2, 2.6, 0, 1.4), (0.2, 2.2, -0.1, 0.8)])
    elif biome == 'winter':
        for x, y, k in ((-6, 3, 1.1), (-7, -1, 1.2), (-5, 5.5, 1.0), (-9, 1.5, 1.5), (-5.5, -3.6, 1.0)):
            place(T.pine(rng), (x, y, -0.1), 0, k)
    elif biome == 'autumn':
        for i, (x, y, k) in enumerate(((-6, 3, 1.0), (-8, -1.5, 1.1), (-7.5, 6, 1.0), (-10, 3.5, 1.25), (-6.5, -4.6, 0.9))):
            place(T.tree(rng, h=5.0, crown=2.5, n=300, res=0.08, mossy=0.3, pal=T.AUTUMN[i % 3]), (x, y, -0.2), i * 1.3, k)
        place([T.litter(rng, 420, 6.0)], (0, 0, -0.06), 0, 1)
    elif biome == 'volcano':
        for i, (x, y, k) in enumerate(((-5, 3.2, 1.3), (-6.5, -1.4, 1.8), (-4.6, -3.8, 1.0), (-8, 5.0, 2.3))):
            place(T.basalt(rng), (x, y, -0.2), i * 1.7, k)
        lava = M.N('lava')
        lava.to((1.0, 0.16, 0.01, 1), 'Emission Color').to(9.0, 'Emission Strength')
        for i in range(4):
            a = [(-9 + 1.1 * j, -4.5 + 2.6 * i + 0.5 * math.sin(j * 1.9 + i), 0.02 - 0.03 * j) for j in range(8)]
            tube('lava', a, 0.16, lava.m, 6, flat=0.3, taper=[1, 0.6, 1.2, 0.7, 1.0, 0.5, 0.8, 0.1])
    elif biome == 'caves':
        for i, (x, y, k) in enumerate(((-4.6, 2.8, 1.1), (-6.0, -1.0, 1.5), (-4.2, -3.4, 0.9), (-7.5, 5.0, 1.9))):
            place([T.stalagmite(rng)], (x, y, -0.2), i * 1.7, k)
        for i, (x, y) in enumerate(((-2.4, 2.2), (-2.7, -1.9), (-3.4, 0.6))):
            place(T.mushrooms(rng), (x, y, 0.0), i * 2.0, 1.0)
    elif biome == 'swamp':
        for i, (x, y, k) in enumerate(((-5.2, 2.8, 1.0), (-6.8, -1.4, 1.25), (-5.0, -4.2, 0.95), (-8.5, 5.4, 1.5), (-10.0, 1.6, 1.6))):
            place(T.swamptree(np.random.default_rng(i), res=0.07), (x, y, -0.2), i * 1.7, k)
        for i, (x, y, k) in enumerate(((-2.9, 2.2, 1.0), (-3.2, -1.9, 1.1), (-3.6, 0.5, 1.2))):
            place(T.cattail(np.random.default_rng(i)), (x, y, 0.0), i * 2.0, k)
    elif biome == 'desert':
        for i, (x, y, k) in enumerate(((-4.8, 2.8, 1.2), (-6.4, -3.8, 1.5), (-10.5, 2.0, 3.0))):
            place([T.redrock(80 + 5 * i, 1.1)], (x, y, 0.1), i * 1.7, k)
        place([T.hoodoo(rng)], (-6.6, -0.6, -0.2), 0.4, 1.3)
        for x, y, k, kind2 in ((-4.4, -2.0, 0.95, 1), (-7.6, 4.6, 1.2, 1), (-2.8, 1.8, 0.8, 2)):
            place(T.cactus(rng, kind2), (x, y, 0.0), 1.57, k)
    elif biome == 'geysers':
        for i, (x, y, k) in enumerate(((-5.2, 3.0, 1.2), (-6.8, -1.6, 1.6), (-4.4, -3.6, 0.9), (-8.5, 5.2, 2.2))):
            place([T.sinterrock(60 + i, 1.0)], (x, y, 0.1), i * 1.7, k)
        place([T.charred(rng, 4.4, M.bark(-1.0, (0.34, 0.30, 0.25)))], (-8, 2.0, -0.2), 1.0, 1.1)
        for x, y, k, sp in ((-3.6, 1.6, 1.0, 0.0), (-6.5, 0.6, 1.4, 1.0)):
            place([T.vent()], (x, y, -0.02), 0.4, k)
        jet = M.N('jet')
        jet.to((0.80, 0.90, 0.92, 1), 'Base Color').to((0.75, 0.95, 1.0, 1), 'Emission Color').to(0.45, 'Emission Strength').to(0.35, 'Roughness')
        s = Sculpt()
        for i in range(26):  # one is going off behind it
            t = i / 25
            a, d = i * 2.4, 0.10 + 0.85 * t ** 2
            s.ell((-6.5 + math.cos(a) * d, 0.6 + math.sin(a) * d, 0.3 + 5.4 * t ** 0.8), (0.24 + 0.26 * t,) * 3, k=0.15)
        s.mesh('jet', 0.07, jet.m, noise=lambda P: 0.07 * fbm(P, 3.0, 3, 5))
    elif biome == 'fiord':
        w = T.cliff(rng)
        w.location, w.rotation_euler = (-14, 2.5, -2.5), (0, 0, math.pi / 2)
        for i, (x, y, k) in enumerate(((-6, 3.4, 1.0), (-7.5, -2.4, 1.1))):
            place(T.tree(rng, h=4.8, crown=2.4, n=260, res=0.08, mossy=1.0, weep=True), (x, y, -0.2), i * 1.3, k)
        for i, (x, y, k) in enumerate(((-4.0, 1.8, 0.9), (-4.6, -3.2, 1.1), (-3.4, -1.7, 0.5))):
            place([T.fiordrock(60 + i)], (x, y, 0.1), i * 1.7, k)
        rain = M.N('rain')
        rain.to((0.65, 0.80, 0.95, 1), 'Emission Color').to(0.55, 'Emission Strength')
        for i in range(150):
            p = C(rng.uniform(-7, 1.8), rng.uniform(-3.2, 3.2), rng.uniform(-0.2, 5))
            if abs(p[1]) + abs(p[0]) > 1.5:
                tube('drop', [p, p + C(0.03, 0.07, 0.30)], 0.0045, rain.m, 4, up=(1, 0, 0))
        bolt = M.N('bolt')
        bolt.to((0.72, 0.80, 1.0, 1), 'Emission Color').to(14.0, 'Emission Strength')
        tube('bolt', [C(-10, 3.4, 7.5), C(-10, 2.7, 5.6), C(-10, 3.3, 4.7), C(-10, 2.4, 2.9), C(-10, 2.9, 2.2), C(-10, 2.3, 0.2)], 0.05, bolt.m, 6, up=(1, 0, 0))
    else:
        for i, (x, y, z, r) in enumerate(((-5, 2.6, 0.3, 1.3), (-6.5, -1.2, 0.5, 1.8), (-4.4, -3.2, 0.1, 0.9), (-7.5, 4.6, 0.9, 2.2))):
            b = T.boulder(60 + i, r, 1.15, M.rock(0.6, -1.0), res=0.04)
            b.location = (x, y, z)
    world((0.08, 0.17, 0.19), 0.40)
    warm = (1.0, 0.50, 0.30) if kind in ('boar', 'matriarch', 'bighog', 'goat', 'stag', 'whitepossum', 'ferret', 'wallaby', 'croc', 'cobra') else (1.0, 0.80, 0.58)
    area((4.2, -3.6, 4.0), (0, 0, ty), 1.4, 400, warm)
    area((-4.0, 4.0, 5.0), (0, 0, ty), 2.0, 1150, rimc)
    area((-2.5, -5.0, 3.2), (0, 0, ty), 1.6, 360, rimc)
    a = 0.62
    camera((dist * math.cos(a), -dist * math.sin(a), ty + 0.35), (0.12, 0, ty), lens=52, dof=dist - 0.5, fstop=2.0)
    shoot('portrait-' + kind, int(900 * scale), int(700 * scale), samples, (fogc, dist + 1.2, dist + 9, 1.0), (0.42, 0.34, 0.55, 1.5), (1.30, 0.97, (0.84, 1.0, 1.05), (1.06, 1.0, 0.92), 0.85), True, 0.25 if biome == 'bush' else 0, embers=22 if biome == 'bush' else 0, ember_box=(0.05, 0.95, 0.35, 1.0))


def icon(name, px=192, samples=40):
    """Weapon and ability icons on transparent ground."""
    rng = np.random.default_rng(4)
    reset()
    M._cache.clear()
    if name == 'fern':
        n = 5
        a = np.linspace(-0.55, 0.55, n)
        d = np.stack([0 * a, np.sin(a), np.cos(a)], 1)
        T.fronds('f', np.zeros((n, 3)) + C(0, 0, -0.95), d, (1, 0, 0), 2.05 - 0.4 * np.abs(a), 0.80, T.greens(rng, n) * 2.4, T.leafmat('frond', 0.1), droop=0.25, rise=0.12, seg=8)
    elif name == 'frost':
        ice = M.N('ice')
        ice.to((0.45, 0.78, 0.95, 1), 'Base Color').to(0.08, 'Roughness').to((0.15, 0.45, 0.70, 1), 'Emission Color').to(0.55, 'Emission Strength')
        for a, ln, r in ((0.15, 1.75, 0.27), (-0.42, 1.2, 0.19), (0.72, 1.1, 0.17), (-0.95, 0.75, 0.13), (1.25, 0.7, 0.12)):
            ax = C(0.1, math.sin(a), math.cos(a))
            o = lathe('shard', C(0, 0, -0.85), ax, [(0, r * 0.6), (0.15 * ln, r), (0.72 * ln, r * 0.72), (ln, 0)], ice.m, 6)
            for p in o.data.polygons:
                p.use_smooth = False
    elif name == 'paua':
        k = M.N('paua')
        v = k.n('ShaderNodeTexWave', {'Vector': k.coord(1.0), 'Scale': 1.5, 'Distortion': 6.0, 'Detail': 4.0}, bands_direction='Z').outputs[1]
        k.to(k.ramp(v, [(0.0, (0.02, 0.20, 0.32)), (0.3, (0.02, 0.50, 0.42)), (0.55, (0.20, 0.72, 0.38)), (0.8, (0.45, 0.16, 0.60)), (1.0, (0.05, 0.35, 0.60))]), 'Base Color').to(0.18, 'Roughness').to(0.65, 'Metallic')
        s = Sculpt().ell((0, 0, 0), (0.34, 1.0, 0.82)).ell((0.42, 0.05, 0.04), (0.40, 0.84, 0.66), k=0.05, cut=True)
        o = s.mesh('shell', 0.03, k.m, noise=lambda P: 0.02 * np.sin(np.hypot(P[..., 1] + 0.4, P[..., 2]) * 26))
        for i in range(5):
            lathe('hole', (0.02, -0.62 + 0.24 * i, 0.60 + 0.10 * math.sin(i * 0.8)), (1, 0, 0), [(-0.3, 0.05), (0.3, 0.05)], M.leather((0.02, 0.02, 0.02)), 10)
    elif name == 'kauri':
        for i, (y, z, r) in enumerate(((0, 0.30, 0.50), (-0.52, -0.32, 0.44), (0.52, -0.36, 0.44))):
            P = []
            m = 90
            core = Sculpt().ell((0, y, z), (r * 0.85,) * 3).mesh('core', 0.04, M.wood((0.16, 0.08, 0.035)))
            v = np.arange(m) + 0.5
            ph, th = np.arccos(1 - 2 * v / m), v * 2.39996
            nn = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
            for q in nn:
                lathe('scale', C(0, y, z) + q * r * 0.8, q + C(0, 0, 0.7), [(-0.02, 0.08), (0.06, 0.095), (0.12, 0.05), (0.15, 0.0)], M.wood((0.30, 0.165, 0.075)), 6)
    elif name == 'mortar':
        e = M.N('egg')
        n = e.noise(9, 4)
        e.to(e.mix(e.val(e.noise(22, 5, 0.8), [(0.58, 0), (0.62, 1)]), (0.72, 0.62, 0.44), (0.24, 0.16, 0.09)), 'Base Color').to(0.35, 'Roughness').to(e.bump(n, 0.15, 0.01), 'Normal')
        lathe('egg', (0, 0, 0), (0, 0.25, 0.97), [(-0.88 * math.cos(a) * (1 if a < 1.57 else 1.18), 0.70 * math.sin(a)) for a in np.linspace(0, math.pi, 30)], e.m, 40)
        lathe('ring', (0, -0.02, -0.10), (0, 0.25, 0.97), [(-0.10, 0.68), (-0.10, 0.75), (0.10, 0.75), (0.10, 0.66)], M.metal('rust'), 40)
        tube('fuse', [(0, 0.24, 1.0), (0.05, 0.30, 1.16), (0, 0.44, 1.22)], 0.035, M.leather(), 8, up=(1, 0, 0))
    elif name == 'hail':
        ice = M.N('ice')
        ice.to((0.72, 0.88, 0.97, 1), 'Base Color').to(0.12, 'Roughness').to((0.25, 0.5, 0.7, 1), 'Emission Color').to(0.35, 'Emission Strength').to(ice.bump(ice.noise(5, 5), 0.4, 0.05), 'Normal')
        for y, z, r in ((-0.10, 0.05, 0.46), (0.55, 0.42, 0.28), (-0.62, 0.52, 0.24), (0.48, -0.42, 0.30), (-0.55, -0.48, 0.27), (0.02, 0.76, 0.17), (0.05, -0.76, 0.18)):
            Sculpt().ell((0, y, z), (r, r * 1.05, r * 0.95)).mesh('stone', 0.03, ice.m, noise=lambda P: 0.03 * np.sin(P[..., 0] * 13 + 1) * np.sin(P[..., 1] * 11) * np.sin(P[..., 2] * 12 + 2))
    elif name == 'boomerang':
        w = M.wood((0.34, 0.33, 0.10))
        pts = [C(0, 0.86, -0.52), C(0, 0.52, 0.18), C(0, 0.0, 0.62), C(0, -0.52, 0.18), C(0, -0.86, -0.52)]
        tube('arm', pts, 0.20, w, 16, taper=[0.5, 1, 1.25, 1, 0.5], flat=0.45, up=(1, 0, 0))
        for i in range(15):  # flax binding
            t = i / 14
            a = C(0.02, 0.62 - 1.24 * t, 0.02 + 0.56 * math.sin(math.pi * t))
            tube('bind', [a + C(0.10, -0.10, -0.21), a + C(0.15, 0, 0), a + C(0.10, 0.10, 0.21)], 0.030, M.leather((0.42, 0.40, 0.17) if i % 3 else (0.09, 0.05, 0.02)), 8, up=(1, 0, 0))
    elif name == 'huhu':
        g = M.N('grub')
        g.to((0.78, 0.62, 0.40, 1), 'Base Color').to(0.28, 'Roughness').to(0.35, 'Subsurface Weight').to(0.08, 'Subsurface Scale')
        s = Sculpt()
        for i in range(11):
            t = i / 10
            a = -0.35 + t * 3.7
            r = 0.25 + 0.10 * math.sin(math.pi * min(1, t * 1.15))
            s.ell((0, 0.56 * math.cos(a) + 0.05, 0.56 * math.sin(a) - 0.12), (r * 1.05,) * 3, k=0.035)
        s.mesh('grub', 0.022, g.m)
        a = -0.62
        lathe('head', (0, 0.56 * math.cos(a) + 0.05, 0.56 * math.sin(a) - 0.12), (0.2, math.sin(-a), -math.cos(a)), [(0.17 * -math.cos(t), 0.19 * math.sin(t)) for t in np.linspace(0, math.pi, 14)], M.leather((0.10, 0.035, 0.01)), 20)
    elif name == 'leaf':  # three autumn blades
        for i, (a, c, ln) in enumerate(((-0.62, (0.50, 0.060, 0.012), 1.75), (0.62, (0.80, 0.42, 0.030), 1.75), (0.0, (0.78, 0.21, 0.015), 2.05))):
            d, side = C(0, math.sin(a), math.cos(a)), C(0, math.cos(a), -math.sin(a))
            b = C(0.12 * i, 0, -0.98)
            k = M.N(f'leafblade{i}')
            k.to(k.mix(k.noise(5, 5), c, tuple(v * 1.5 for v in c)), 'Base Color').to(0.42, 'Roughness').to(k.bump(k.noise(22, 5), 0.2, 0.01), 'Normal')
            tube('blade', [b + d * ln * 0.16, b + d * ln * 0.36, b + d * ln * 0.62, b + d * ln * 0.84, b + d * ln], 0.33, k.m, 12, taper=[0.10, 0.85, 1.0, 0.62, 0.02], flat=0.13, up=(1, 0, 0))
            vein = M.leather(tuple(v * 0.42 for v in c))
            tube('rib', [b, b + d * ln * 0.5 + C(0.05, 0, 0), b + d * ln * 0.94 + C(0.02, 0, 0)], 0.034, vein, 6, taper=[1.4, 1, 0.3], up=(1, 0, 0))
            for j in range(3):
                for s_ in (-1, 1):
                    q = b + d * ln * (0.34 + 0.16 * j) + C(0.045, 0, 0)
                    tube('vein', [q, q + (side * s_ * 0.8 + d) * 0.17], 0.017, vein, 5, taper=[1, 0.3], up=(1, 0, 0))
    elif name == 'ember':  # a coal with fire in its cracks, and flames
        k = M.N('coal')
        e = k.n('ShaderNodeTexVoronoi', {'Vector': k.coord(1.0), 'Scale': 2.6}, feature='DISTANCE_TO_EDGE').outputs[0]
        hot = k.val(e, [(0.035, 1), (0.10, 0)])
        k.to(k.mix(hot, (0.030, 0.022, 0.020), (1.0, 0.20, 0.01)), 'Base Color').to((1.0, 0.22, 0.015, 1), 'Emission Color').to(k.math('MULTIPLY', hot, 0.75), 'Emission Strength').to(0.8, 'Roughness').to(k.bump(e, 0.8, 0.08), 'Normal')
        o = T.boulder(5, 0.68, 0.95, k.m, res=0.04, sharp=0.9)
        o.location = (0.25, 0, -0.38)
        f = M.N('flame')
        z = f.n('ShaderNodeSeparateXYZ', {0: f.n('ShaderNodeTexCoord').outputs['Object']}).outputs[2]
        f.to(f.ramp(f.n('ShaderNodeMapRange', {0: z, 1: -0.4, 2: 1.05}).outputs[0], [(0.0, (1.0, 0.62, 0.08)), (0.45, (1.0, 0.24, 0.012)), (1.0, (0.62, 0.030, 0.005))]), 'Emission Color').to(0.60, 'Emission Strength').to((0.0, 0.0, 0.0, 1), 'Base Color')
        for y, h, w, sw in ((0, 1.10, 0.40, 0.12), (-0.40, 0.66, 0.29, -0.12), (0.42, 0.74, 0.30, 0.14)):
            tube('flame', [C(-0.1, y, -0.55), C(-0.1, y * 1.15 - sw, -0.05), C(-0.1, y * 0.95 + sw * 0.6, h * 0.55), C(-0.1, y * 0.8 - sw * 0.2, h)], w, f.m, 14, taper=[0.7, 1.0, 0.62, 0.02], flat=0.5, up=(1, 0, 0))
    elif name == 'glow':  # glow-worm lights on their threads, linked by a spark
        silk = M.N('silk')
        silk.to((0.50, 0.85, 1.0, 1), 'Emission Color').to(0.35, 'Emission Strength').to((0.1, 0.3, 0.4, 1), 'Base Color')
        bead = M.N('bead')
        bead.to((0.01, 0.50, 1.0, 1), 'Emission Color').to(0.50, 'Emission Strength').to((0.02, 0.45, 0.75, 1), 'Base Color').to(0.15, 'Roughness')
        for y, top in ((-0.86, 0.55), (-0.45, -0.15), (0.0, 0.42), (0.45, -0.25), (0.86, 0.35)):
            tube('silk', [C(-0.1, y, 1.15), C(-0.1, y + 0.02, top)], 0.018, silk.m, 6, up=(1, 0, 0))
            for j in range(4):
                Sculpt().ell((-0.1, y, 1.0 - (1.0 - top) * (j + 0.5) / 4), (0.045,) * 3).mesh('drop', 0.012, silk.m)
            Sculpt().ell((0, y, top - 0.12), (0.17, 0.17, 0.21)).mesh('bead', 0.025, bead.m)
        bolt = M.N('bolt')
        bolt.to((0.10, 0.80, 1.0, 1), 'Emission Color').to(0.75, 'Emission Strength').to((0.0, 0.1, 0.1, 1), 'Base Color')
        tube('bolt', [C(0.1, -1.05, -0.95), C(0.1, -0.58, -0.45), C(0.1, -0.40, -0.72), C(0.1, 0.16, -0.40), C(0.1, 0.38, -0.80), C(0.1, 1.05, -0.62)], 0.062, bolt.m, 8, taper=[0.3, 1, 1, 1, 1, 0.2], up=(1, 0, 0))
    elif name == 'mud':  # a flying ball of mud, bubbling and dripping
        k = M.N('mud')
        k.to(k.mix(k.noise(3, 5), (0.24, 0.115, 0.048), (0.48, 0.27, 0.125)), 'Base Color').to(0.16, 'Roughness').to(k.bump(k.noise(9, 4), 0.25, 0.03), 'Normal')
        s = Sculpt().ell((0, 0, 0.08), (0.62, 0.62, 0.60))
        for y, z, r, x in ((-0.28, 0.42, 0.23, 0.45), (0.30, 0.30, 0.17, 0.52), (0.02, -0.12, 0.20, 0.58), (-0.36, -0.10, 0.12, 0.52)):
            s.ell((x, y, z), (r, r, r), k=0.05)
        for y, z, ln, r in ((-0.42, -0.35, 0.42, 0.12), (0.0, -0.45, 0.60, 0.15), (0.40, -0.32, 0.36, 0.11)):
            s.path([C(0.1, y * 0.8, z + 0.15), C(0.1, y, z - ln * 0.55), C(0.1, y * 1.05, z - ln)], [r * 1.3, r * 0.55, r], 0.08)
        s.mesh('ball', 0.025, k.m, noise=lambda P: 0.02 * fbm(P, 3.5, 3, 4))
        for y, z, r in ((-0.82, 0.55, 0.13), (0.78, 0.62, 0.16), (0.90, 0.05, 0.09), (-0.88, 0.02, 0.10), (0.42, 0.98, 0.10), (-0.45, 1.0, 0.08)):
            Sculpt().ell((0, y, z), (r, r, r * 1.15)).mesh('drop', 0.02, k.m)
    elif name == 'wave':  # a breaking wave, curling over
        k = M.N('water')
        z = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeTexCoord').outputs['Object']}).outputs[2]
        k.to(k.ramp(k.n('ShaderNodeMapRange', {0: z, 1: -0.95, 2: 0.95}).outputs[0], [(0.0, (0.010, 0.10, 0.26)), (0.55, (0.015, 0.30, 0.52)), (1.0, (0.10, 0.66, 0.76))]), 'Base Color').to(0.10, 'Roughness').to((0.02, 0.35, 0.55, 1), 'Emission Color').to(0.35, 'Emission Strength').to(k.bump(k.noise(5, 4), 0.3, 0.03), 'Normal')
        foam = M.N('foam')
        foam.to((0.90, 0.96, 0.98, 1), 'Base Color').to(0.5, 'Roughness').to((0.6, 0.8, 0.9, 1), 'Emission Color').to(0.25, 'Emission Strength')
        s = Sculpt()
        arc = lambda t, r: C(0, 0.10 - math.cos(t) * r, -0.02 + math.sin(t) * r)
        s.path([C(0, -1.15, -0.85), C(0, -0.92, -0.45), arc(0.25, 0.80), arc(0.95, 0.76), arc(1.6, 0.70), arc(2.2, 0.62), arc(2.75, 0.55)], [0.42, 0.42, 0.36, 0.29, 0.22, 0.15, 0.07], 0.12)
        s.path([C(0, -1.05, -0.85), C(0, 0.0, -0.88), C(0, 1.10, -0.90)], [0.34, 0.27, 0.16], 0.18)
        s.mesh('water', 0.03, k.m, noise=lambda P: 0.02 * np.sin(P[..., 1] * 7 + P[..., 2] * 9))
        c = Sculpt()
        for i in range(17):
            t = 0.9 + 2.0 * i / 16
            r = 0.13 + 0.05 * math.sin(i * 2.3)
            c.ell(arc(t, 0.78 - 0.10 * (i / 16)) + C(0.16, 0, 0.04), (r, r, r), k=0.04)
        for y, q in ((0.95, 0.12), (0.70, 0.15), (0.42, 0.11), (1.12, 0.08)):
            c.ell((0.18, y, -0.70), (q, q, q), k=0.04)
        c.mesh('foam', 0.022, foam.m)
        for y, zz, r in ((0.90, 0.52, 0.09), (0.62, 0.92, 0.07), (1.02, 0.18, 0.06), (0.25, 1.02, 0.06)):
            Sculpt().ell((0.1, y, zz), (r, r, r)).mesh('drop', 0.015, foam.m)
    elif name == 'echo':  # a horn of kauri, and what comes out of it
        g = M.N('sound')
        g.to((0.05, 0.45, 0.75, 1), 'Base Color').to((0.02, 0.55, 1.0, 1), 'Emission Color').to(0.75, 'Emission Strength')
        w = M.wood((0.20, 0.080, 0.028))
        d = C(0.30, 0.80, 0.52)
        lathe('horn', C(0, -0.82, -0.62), d, [(0, 0.10), (0.08, 0.17), (0.16, 0.12), (0.45, 0.17), (0.75, 0.29), (0.95, 0.47), (1.03, 0.60), (1.06, 0.55), (0.92, 0.38), (0.6, 0.16), (0.3, 0)], w, 48)
        for t, r in ((0.30, 0.165), (0.62, 0.245)):
            lathe('band', C(0, -0.82, -0.62) + d / np.linalg.norm(d) * t, d, [(-0.05, r - 0.03), (-0.05, r + 0.03), (0.05, r + 0.05), (0.05, r - 0.02)], M.metal('rust'), 40)
        a0 = math.atan2(0.52, 0.80)
        for r in (0.42, 0.68, 0.94):
            tube('wave', [C(0.3, -0.12 + r * math.cos(a0 + t), -0.10 + r * math.sin(a0 + t)) for t in np.linspace(-0.72, 0.72, 11)], 0.062, g.m, 8, up=(1, 0, 0), taper=[0.3, 1, 0.3])
    elif name == 'lantern':  # glow-worms in a jar
        w = M.wood((0.17, 0.070, 0.026))
        glass = M.N('glass')
        glass.to((0.06, 0.42, 0.20, 1), 'Base Color').to(0.04, 'Roughness').to(0.45, 'Transmission Weight').to((0.01, 0.55, 0.16, 1), 'Emission Color').to(0.22, 'Emission Strength')
        worm = M.N('worm')
        worm.to((0.55, 1.0, 0.10, 1), 'Emission Color').to(1.1, 'Emission Strength').to((0.1, 0.6, 0.2, 1), 'Base Color')
        up = (0, 0, 1)
        lathe('base', (0, 0, -1.08), up, [(0, 0), (0, 0.60), (0.08, 0.68), (0.20, 0.60), (0.26, 0.50), (0.26, 0)], w, 48)
        lathe('jar', (0, 0, -0.82), up, [(0, 0.46), (0.22, 0.60), (0.62, 0.62), (0.92, 0.50), (1.02, 0.44)], glass.m, 48)
        lathe('lid', (0, 0, 0.18), up, [(0, 0), (0, 0.50), (0.07, 0.60), (0.18, 0.56), (0.34, 0.26), (0.40, 0.10), (0.42, 0)], w, 48)
        lathe('band', (0, 0, -0.84), up, [(0, 0.48), (0.02, 0.54), (0.11, 0.57), (0.13, 0.50)], M.metal('rust'), 48)
        tube('handle', [C(0, 0.30 * math.cos(t), 0.72 + 0.30 * math.sin(t)) for t in np.linspace(-1.0, math.pi + 1.0, 15)], 0.05, M.metal('rust'), 8, up=(1, 0, 0))
        for y, z, a in ((-0.24, -0.50, 0.5), (0.20, -0.62, -0.7), (0.02, -0.28, 1.4), (0.30, -0.18, 0.2), (-0.30, -0.06, -0.5)):
            p, q = C(0.32, y, z), C(0, math.cos(a), math.sin(a)) * 0.13
            tube('worm', [p - q, p + C(0.04, 0, 0.03), p + q], 0.062, worm.m, 8, up=(1, 0, 0), taper=[0.6, 1, 0.6])
    elif name == 'dart':  # thorn, poison, and a tuft to steer it
        d = C(0.05, 0.72, 0.70)
        d /= np.linalg.norm(d)
        p = C(0, -0.72, -0.70)
        ven = M.N('venom')
        ven.to((0.20, 0.85, 0.05, 1), 'Base Color').to(0.12, 'Roughness').to((0.10, 0.70, 0.02, 1), 'Emission Color').to(0.45, 'Emission Strength')
        lathe('shaft', p + d * 0.45, d, [(-0.12, 0), (-0.10, 0.07), (0.30, 0.085), (0.42, 0.15), (0.56, 0.15), (0.66, 0.06)], M.wood((0.34, 0.19, 0.075)), 20)
        for t in (0.60, 0.92):
            lathe('wrap', p + d * t, d, [(0, 0.08), (0.02, 0.17), (0.07, 0.17), (0.09, 0.08)], M.metal('rust'), 20)
        lathe('point', p + d * 1.05, d, [(0, 0.05), (0.42, 0.042), (0.44, 0.085), (0.95, 0)], ven.m, 20)
        Sculpt().ell((0.05, 0.84, 0.20), (0.075, 0.075, 0.10)).ell((0.05, 0.84, 0.32), (0.03, 0.03, 0.07), k=0.05).mesh('drop', 0.015, ven.m)
        n = 12
        side = np.cross(d, C(1, 0, 0))
        a = np.arange(n) / n * 6.283
        out = np.stack([C(1, 0, 0) * math.cos(t) + side * math.sin(t) for t in a])
        cards('tuft', p + d * 0.62 + out * 0.06, out, -d + out * (0.55 + 0.75 * (np.arange(n) % 2))[:, None], np.full(n, 0.80), np.full(n, 0.34), np.array([(0.80, 0.10, 0.04), (1.0, 0.50, 0.05)])[np.arange(n) % 2] * (0.8 + 0.4 * rng.random((n, 1))), M.feather(), rng, lift=0.05, curl=0.1, seg=6, twist=0)
    elif name == 'whip':  # plaited flax
        flax = M.wood((0.20, 0.30, 0.06))
        t = np.linspace(0, 1, 60)
        a = 2.6 + t * 10.5
        r = 0.90 - 0.66 * t
        path = np.stack([0.25 * t, r * np.cos(a) + 0.10, r * np.sin(a) + 0.12], 1)
        for k in range(3):
            w = t * 58 + k * 2.094
            nrm = np.stack([0 * a, np.cos(a), np.sin(a)], 1)
            tube('strand', path + (nrm * np.cos(w)[:, None] + C(1, 0, 0) * np.sin(w)[:, None]) * (0.062 * (1 - 0.6 * t))[:, None], 0.070, flax, 8, up=(1, 0, 0), taper=[1, 0.9, 0.35])
        q = path[0]
        d = q - path[1]
        d /= np.linalg.norm(d)
        lathe('grip', q - d * 0.05, d, [(0, 0.10), (0.03, 0.15), (0.12, 0.125), (0.60, 0.115), (0.68, 0.16), (0.76, 0.12), (0.78, 0)], M.wood((0.20, 0.075, 0.025)), 24)
        for k in range(4):
            lathe('wrap', q + d * (0.16 + 0.11 * k), d, [(0, 0.115), (0.02, 0.14), (0.05, 0.14), (0.07, 0.115)], M.leather((0.42, 0.20, 0.07)), 24)
    elif name == 'pot':  # mushrooms, and the pot they go off in
        clay = M.rock(0.5, -1.2, (0.30, 0.095, 0.035), (0.52, 0.19, 0.075))
        up = (0, 0, 1)
        lathe('pot', (0, 0, -1.05), up, [(0, 0), (0, 0.40), (0.10, 0.56), (0.34, 0.74), (0.62, 0.72), (0.80, 0.58), (0.86, 0.64), (0.96, 0.66), (1.0, 0.60), (0.92, 0.52), (0.80, 0.45), (0.80, 0)], clay, 48)
        cap, stem = M.N('cap'), M.N('stem')
        cap.to((0.42, 0.07, 0.62, 1), 'Base Color').to(0.25, 'Roughness').to((0.42, 0.03, 0.75, 1), 'Emission Color').to(0.35, 'Emission Strength')
        stem.to((0.80, 0.62, 0.74, 1), 'Base Color').to(0.5, 'Roughness')
        for y, x, z, r, lean in ((-0.24, 0.12, 0.26, 0.40, -0.22), (0.28, 0.10, 0.48, 0.46, 0.18), (0.02, 0.34, 0.02, 0.27, 0.05), (-0.42, 0.20, -0.02, 0.21, -0.5), (0.48, 0.26, 0.02, 0.20, 0.5)):
            u = C(0.12, lean, 1)
            u /= np.linalg.norm(u)
            tube('stem', [C(x * 0.5, y * 0.6, -0.30), C(x * 0.8, y * 0.85, (z - 0.3) / 2), C(x, y, z + 0.02)], r * 0.26, stem.m, 10, up=(1, 0, 0))
            lathe('cap', C(x, y, z), u, [(0.04, 0), (0.0, r * 0.55), (-0.03, r * 0.95), (0.03, r), (0.20 * r / 0.4, r * 0.86), (0.40 * r / 0.4, r * 0.50), (0.48 * r / 0.4, 0)], cap.m, 28)
            for j in range(5):
                b = j * 1.257 + 0.5
                v = C(math.cos(b), math.sin(b), 0)
                Sculpt().ell(tuple(C(x, y, z) + u * r * 0.62 + v * r * 0.60), (r * 0.13,) * 3).mesh('spot', 0.02, stem.m)
    elif name == 'cactus':  # round, green and full of needles
        for o in T.cactus(rng, 2):
            o.matrix_world = Matrix.Translation(Vector((0, 0, -0.72))) @ Matrix.Rotation(0.28, 4, 'Y') @ Matrix.Rotation(0.18, 4, 'X') @ Matrix.Scale(1.36, 4) @ o.matrix_world
        bone = M.horn((0.95, 0.85, 0.55), (0.55, 0.32, 0.10), 0, 0, 0.5)
        for a in np.arange(9) / 9 * 6.283 + 0.35:
            d = C(0.1, math.cos(a), math.sin(a))
            lathe('needle', C(0.1, 0, -0.12) + d * 0.76, d, [(0, 0.035), (0.05, 0.04), (0.30, 0.0)], bone, 8)
    elif name == 'sand':  # a gust of it
        gold = M.N('grain')
        gold.to((0.95, 0.55, 0.17, 1), 'Base Color').to(0.6, 'Roughness').to((0.9, 0.42, 0.08, 1), 'Emission Color').to(0.18, 'Emission Strength')
        d = C(0.15, 0.90, 0.38)
        d /= np.linalg.norm(d)
        p = C(0.1, -1.02, -0.52)
        lathe('barrel', p, d, [(-0.10, 0), (-0.10, 0.20), (0.0, 0.26), (0.20, 0.26), (0.30, 0.19), (0.42, 0.21), (0.72, 0.36), (0.76, 0.40), (0.80, 0.36), (0.6, 0.2), (0.5, 0)], M.metal('rust'), 32)
        for t in (0.04, 0.34):
            lathe('band', p + d * t, d, [(0, 0.20), (0.02, 0.30), (0.10, 0.30), (0.12, 0.20)], M.leather((0.42, 0.20, 0.07)), 32)
        side = np.cross(d, C(1, 0, 0))
        for _ in range(150):
            s = rng.uniform(0.72, 2.25) ** 1.0
            a, r = rng.uniform(0, 6.283), 0.40 * s * math.sqrt(rng.random())
            q = (0.035 + 0.085 * rng.random() ** 2) * (1.25 - 0.25 * s)
            c = p + d * s + (C(1, 0, 0) * math.cos(a) + side * math.sin(a)) * r
            Sculpt().ell(tuple(c), (q, q, q)).mesh('grain', q * 0.4, gold.m)
    elif name == 'vortex':  # a small tornado
        gold = M.N('grain')
        gold.to((0.95, 0.56, 0.20, 1), 'Base Color').to(0.55, 'Roughness').to((0.9, 0.42, 0.08, 1), 'Emission Color').to(0.15, 'Emission Strength')
        core = M.N('core')
        core.to((0.42, 0.20, 0.07, 1), 'Base Color').to(0.8, 'Roughness')
        lathe('core', (0, 0, -1.05), (0.0, 0.0, 1), [(0, 0.02), (0.5, 0.13), (1.1, 0.34), (1.6, 0.60), (1.85, 0.74), (1.80, 0.5), (1.4, 0)], core.m, 40)
        for k in range(3):
            t = np.linspace(0, 1, 46)
            a = t * 13 + k * 2.094
            r = 0.05 + 0.98 * t ** 1.45
            tube('band', np.stack([r * np.cos(a) * 0.8, r * np.sin(a) + 0.10 * np.sin(t * 5), -1.08 + 1.95 * t + 0.10 * r * np.cos(a)], 1), 0.085, gold.m, 8, taper=[0.35, 0.8, 1.2, 1.5, 0.1])
        for _ in range(26):
            a, t = rng.uniform(0, 6.283), rng.uniform(0.05, 1)
            r, q = 0.25 + 1.0 * t ** 1.3, 0.03 + 0.05 * rng.random() ** 2
            Sculpt().ell((r * math.cos(a), r * math.sin(a), -1.05 + 1.9 * t), (q, q, q)).mesh('grain', q * 0.45, gold.m)
    elif name in ('flame', 'steam'):  # a nozzle, and what comes out of it
        d = C(0.15, 0.80, 0.60)
        d /= np.linalg.norm(d)
        p = C(0.1, -0.95, -0.78)
        side = np.cross(d, C(1, 0, 0))
        hot = name == 'flame'
        lathe('barrel', p, d, [(-0.14, 0), (-0.14, 0.22), (0.0, 0.29), (0.26, 0.29), (0.34, 0.20), (0.62, 0.17), (0.66, 0.25), (0.80, 0.27), (0.82, 0.20), (0.7, 0.12), (0.6, 0)], M.metal('rust' if hot else 'steel'), 32)
        for t in (0.05, 0.40):
            lathe('band', p + d * t, d, [(0, 0.20), (0.02, 0.32 if t < 0.2 else 0.22), (0.10, 0.32 if t < 0.2 else 0.22), (0.12, 0.20)], M.leather((0.42, 0.20, 0.07)) if hot else M.metal('rust'), 32)
        if hot:
            for k, (col, w, ln, x) in enumerate((((0.95, 0.075, 0.006), 1.0, 1.0, 0.0), ((1.0, 0.27, 0.012), 0.70, 0.84, 0.16), ((1.0, 0.66, 0.06), 0.38, 0.60, 0.32))):
                fire = M.N(f'fire{k}')
                fire.to((*col, 1), 'Emission Color').to(0.75, 'Emission Strength').to((0, 0, 0, 1), 'Base Color')
                for a, l, r, sw in ((0, 1.55, 0.44, 0.08), (0.46, 1.12, 0.29, 0.13), (-0.46, 1.16, 0.29, -0.13), (0.22, 1.36, 0.27, -0.09), (-0.22, 1.40, 0.27, 0.09)):
                    e = d * math.cos(a) + side * math.sin(a)
                    q = p + d * 0.74 + C(x, 0, 0)
                    n = np.cross(e, C(1, 0, 0))
                    tube('flame', [q, q + e * l * ln * 0.34 + n * sw, q + e * l * ln * 0.68 - n * sw, q + e * l * ln + n * sw * 0.6], r * w, fire.m, 14, taper=[0.30, 1.0, 0.72, 0.02], flat=0.6, up=(1, 0, 0))
        else:
            puff = M.N('puff')
            puff.to((0.86, 0.94, 0.98, 1), 'Base Color').to(0.9, 'Roughness').to((0.55, 0.78, 0.90, 1), 'Emission Color').to(0.28, 'Emission Strength')
            s = Sculpt()
            for t, o, r in ((0.90, 0, 0.17), (1.12, 0.10, 0.23), (1.16, -0.13, 0.21), (1.42, 0.26, 0.28), (1.44, -0.05, 0.31), (1.42, -0.34, 0.25), (1.74, 0.46, 0.27), (1.80, 0.12, 0.36), (1.76, -0.28, 0.34), (2.06, 0.34, 0.26), (2.10, -0.06, 0.27), (1.66, -0.58, 0.20)):
                s.ell(tuple(p + d * t + side * o + C(0.1 * math.sin(t * 9), 0, 0)), (r, r, r), k=0.05)
            s.mesh('cloud', 0.03, puff.m, noise=lambda P: 0.03 * fbm(P, 3.2, 3, 5))
            drop = M.N('drop')
            drop.to((0.10, 0.62, 0.85, 1), 'Base Color').to(0.08, 'Roughness').to((0.05, 0.45, 0.7, 1), 'Emission Color').to(0.3, 'Emission Strength')
            for t, o, r in ((1.02, 0.42, 0.07), (1.30, -0.62, 0.08), (1.20, 0.62, 0.05), (0.98, -0.42, 0.05)):
                Sculpt().ell(tuple(p + d * t + side * o), (r, r, r * 1.2)).mesh('drop', 0.015, drop.m)
    elif name == 'lavaball':  # half set, and dripping
        k = M.N('crust')
        e = k.n('ShaderNodeTexVoronoi', {'Vector': k.coord(1.0), 'Scale': 2.3}, feature='DISTANCE_TO_EDGE').outputs[0]
        hot = k.val(e, [(0.04, 1), (0.13, 0)])
        k.to(k.mix(hot, (0.045, 0.026, 0.022), (1.0, 0.20, 0.01)), 'Base Color').to((1.0, 0.24, 0.012, 1), 'Emission Color').to(k.math('MULTIPLY', hot, 0.95), 'Emission Strength').to(0.75, 'Roughness').to(k.bump(e, 0.9, 0.09), 'Normal')
        Sculpt().ell((0.1, 0.22, 0.24), (0.70, 0.70, 0.68)).mesh('ball', 0.025, k.m, noise=lambda P: 0.05 * fbm(P, 2.2, 3, 4))
        for i, (col, w, x) in enumerate((((0.95, 0.10, 0.008), 1.0, -0.35), ((1.0, 0.45, 0.03), 0.6, -0.12))):
            fire = M.N(f'fire{i}')
            fire.to((*col, 1), 'Emission Color').to(0.7, 'Emission Strength').to((0, 0, 0, 1), 'Base Color')
            for a, l, r in ((0, 1.65, 0.42), (0.42, 1.30, 0.30), (-0.42, 1.30, 0.30)):
                b = 3.9 + a
                u, v = C(0, math.cos(b), math.sin(b)), C(0, -math.sin(b), math.cos(b))
                q = C(x, 0.18, 0.20) + v * a * 0.75
                tube('tail', [q, q + u * l * 0.45 + v * 0.07, q + u * l * 0.75 - v * 0.05, q + u * l], r * w, fire.m, 12, taper=[1.1, 0.95, 0.5, 0.02], flat=0.6, up=(1, 0, 0))
    elif name == 'pocketgeyser':  # a small cone of stone, and its great ambition
        stone = M.rock(0.5, -1.2, (0.46, 0.33, 0.19), (0.80, 0.64, 0.42))
        up = (0, 0, 1)
        lathe('cone', (0, 0, -1.08), up, [(0, 0), (0, 0.82), (0.08, 0.84), (0.26, 0.60), (0.56, 0.42), (0.70, 0.46), (0.76, 0.40), (0.68, 0.30), (0.60, 0)], stone, 40)
        lathe('ring', (0, 0, -0.64), up, [(0, 0.42), (0.02, 0.52), (0.12, 0.50), (0.14, 0.40)], M.metal('rust'), 40)
        w = M.N('water')
        w.to((0.10, 0.62, 0.85, 1), 'Base Color').to(0.10, 'Roughness').to((0.03, 0.42, 0.65, 1), 'Emission Color').to(0.35, 'Emission Strength')
        foam = M.N('foam')
        foam.to((0.88, 0.96, 1.0, 1), 'Base Color').to(0.5, 'Roughness').to((0.55, 0.80, 0.92, 1), 'Emission Color').to(0.30, 'Emission Strength')
        tube('jet', [C(0, 0, -0.48), C(0, 0.02, 0.05), C(0, -0.02, 0.62)], 0.27, w.m, 16, taper=[0.9, 0.85, 1.15], up=(1, 0, 0))
        for a, l, h in ((-1, 0.62, 0.30), (1, 0.66, 0.26), (-1, 0.36, 0.44), (1, 0.34, 0.46)):
            tube('arc', [C(0.12, 0, 0.35), C(0.14, a * l * 0.45, 0.62 + h), C(0.14, a * l * 0.92, 0.50 + h * 0.9), C(0.14, a * l * 1.18, 0.08 + h * 0.6)], 0.115, w.m, 10, taper=[1.2, 1.1, 0.9, 0.35], up=(1, 0, 0))
        s = Sculpt()
        for y, z, r in ((0, 0.86, 0.27), (-0.26, 0.76, 0.20), (0.27, 0.78, 0.20), (-0.10, 1.04, 0.16), (0.14, 1.05, 0.14), (-0.46, 0.68, 0.12), (0.48, 0.68, 0.12)):
            s.ell((0.2, y, z), (r, r, r), k=0.05)
        s.mesh('foam', 0.025, foam.m, noise=lambda P: 0.02 * fbm(P, 5, 3, 4))
        for y, z, r in ((-0.88, 0.10, 0.09), (0.92, 0.02, 0.08), (-0.66, -0.12, 0.06), (0.70, -0.18, 0.07), (-0.80, 0.86, 0.06), (0.84, 0.84, 0.07)):
            Sculpt().ell((0.1, y, z), (r, r, r * 1.25)).mesh('drop', 0.015, foam.m)
    elif name == 'zap':  # one bolt, and the sparks round it
        import bpy
        for k, (grow, x, col, e) in enumerate(((1.0, 0.0, (0.02, 0.22, 0.95), 0.85), (0.72, 0.20, (0.35, 0.85, 1.0), 0.95))):
            m = M.N(f'bolt{k}')
            m.to((*col, 1), 'Emission Color').to(e, 'Emission Strength').to((0.0, 0.03, 0.10, 1), 'Base Color').to(0.3, 'Roughness')
            o = [(0.36, 1.10), (-0.46, 0.02), (-0.06, 0.02), (-0.34, -1.12), (0.52, 0.24), (0.10, 0.24), (0.62, 1.10)]
            cy, cz = 0.05, 0.10
            q = [((y - cy) * grow + cy, (z - cz) * grow + cz) for y, z in o]
            n = len(q)
            v = [(x + 0.12, y, z) for y, z in q] + [(x - 0.12, y, z) for y, z in q]
            me = bpy.data.meshes.new('bolt')
            me.from_pydata(v, [], [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)])
            me.materials.append(m.m)
            ob = bpy.data.objects.new('bolt', me)
            bpy.context.collection.objects.link(ob)
            b = ob.modifiers.new('b', 'BEVEL')
            b.width, b.segments = 0.035, 3
        spark = M.N('spark')
        spark.to((0.12, 0.65, 1.0, 1), 'Emission Color').to(0.9, 'Emission Strength').to((0, 0, 0, 1), 'Base Color')
        for y, z, a, l in ((-0.82, 0.62, 2.5, 0.42), (0.90, -0.30, -0.6, 0.42), (-0.78, -0.42, 3.7, 0.36), (0.98, 0.52, 0.3, 0.30)):
            u, w = C(0, math.cos(a), math.sin(a)), C(0, -math.sin(a), math.cos(a))
            q = C(0, y, z)
            tube('spark', [q - u * l * 0.5, q - u * l * 0.1 + w * 0.10, q + u * l * 0.1 - w * 0.10, q + u * l * 0.5], 0.05, spark.m, 6, taper=[0.2, 1, 1, 0.2], up=(1, 0, 0))
    elif name == 'buoy':  # a storm on a string
        def paint(n, c, r=0.35):
            m = M.N(n)
            return m.to((*c, 1), 'Base Color').to(r, 'Roughness').m
        red, white, iron = paint('red', (0.72, 0.045, 0.022)), paint('white', (0.86, 0.82, 0.72)), M.metal('steel')
        up = C(0, 0.16, 1)
        up /= np.linalg.norm(up)
        b = C(0, -0.10, -1.08)
        lathe('hull', b, up, [(0, 0), (0.0, 0.52), (0.20, 0.80), (0.36, 0.80), (0.50, 0.66)], red, 48)
        lathe('band', b, up, [(0.50, 0.66), (0.74, 0.52), (0.86, 0.46)], white, 48)
        lathe('top', b, up, [(0.86, 0.46), (0.98, 0.40), (1.02, 0)], red, 48)
        side = np.cross(up, C(1, 0, 0))
        for i in range(5):
            a = i * 1.257 + 0.3
            o = b + (C(1, 0, 0) * math.cos(a) + side * math.sin(a)) * 0.32
            tube('bar', [o + up * 0.98, o + up * 1.30, o + up * 1.62], 0.028, iron, 8, up=(1, 0, 0))
        lathe('cap', b, up, [(1.60, 0), (1.60, 0.40), (1.70, 0.36), (1.80, 0.12), (2.04, 0.035), (2.18, 0)], iron, 32)
        orb = M.N('orb')
        orb.to((0.15, 0.70, 1.0, 1), 'Emission Color').to(1.0, 'Emission Strength').to((0, 0.05, 0.1, 1), 'Base Color')
        c = b + up * 1.30
        Sculpt().ell(tuple(c), (0.19, 0.19, 0.19)).mesh('orb', 0.02, orb.m)
        for a, l in ((0.25, 0.92), (2.75, 0.90), (1.05, 0.80), (3.75, 0.70), (-0.55, 0.72)):
            u, w = C(0, math.cos(a), math.sin(a)), C(0, -math.sin(a), math.cos(a))
            tube('arc', [c + C(0.3, 0, 0), c + C(0.3, 0, 0) + u * l * 0.35 + w * 0.09, c + C(0.3, 0, 0) + u * l * 0.55 - w * 0.09, c + C(0.3, 0, 0) + u * l], 0.042, orb.m, 6, taper=[0.8, 1, 0.9, 0.15], up=(1, 0, 0))
    elif name in ('blower', 'snowball'):
        snow = M.N('snow')
        snow.to((0.80, 0.88, 0.96, 1), 'Base Color').to(0.75, 'Roughness').to((0.30, 0.52, 0.80, 1), 'Emission Color').to(0.22, 'Emission Strength')
        air = M.N('air')
        air.to((0.10, 0.45, 0.80, 1), 'Base Color').to(0.3, 'Roughness').to((0.06, 0.42, 0.90, 1), 'Emission Color').to(0.55, 'Emission Strength')
        if name == 'blower':  # one flake, and the wind that brings it
            c = C(0.25, 0.26, 0.12)
            for i in range(6):
                a = i * math.pi / 3 + 0.2
                u, v = C(0, math.cos(a), math.sin(a)), C(0, -math.sin(a), math.cos(a))
                tube('arm', [c, c + u * 0.45, c + u * 0.86], 0.092, snow.m, 10, taper=[1, 1, 0.75], up=(1, 0, 0))
                for t, l in ((0.40, 0.30), (0.64, 0.22)):
                    for s in (1, -1):
                        q = c + u * t
                        tube('twig', [q, q + u * l * 0.7 + v * s * l * 0.8], 0.068, snow.m, 8, taper=[1, 0.7], up=(1, 0, 0))
            for z, y0, y1, h in ((0.66, -1.12, -0.10, 0.12), (0.06, -1.18, -0.35, -0.10), (-0.60, -1.05, 0.25, -0.14)):
                n = 9
                q = [C(-0.2, y0 + (y1 - y0) * k / (n - 1), z + h * math.sin(k * 0.75)) for k in range(n)]
                tube('gust', q, 0.095, air.m, 10, taper=[0.1, 0.5, 0.8, 1, 1, 1, 0.9, 0.7, 0.3], up=(1, 0, 0))
        else:  # it has come a long way already
            Sculpt().ell((0.1, 0.24, 0.16), (0.80, 0.80, 0.80)).mesh('ball', 0.025, snow.m, noise=lambda P: 0.055 * fbm(P, 3.2, 3, 4) + 0.02 * fbm(P, 9, 2, 5))
            twig = M.bark(-1.0, (0.16, 0.085, 0.040))
            for y, z, a, l in ((0.62, 0.70, 0.6, 0.42), (-0.12, 0.52, 2.2, 0.34)):
                q = C(0.72, y, z)
                tube('twig', [q, q + C(0.05, math.cos(a), math.sin(a)) * l * 0.6, q + C(0, math.cos(a + 0.3), math.sin(a + 0.3)) * l], 0.045, twig, 8, taper=[1, 0.8, 0.4], up=(1, 0, 0))
            for y, z, r in ((0.45, -0.05, 0.10), (0.02, 0.10, 0.075), (0.66, 0.24, 0.07)):
                b = T.boulder(int(r * 900), r, 0.8, M.rock(0.5, -1.0, (0.08, 0.09, 0.10), (0.26, 0.29, 0.33)), res=0.02)
                b.location = (0.86, y, z)
            for y, z, r in ((-0.72, -0.62, 0.20), (-1.00, -0.40, 0.13), (-0.42, -0.86, 0.15), (-0.92, -0.86, 0.09)):
                Sculpt().ell((0.1, y, z), (r, r, r)).mesh('lump', 0.02, snow.m, noise=lambda P: 0.03 * fbm(P, 6, 3, 4))
            for r, a0, a1 in ((1.10, 1.75, 2.85), (1.02, 3.3, 3.95)):
                q = [C(-0.2, 0.24 + math.cos(a) * r, 0.16 + math.sin(a) * r) for a in np.linspace(a0, a1, 7)]
                tube('gust', q, 0.075, air.m, 10, taper=[0.1, 0.7, 1, 1, 1, 0.7, 0.1], up=(1, 0, 0))
    elif name == 'pincers':  # snap
        red = M.N('shell')
        v = red.n('ShaderNodeTexVoronoi', {'Vector': red.coord(1.0), 'Scale': 9.0}).outputs[0]
        red.to(red.mix(red.val(v, [(0.10, 1), (0.28, 0)]), (0.62, 0.060, 0.016), (0.95, 0.34, 0.12)), 'Base Color').to(0.28, 'Roughness').to(red.bump(v, 0.35, 0.04), 'Normal')
        tip = M.N('tip')
        tip.to((0.90, 0.72, 0.50, 1), 'Base Color').to(0.3, 'Roughness')
        s = Sculpt()
        s.ell((0, -0.22, -0.34), (0.40, 0.52, 0.56), k=0.12).ell((0, -0.50, -0.80), (0.26, 0.28, 0.26), k=0.12)
        for a in np.linspace(0, 1, 9):  # the fixed finger, on the left
            s.ell((0, -0.52 - 0.12 * math.sin(a * 3.1), 0.0 + 0.92 * a), ((0.30 - 0.17 * a,) * 3), k=0.10)
        s.mesh('hand', 0.025, red.m, noise=lambda P: 0.02 * fbm(P, 5, 3, 4))
        s = Sculpt()
        for a in np.linspace(0, 1, 10):  # the one that moves
            s.ell((0.05, 0.20 + 0.52 * math.sin(a * 2.5 + 0.25), -0.12 + 1.02 * a), ((0.27 - 0.15 * a,) * 3), k=0.10)
        s.mesh('finger', 0.025, red.m, noise=lambda P: 0.02 * fbm(P, 5, 3, 4))
        lathe('t1', C(0, -0.54, 0.84), C(0, 0.32, 1), [(0, 0.135), (0.14, 0.10), (0.32, 0)], tip.m, 20)
        lathe('t2', C(0.05, 0.44, 0.82), C(0, -0.62, 0.8), [(0, 0.135), (0.14, 0.10), (0.32, 0)], tip.m, 20)
        for y, z, d in ((-0.33, 0.20, 1), (-0.36, 0.44, 1), (-0.42, 0.66, 1), (0.24, 0.12, -1), (0.42, 0.34, -1), (0.42, 0.58, -1)):
            lathe('tooth', C(0.05, y, z), C(0.1, d, 0.1), [(0, 0.085), (0.17, 0)], tip.m, 12)
    elif name == 'puffer':  # it is not happy about this
        skin = M.N('skin')
        z = skin.n('ShaderNodeSeparateXYZ', {'Vector': skin.coord(1.0)}).outputs[2]
        v = skin.n('ShaderNodeTexVoronoi', {'Vector': skin.coord(1.0), 'Scale': 3.6}).outputs[0]
        top = skin.mix(skin.val(v, [(0.16, 1), (0.24, 0)]), (0.90, 0.42, 0.030), (0.24, 0.085, 0.012))
        skin.to(skin.mix(skin.val(z, [(-0.26, 1), (0.02, 0)]), top, (0.92, 0.80, 0.56)), 'Base Color').to(0.30, 'Roughness')
        def paint(n, c, r=0.35):
            m = M.N(n)
            return m.to((*c, 1), 'Base Color').to(r, 'Roughness').m
        Sculpt().ell((0, 0, 0), (0.76, 0.76, 0.74)).mesh('fish', 0.025, skin.m)
        horn, orange = paint('horn', (0.95, 0.86, 0.62)), paint('fin', (0.95, 0.24, 0.035))
        for i in range(54):
            y = 1 - 2 * (i + 0.5) / 54
            a = i * 2.39996
            d = C(math.cos(a) * math.sqrt(1 - y * y), math.sin(a) * math.sqrt(1 - y * y), y)
            if d[0] < -0.35 or (d[0] > 0.70 and d[2] > -0.35):
                continue
            lathe('spine', d * 0.72, d, [(0, 0.070), (0.12, 0.042), (0.34, 0)], horn, 10)
        for s in (1, -1):
            e = C(0.60, 0.30 * s, 0.24)
            Sculpt().ell(tuple(e), (0.20, 0.215, 0.225)).mesh('eye', 0.02, paint('white', (0.92, 0.90, 0.84), 0.15))
            Sculpt().ell(tuple(e + C(0.155, -0.02 * s, -0.01)), (0.08, 0.115, 0.125)).mesh('pupil', 0.015, paint('pupil', (0.012, 0.010, 0.010), 0.06))
            Sculpt().ell(tuple(e + C(0.225, -0.05 * s + 0.03, 0.05)), (0.02, 0.030, 0.032)).mesh('shine', 0.008, paint('shine', (1, 1, 1), 0.1))
            tube('brow', [e + C(0.17, -0.20 * s, 0.13), e + C(0.17, 0, 0.225), e + C(0.10, 0.20 * s, 0.24)], 0.055, orange, 8, taper=[1, 1, 0.5], up=(1, 0, 0))
            tube('fin', [C(0.25, 0.68 * s, -0.02), C(0.28, 0.90 * s, 0.02), C(0.25, 1.12 * s, 0.10)], 0.20, orange, 12, taper=[0.6, 1.0, 0.75], flat=0.22, up=(1, 0, 0))
        n = 14
        tube('lips', [C(0.76, math.cos(a) * 0.12, -0.17 + math.sin(a) * 0.075) for a in np.linspace(0, 2 * math.pi, n + 1)], 0.05, paint('lips', (0.92, 0.32, 0.20)), 8, up=(1, 0, 0))
    elif name == 'whirl':  # autumn, all at once
        cols = ((0.80, 0.085, 0.020), (0.95, 0.42, 0.030), (0.95, 0.66, 0.080), (0.60, 0.045, 0.020))
        mats = []
        for i, c in enumerate(cols):
            m = M.N(f'leaf{i}')
            mats.append(m.to((*c, 1), 'Base Color').to(0.5, 'Roughness').to((*c, 1), 'Emission Color').to(0.12, 'Emission Strength').m)
        for i in range(34):
            t = i / 33
            a = i * 2.39996
            r = 0.16 + 0.80 * t ** 0.9
            p = C(math.cos(a) * r * 0.8, math.sin(a) * r, -1.0 + 1.85 * t)
            w = C(-math.sin(a) * 0.5, math.cos(a), 0.25 + 0.3 * math.sin(i * 1.7))
            w /= np.linalg.norm(w)
            l = 0.24 + 0.22 * t
            out = C(math.cos(a) + 0.6, math.sin(a) * 0.4, 0.5 * math.sin(i * 2.3))
            tube('leaf', [p - w * l, p - w * l * 0.35 + C(0, 0, 0.03), p + w * l * 0.35 + C(0, 0, 0.03), p + w * l], l * 0.62, mats[i % 4], 12, taper=[0.06, 0.95, 0.75, 0.04], flat=0.10, up=tuple(out))
        wind = M.N('wind')
        wind.to((0.95, 0.80, 0.52, 1), 'Emission Color').to(0.45, 'Emission Strength').to((0.5, 0.4, 0.25, 1), 'Base Color')
        for z, r in ((-0.55, 0.45), (0.05, 0.80), (0.62, 1.08)):
            q = [C(math.cos(b) * r * 0.8 + 0.1, math.sin(b) * r, z + 0.12 * math.sin(b)) for b in np.linspace(-1.35, 1.35, 11)]
            tube('wind', q, 0.034, wind.m, 8, taper=[0.1, 0.5, 0.8, 1, 1, 1, 1, 1, 0.8, 0.5, 0.1], up=(1, 0, 0))
    elif name == 'hive':  # do not disturb
        straw = M.N('straw')
        w = straw.n('ShaderNodeTexWave', {'Vector': straw.coord(1.0), 'Scale': 5.0, 'Distortion': 3.0, 'Detail': 3.0}, bands_direction='DIAGONAL').outputs[1]
        straw.to(straw.mix(w, (0.46, 0.215, 0.040), (0.92, 0.56, 0.14)), 'Base Color').to(0.7, 'Roughness').to(straw.bump(w, 0.5, 0.03), 'Normal')
        def paint(n, c, r=0.35, e=0.0):
            m = M.N(n)
            return m.to((*c, 1), 'Base Color').to(r, 'Roughness').to((*c, 1), 'Emission Color').to(e, 'Emission Strength').m
        c = C(0, -0.08, -1.02)
        lathe('core', c, (0, 0, 1), [(0, 0), (0.02, 0.72), (0.5, 0.74), (1.0, 0.60), (1.4, 0.36), (1.62, 0)], straw.m, 40)
        for i in range(8):
            t = i / 7
            r = 0.80 * math.sqrt(1 - (t * 0.95) ** 2.4)
            tube('coil', [c + C(math.cos(b) * r, math.sin(b) * r, 0.13 + 0.215 * i) for b in np.linspace(0, 2 * math.pi, 41)], 0.135, straw.m, 12, up=(0, 0, 1))
        Sculpt().ell((0.86, -0.08, -0.62), (0.10, 0.20, 0.23)).mesh('door', 0.015, paint('door', (0.020, 0.010, 0.004), 0.9))
        gold, dark, film = paint('gold', (0.98, 0.60, 0.020), 0.5, 0.1), paint('dark', (0.030, 0.016, 0.008), 0.4), paint('film', (0.80, 0.88, 0.95), 0.2, 0.35)
        for y, z, k, a in ((0.78, 0.58, 1.0, 0.5), (-0.86, 0.72, 0.85, 2.7), (0.84, -0.32, 0.75, -0.5)):
            u, v = C(0, math.cos(a), math.sin(a)), C(0, -math.sin(a) * (1 if math.cos(a) > 0 else -1), abs(math.cos(a)))
            p = C(0.9, y, z)
            for j, (d, r, m) in enumerate(((-0.24, 0.075, dark), (-0.15, 0.135, gold), (-0.05, 0.155, dark), (0.05, 0.155, gold), (0.14, 0.135, dark), (0.26, 0.120, gold))):
                Sculpt().ell(tuple(p + u * d * k), (r * k,) * 3).mesh('bee', 0.014, m)
            for s in (-0.10, 0.10):
                tube('wing', [p + v * 0.10 * k + u * s * 0.3 * k, p + v * 0.28 * k + u * s * 1.2 * k, p + v * 0.42 * k + u * s * 1.6 * k], 0.095 * k, film, 10, taper=[0.4, 1.0, 0.7], flat=0.15, up=(1, 0, 0))
    elif name == 'dodge':
        n = 5
        a = np.linspace(-0.15, 0.95, n)
        d = np.stack([0 * a, -np.sin(a), np.cos(a)], 1)
        c = np.array([(0.10, 0.045, 0.018), (0.25, 0.115, 0.042), (0.50, 0.37, 0.23), (0.25, 0.115, 0.042), (0.10, 0.045, 0.018)]) * 1.6
        cards('f', C(0, 0.55, -0.85) + d * 0.02 + np.stack([0.02 * np.arange(n), 0 * a, 0 * a], 1), np.tile(C(1, 0, 0), (n, 1)), d, 1.9 - 0.35 * np.abs(a - 0.4), np.full(n, 0.55), c, M.feather(), rng, lift=0.05, curl=0.12, seg=8, twist=0)
    elif name == 'call':
        g = M.N('sound')
        g.to((1.0, 0.55, 0.12, 1), 'Base Color').to((1.0, 0.45, 0.08, 1), 'Emission Color').to(1.6, 'Emission Strength')
        character('kiwi', (0, 0.86, -1.72), -math.pi / 2, 0.75, {'jaw': (0, 0.30, 0)})
        for r in (0.50, 0.70, 0.90):
            tube('wave', [C(0.2, -0.28 - r * math.cos(t), -0.05 + r * math.sin(t)) for t in np.linspace(-0.75, 0.75, 9)], 0.045, g.m, 8, up=(1, 0, 0), taper=[0.3, 1, 0.3])
    elif name == 'trophy':
        gold = M.N('gold')
        gold.to((1.0, 0.62, 0.20, 1), 'Base Color').to(1.0, 'Metallic').to(0.24, 'Roughness').to(gold.bump(gold.noise(60, 3), 0.12, 0.01), 'Normal')
        stand = M.wood((0.10, 0.045, 0.02))
        for m in character('kiwi', (0, 0, -0.66), -0.95, 0.50, {'head': (0, 0.10, 0)}):
            for i in range(len(m.data.materials)):
                m.data.materials[i] = gold.m
        lathe('base', (0, 0, -1.22), (0, 0, 1), [(0, 0.66), (0.10, 0.70), (0.16, 0.60), (0.40, 0.54), (0.46, 0.60), (0.56, 0.58), (0.56, 0)], stand, 48)
        lathe('band', (0, 0, -0.98), (0, 0, 1), [(0, 0.565), (0.0, 0.60), (0.09, 0.59), (0.09, 0.55)], gold.m, 48)
    elif name in ('grub', 'egg', 'nest', 'burrow'):  # the game's own models, turned toward the camera
        from mathutils import Euler
        if name == 'nest':
            parts = [(T.nest(rng), (0, 0, -0.42), (0, 0.42, 0), 0.78)] + [(T.egg(), (0.05 + dx, dy, 0.02 + dz), (rx, 0.35, 0), 0.86) for dx, dy, dz, rx in ((0.10, -0.36, -0.28, 0.35), (0.10, 0.36, -0.28, -0.35), (-0.25, 0, -0.12, 0.0))]
        elif name == 'burrow':  # a light in the doorway: home, readable at the size of a coin
            objs = T.burrow(rng)
            lamp = M.N('doorway')
            lamp.to((1.0, 0.60, 0.16, 1), 'Base Color').to((1.0, 0.36, 0.03, 1), 'Emission Color').to(1.5, 'Emission Strength')
            objs[1].data.materials[0] = lamp.m
            moss = M.N('moss')
            moss.to(moss.mix(moss.noise(3, 4), (0.05, 0.13, 0.015), (0.17, 0.30, 0.04)), 'Base Color').to(0.9, 'Roughness').to(moss.bump(moss.noise(24, 4), 0.5, 0.05), 'Normal')
            objs[0].data.materials[0] = moss.m
            parts = [(objs, (-0.2, 0, -0.55), (0, 0.12, math.pi / 2), 0.56)]
        elif name == 'egg':
            parts = [(T.egg(), (0, 0.22, -0.85), (0.24, 0.1, 0), 2.2)]
        else:
            parts = [(T.grub(), (0, -0.14, -0.34), (0, 0.35, 1.25), 1.5)]
        for objs, loc, rot, k in parts:
            m = Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(k, 4)
            for o in objs:
                o.matrix_world = m @ o.matrix_world
    world((0.30, 0.36, 0.38), 0.8)
    area((3.2, -2.4, 3.2), (0, 0, 0), 1.5, 260, (1.0, 0.84, 0.64))
    area((-1.5, 3.2, 2.2), (0, 0, 0), 1.2, 340, (0.45, 0.88, 0.95))
    camera((6, 0, 0.5), (0, 0, 0.02), ortho=2.55)
    render(os.path.join(OUT, f'icon-{name}.png'), px, px, samples, transparent=True, exposure=0.35)
    print('saved icon', name)


ICONS = ['fern', 'frost', 'paua', 'kauri', 'mortar', 'hail', 'boomerang', 'huhu', 'dodge', 'call', 'trophy', 'grub', 'egg', 'nest', 'burrow', 'leaf', 'ember', 'glow', 'mud', 'wave', 'echo', 'lantern', 'dart', 'whip', 'pot', 'cactus', 'sand', 'vortex', 'flame', 'lavaball', 'steam', 'pocketgeyser', 'zap', 'buoy', 'blower', 'snowball', 'pincers', 'puffer', 'whirl', 'hive']

if __name__ == '__main__':
    what = sys.argv[1]
    sc = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
    sm = int(sys.argv[3]) if len(sys.argv) > 3 else 40
    if what == 'key':
        key(sc, sm)
    elif what == 'icons':
        for n in (sys.argv[4:] or ICONS):
            icon(n, int((512 if n in ('trophy', 'nest') else 192) * sc), sm)
    elif what == 'portraits':
        for n in (sys.argv[4:] or PORTRAIT):
            portrait(n, sc, sm)
    else:
        portrait(what, sc, sm)
