"""Materials: procedural, physically based. The same nodes light the key art and are baked for the game."""
import math
import os

import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from kit import CACHE

_cache = {}


def _img(name, arr, srgb=True):
    """numpy HxWx4 float (0..1, display values) as a Blender image."""
    p = os.path.join(CACHE, name + '.png')
    Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).save(p)
    im = bpy.data.images.load(p, check_existing=True)
    im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    return im


def feather_tex(seed=3, w=256, h=1024, tile=4, kind='feather'):
    """Greyscale feather (or fur tuft) variants side by side, alpha cut-out. v = 0 at the root."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w * tile, 4), np.float32)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    t = 1 - y / h  # image rows run top-down; the root (0) is the bottom row
    for k in range(tile):
        cx = w / 2 + np.sin(t * (2 + rng.random())) * 6 * (rng.random() - 0.5)
        dx = (x - cx) / (w / 2)
        if kind == 'feather':
            prof = np.clip(np.power(np.clip(t / 0.45, 0, 1), 0.6), 0, 1) * np.clip(np.power(np.clip((1 - t) / 0.55, 0, 1), 0.62), 0, 1)
            half = 0.92 * prof + 0.02
            ph = (np.abs(dx) * 1.1 - t) * 62 + rng.random() * 6
            barb = 0.5 + 0.5 * np.sin(ph * 2 * np.pi / 2.0)
            fine = 0.5 + 0.5 * np.sin(ph * 2 * np.pi * 1.3 + 1)
            edge = np.abs(dx) / np.maximum(half, 1e-3)
            a = (edge < 1).astype(np.float32)
            # Splits between barbs near the edge.
            for _ in range(9):
                tt, side, d = rng.random() * 0.75 + 0.15, rng.choice([-1, 1]), rng.random() * 0.5 + 0.35
                line = np.abs((np.abs(dx) * 0.55 + tt) - t) * h
                a *= 1 - ((line < 5 * (edge - (1 - d)) / d) & (np.sign(dx) == side) & (edge > 1 - d)).astype(np.float32)
            a *= 1 - ((edge > 0.82) & (barb < 0.35)).astype(np.float32)
            lum = 0.62 + 0.2 * barb + 0.08 * fine - 0.18 * edge ** 2
            shaft = np.exp(-(dx * w / 2 / (1.5 + 3.5 * (1 - t))) ** 2)
            lum = lum * (1 - shaft) + shaft * 1.08
            lum *= 0.55 + 0.55 * np.clip(t * 1.5, 0, 1)  # dark roots = depth between layers
            lum += 0.10 * np.clip((t - 0.8) / 0.2, 0, 1)
        else:  # fur tuft: a clump of tapered hairs
            a = np.zeros((h, w), np.float32)
            lum = np.zeros((h, w), np.float32)
            im = Image.new('LA', (w, h), (0, 0))
            dr = ImageDraw.Draw(im)
            for _ in range(46):
                x0 = w / 2 + rng.normal(0, w * 0.13)
                x1 = x0 + rng.normal(0, w * 0.13)
                top = h * (0.02 + 0.5 * rng.random() ** 2)
                g = int(120 + 120 * rng.random())
                pts = []
                for s in np.linspace(0, 1, 14):
                    pts.append((x0 + (x1 - x0) * s ** 1.6, h - (h - top) * s))
                for i in range(13):
                    dr.line([pts[i], pts[i + 1]], fill=(g, 255), width=max(1, int(9 * (1 - i / 13) + 1)))
            arr = np.asarray(im.filter(ImageFilter.GaussianBlur(0.7)), np.float32) / 255
            lum = arr[..., 0] / np.maximum(arr[..., 1], 0.05)
            a = np.clip(arr[..., 1] * 1.3, 0, 1)
            lum *= 0.45 + 0.65 * np.clip(t * 1.4, 0, 1)
        sl = out[:, k * w:(k + 1) * w]
        sl[..., :3] = np.clip(lum, 0, 1)[..., None]
        sl[..., 3] = a
    # Bleed colour under the cut-out so mip-maps don't get dark fringes.
    m = out[..., 3:4]
    out[..., :3] = out[..., :3] * m + (1 - m) * 0.6
    return out


def fern_mask(w=512, h=1024):
    """The game's emblem: a simple generic fern frond (white on transparent), drawn from scratch."""
    im = Image.new('L', (w * 2, h * 2), 0)
    d = ImageDraw.Draw(im)
    W, H = w * 2, h * 2
    stem = []
    n = 24
    for i in range(n + 1):
        t = i / n
        stem.append((W * (0.30 + 0.34 * t + 0.10 * math.sin(t * 2.4)), H * (0.97 - 0.92 * t)))
    d.line(stem, fill=255, width=int(W * 0.014))
    for i in range(1, n):
        t = i / n
        x, y = stem[i]
        ln = W * 0.40 * math.sin(math.pi * min(1, (t * 0.92 + 0.10))) ** 0.8 * (1 - t * 0.35)
        dirx, diry = stem[i + 1][0] - stem[i - 1][0], stem[i + 1][1] - stem[i - 1][1]
        base = math.atan2(diry, dirx)
        for side in (-1, 1):
            a = base + side * math.radians(58 - 18 * t)
            wd = W * 0.021 * (1 - 0.55 * t)
            pts1, pts2 = [], []
            for s in np.linspace(0, 1, 9):
                aa = a - side * 0.45 * s
                px, py = x + math.cos(aa) * ln * s, y + math.sin(aa) * ln * s
                r = wd * (math.sin(math.pi * min(1, s * 0.8 + 0.2)) ** 0.7)
                nx, ny = -math.sin(aa), math.cos(aa)
                pts1.append((px + nx * r, py + ny * r))
                pts2.append((px - nx * r, py - ny * r))
            d.polygon(pts1 + pts2[::-1], fill=255)
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255


class N:
    """Small helper for node trees."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']

    def n(self, kind, inp=None, **props):
        nd = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        for k, v in (inp or {}).items():
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, nd.inputs[k])
            else:
                nd.inputs[k].default_value = v
        return nd

    def to(self, sock, name):
        if isinstance(sock, bpy.types.NodeSocket):
            self.t.links.new(sock, self.b.inputs[name])
        else:
            self.b.inputs[name].default_value = sock
        return self

    def coord(self, scale=1.0):
        tc = self.n('ShaderNodeTexCoord')
        return self.n('ShaderNodeMapping', {0: tc.outputs['Object'], 3: (scale,) * 3}).outputs[0]

    def noise(self, scale, detail=6, rough=0.6, vec=None, dist=0.0):
        return self.n('ShaderNodeTexNoise', {'Vector': vec or self.coord(), 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}).outputs[0]

    def ramp(self, fac, stops):
        r = self.n('ShaderNodeValToRGB', {0: fac})
        els = r.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for e, (p, c) in zip(els, stops):
            e.position = p
            e.color = (*c, 1) if len(c) == 3 else c
        return r.outputs[0]

    def val(self, fac, stops):
        return self.ramp(fac, [(p, (v, v, v)) for p, v in stops])

    def mix(self, fac, a, b, blend='MIX'):
        nd = self.n('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        for sock, v in ((nd.inputs[0], fac), (nd.inputs[6], a), (nd.inputs[7], b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, sock)
            elif sock.type == 'RGBA':
                sock.default_value = (*v, 1) if len(v) == 3 else v
            else:
                sock.default_value = v
        return nd.outputs[2]

    def math(self, op, a, b=0.0, clamp=False):
        nd = self.n('ShaderNodeMath', {0: a, 1: b}, operation=op, use_clamp=clamp)
        return nd.outputs[0]

    def bump(self, h, strength=0.4, dist=0.02, normal=None):
        inp = {'Height': h, 'Strength': strength, 'Distance': dist}
        if normal:
            inp['Normal'] = normal
        return self.n('ShaderNodeBump', inp).outputs[0]

    def edge(self, lo=0.5, hi=0.6):
        """Convex edges (wear) from surface curvature."""
        g = self.n('ShaderNodeNewGeometry')
        return self.val(g.outputs['Pointiness'], [(lo, 0), (hi, 1)])


def memo(fn):
    def f(*a, **kw):
        k = (fn.__name__, a, tuple(sorted(kw.items())))
        m = _cache.get(k)
        try:
            if m is not None and m.name:
                return m
        except ReferenceError:
            pass
        _cache[k] = fn(*a, **kw)
        return _cache[k]
    return f


@memo
def feather(kind='feather'):
    k = N(kind)
    im = _img(kind + '_tex', feather_tex(kind=kind))
    tex = k.n('ShaderNodeTexImage', image=im, extension='EXTEND')
    col = k.n('ShaderNodeVertexColor', layer_name='Col')
    c = k.mix(1.0, col.outputs[0], tex.outputs[0], 'MULTIPLY')
    c = k.mix(1.0, c, (1.75, 1.75, 1.75), 'MULTIPLY')
    k.to(c, 'Base Color').to(0.62, 'Roughness').to(tex.outputs[1], 'Alpha')
    k.b.inputs['Sheen Weight'].default_value = 0.25
    k.b.inputs['Specular IOR Level'].default_value = 0.35
    k.to(k.bump(tex.outputs[0], 0.35, 0.01), 'Normal')
    return k.m


@memo
def hair():
    k = N('hair')
    k.t.nodes.remove(k.b)
    at = k.n('ShaderNodeAttribute', attribute_name='Col')
    b = k.n('ShaderNodeBsdfPrincipled', {'Base Color': at.outputs[0], 'Roughness': 0.45})
    b.inputs['Sheen Weight'].default_value = 0.3
    k.t.links.new(b.outputs[0], k.t.nodes['Material Output'].inputs[0])
    return k.m


@memo
def vcol(rough=0.8, bump=0.25, scale=40.0, name='skin'):
    """Painted skin: vertex colours with fine noise."""
    k = N(name)
    col = k.n('ShaderNodeVertexColor', layer_name='Col').outputs[0]
    n = k.noise(scale, 5, 0.65)
    k.to(k.mix(0.55, col, k.ramp(n, [(0.25, (0.35, 0.35, 0.35)), (0.75, (1.2, 1.2, 1.2))]), 'MULTIPLY'), 'Base Color')
    k.to(rough, 'Roughness').to(k.bump(n, bump, 0.01), 'Normal')
    return k.m


@memo
def scaly(a=(0.20, 0.10, 0.055), b=(0.46, 0.27, 0.16)):
    """Bird leg skin: overlapping scutes with worn ridges."""
    k = N('scaly')
    v = k.n('ShaderNodeTexVoronoi', {'Vector': k.coord(), 'Scale': 19.0}, feature='SMOOTH_F1').outputs[0]
    cell = k.val(v, [(0.15, 1), (0.72, 0)])
    n = k.noise(9, 5)
    c = k.mix(n, a, b)
    c = k.mix(k.val(cell, [(0, 0.55), (0.6, 0)]), c, (0.07, 0.035, 0.02))
    k.to(c, 'Base Color').to(k.val(n, [(0.2, 0.42), (0.8, 0.7)]), 'Roughness')
    k.to(k.bump(cell, 0.7, 0.015, k.bump(k.noise(60, 4), 0.25, 0.005)), 'Normal')
    k.b.inputs['Subsurface Weight'].default_value = 0.08
    return k.m


@memo
def horn(light=(0.72, 0.60, 0.43), dark=(0.20, 0.13, 0.085), axis=0, lo=0.0, hi=1.0):
    """Beak, claws, tusks: a gradient from dark base to pale tip, streaked along its length."""
    k = N('horn')
    tc = k.n('ShaderNodeTexCoord')
    m = k.n('ShaderNodeMapping', {0: tc.outputs['Object'], 3: (3.0, 26.0, 26.0) if axis == 0 else (26.0, 26.0, 3.0)}).outputs[0]
    streak = k.noise(1.6, 6, 0.65, m)
    sep = k.n('ShaderNodeSeparateXYZ', {0: tc.outputs['Object']}).outputs[axis]
    g = k.n('ShaderNodeMapRange', {0: sep, 1: lo, 2: hi}).outputs[0]
    g = k.math('ADD', g, k.math('MULTIPLY', k.math('SUBTRACT', streak, 0.5), 0.55), True)
    k.to(k.ramp(g, [(0.0, dark), (0.35, tuple((d + l) / 2 for d, l in zip(dark, light))), (0.75, light), (1.0, tuple(min(1, v * 1.12) for v in light))]), 'Base Color')
    k.to(k.val(streak, [(0.3, 0.26), (0.7, 0.46)]), 'Roughness').to(k.bump(streak, 0.3, 0.012), 'Normal')
    k.b.inputs['Subsurface Weight'].default_value = 0.1
    k.b.inputs['Coat Weight'].default_value = 0.25
    k.b.inputs['Coat Roughness'].default_value = 0.25
    return k.m


@memo
def leather(c=(0.105, 0.048, 0.024)):
    k = N('leather')
    n, big = k.noise(55, 4, 0.7), k.noise(5, 5)
    base = k.mix(big, tuple(v * 0.55 for v in c), tuple(min(1, v * 1.7) for v in c))
    e = k.edge(0.52, 0.62)
    k.to(k.mix(k.math('MULTIPLY', e, 0.6), base, tuple(min(1, v * 3.4 + 0.03) for v in c)), 'Base Color')
    k.to(k.val(big, [(0.3, 0.42), (0.7, 0.68)]), 'Roughness').to(k.bump(n, 0.4, 0.006), 'Normal')
    return k.m


@memo
def metal(kind='rust'):
    """Forged metal: dark iron, rust in the low spots, bright worn edges, scratches."""
    k = N('metal_' + kind)
    base = {'rust': (0.17, 0.15, 0.14), 'steel': (0.36, 0.37, 0.385), 'brass': (0.50, 0.32, 0.12), 'iron': (0.09, 0.095, 0.10)}[kind]
    rust = {'rust': 0.62, 'steel': 0.12, 'brass': 0.25, 'iron': 0.22}[kind]
    n = k.noise(7, 8, 0.68, dist=0.4)
    fine = k.noise(48, 5, 0.7)
    scr = k.noise(2.2, 3, 0.5, k.n('ShaderNodeMapping', {0: k.n('ShaderNodeTexCoord').outputs['Object'], 2: (0.3, 0.5, 0.2), 3: (4, 90, 60)}).outputs[0])
    rmask = k.val(k.math('ADD', k.math('MULTIPLY', n, 0.75), k.math('MULTIPLY', fine, 0.25)), [(0.62 - rust * 0.30, 0), (0.74 - rust * 0.24, 1)])
    e = k.edge(0.51, 0.57)
    rmask = k.math('MULTIPLY', rmask, k.math('SUBTRACT', 1.0, k.math('MULTIPLY', e, 0.85)))
    m = k.mix(k.math('MULTIPLY', e, 0.8), base, tuple(min(1, v * 2.2 + 0.18) for v in base))
    m = k.mix(k.val(scr, [(0.60, 0), (0.66, 0.35)]), m, tuple(min(1, v * 1.9 + 0.1) for v in base))
    r = k.ramp(fine, [(0.25, (0.055, 0.018, 0.008)), (0.55, (0.20, 0.068, 0.022)), (0.8, (0.36, 0.14, 0.045))])
    if kind == 'brass':
        r = k.ramp(fine, [(0.3, (0.045, 0.030, 0.014)), (0.8, (0.13, 0.095, 0.04))])
    k.to(k.mix(rmask, m, r), 'Base Color').to(k.val(rmask, [(0, 1), (1, 0.08)]), 'Metallic')
    k.to(k.math('ADD', k.val(rmask, [(0, 0.30 if kind != 'steel' else 0.22), (1, 0.82)]), k.math('MULTIPLY', fine, 0.12)), 'Roughness')
    k.to(k.bump(k.math('ADD', k.math('MULTIPLY', rmask, 0.5), k.math('MULTIPLY', fine, 0.35)), 0.45, 0.008), 'Normal')
    return k.m


@memo
def armour(c=(0.60, 0.585, 0.54), name='armour', wear=0.55):
    """Painted machine panels: chipped to bare metal along the edges, a little grime."""
    k = N(name)
    n, fine = k.noise(6, 6, 0.65), k.noise(42, 5, 0.7)
    chip = k.math('MULTIPLY', k.edge(0.54, 0.62), k.val(fine, [(0.50, 0), (0.62, wear)]))
    base = k.mix(k.val(n, [(0.30, 0.30), (0.55, 0)]), c, tuple(v * 0.6 for v in c))
    k.to(k.mix(chip, base, (0.16, 0.16, 0.17)), 'Base Color').to(k.val(chip, [(0.3, 0), (0.7, 1)]), 'Metallic')
    k.to(k.val(n, [(0.3, 0.55), (0.7, 0.34)]), 'Roughness').to(k.bump(fine, 0.12, 0.004), 'Normal')
    return k.m


@memo
def gunmetal(c=(0.050, 0.058, 0.070), name='gunmetal'):
    """Clean machined metal."""
    k = N(name)
    fine = k.noise(60, 4, 0.7)
    e = k.edge(0.53, 0.62)
    k.to(k.mix(k.math('MULTIPLY', e, 0.6), c, tuple(min(1, v * 3 + 0.08) for v in c)), 'Base Color').to(0.70, 'Metallic')
    k.to(k.val(fine, [(0.2, 0.34), (0.8, 0.50)]), 'Roughness')
    return k.m


@memo
def glowing():
    """Energy: the game lights it up in the colour of the weapon in use."""
    k = N('glow')
    k.to((1, 1, 1, 1), 'Base Color').to(0.4, 'Roughness')
    return k.m


@memo
def cloth(c=(0.045, 0.085, 0.045), weave=130.0):
    k = N('cloth')
    vec = k.coord()
    w1 = k.n('ShaderNodeTexWave', {'Vector': vec, 'Scale': weave, 'Distortion': 1.5}, bands_direction='X').outputs[1]
    w2 = k.n('ShaderNodeTexWave', {'Vector': vec, 'Scale': weave, 'Distortion': 1.5}, bands_direction='Z').outputs[1]
    w = k.math('MULTIPLY', k.math('ADD', w1, w2), 0.5)
    big = k.noise(6, 5)
    k.to(k.mix(big, tuple(v * 0.55 for v in c), tuple(min(1, v * 1.65) for v in c)), 'Base Color').to(0.9, 'Roughness')
    k.b.inputs['Sheen Weight'].default_value = 0.35
    k.to(k.bump(w, 0.35, 0.004, k.bump(k.noise(3.5, 4), 0.5, 0.05)), 'Normal')
    return k.m


@memo
def eye(iris=(0.20, 0.085, 0.022)):
    """Glossy eye: looks along the object's local +X."""
    k = N('eye')
    tc = k.n('ShaderNodeTexCoord')
    nrm = k.n('ShaderNodeVectorMath', {0: tc.outputs['Object']}, operation='NORMALIZE').outputs[0]
    x = k.n('ShaderNodeSeparateXYZ', {0: nrm}).outputs[0]
    fib = k.noise(9, 4, 0.7, k.n('ShaderNodeMapping', {0: nrm, 3: (0.5, 3, 3)}).outputs[0])
    f = k.math('ADD', x, k.math('MULTIPLY', k.math('SUBTRACT', fib, 0.5), 0.03))
    c = k.ramp(f, [(0.60, (0.03, 0.02, 0.015)), (0.70, tuple(v * 0.25 for v in iris)), (0.80, iris), (0.885, tuple(min(1, v * 2.3) for v in iris)), (0.905, (0.004, 0.003, 0.003))])
    k.to(c, 'Base Color').to(0.12, 'Roughness')
    k.b.inputs['Coat Weight'].default_value = 1.0
    k.b.inputs['Coat Roughness'].default_value = 0.02
    return k.m


@memo
def cateye(iris=(0.42, 0.52, 0.04)):
    """A cat's eye: bright, with a tall slit. Looks along the object's local +X."""
    k = N('eye')
    nrm = k.n('ShaderNodeVectorMath', {0: k.n('ShaderNodeTexCoord').outputs['Object']}, operation='NORMALIZE').outputs[0]
    xyz = k.n('ShaderNodeSeparateXYZ', {0: nrm})
    fib = k.noise(9, 4, 0.7, k.n('ShaderNodeMapping', {0: nrm, 3: (0.5, 3, 3)}).outputs[0])
    f = k.math('ADD', xyz.outputs[0], k.math('MULTIPLY', k.math('SUBTRACT', fib, 0.5), 0.03))
    c = k.ramp(f, [(0.42, (0.02, 0.014, 0.012)), (0.50, tuple(v * 0.25 for v in iris)), (0.68, iris), (0.95, tuple(min(1, v * 1.9) for v in iris))])
    slit = k.math('ADD', k.math('MULTIPLY', k.math('ABSOLUTE', xyz.outputs[1]), 4.6), k.math('MULTIPLY', k.math('ABSOLUTE', xyz.outputs[2]), 1.55))
    k.to(k.mix(k.val(slit, [(0.70, 1), (0.80, 0)]), c, (0.004, 0.003, 0.003)), 'Base Color').to(0.12, 'Roughness')
    return k.m


@memo
def emblem(c=(0.62, 0.50, 0.28)):
    """The fern emblem as a decal (UV 0..1), stencilled and a bit worn."""
    a = fern_mask()
    im = _img('fern', np.dstack([np.ones_like(a)] * 3 + [a]))
    k = N('emblem')
    tex = k.n('ShaderNodeTexImage', image=im, extension='CLIP')
    w = k.val(k.noise(45, 5, 0.7), [(0.36, 0.25), (0.5, 1)])
    k.to(k.mix(k.noise(12), tuple(v * 0.75 for v in c), c), 'Base Color').to(0.7, 'Roughness')
    k.to(k.math('MULTIPLY', tex.outputs[1], w), 'Alpha')
    return k.m


@memo
def wood(c=(0.17, 0.095, 0.05)):
    k = N('wood')
    tc = k.n('ShaderNodeTexCoord')
    m = k.n('ShaderNodeMapping', {0: tc.outputs['Object'], 3: (1.4, 13, 13)}).outputs[0]
    g = k.noise(2.2, 8, 0.7, m, 0.8)
    big = k.noise(2.5, 4)
    col = k.ramp(g, [(0.25, tuple(v * 0.3 for v in c)), (0.5, c), (0.8, tuple(min(1, v * 1.9) for v in c))])
    k.to(k.mix(k.math('MULTIPLY', big, 0.6), col, tuple(v * 0.4 for v in c)), 'Base Color')
    k.to(0.75, 'Roughness').to(k.bump(g, 0.6, 0.015), 'Normal')
    return k.m


@memo
def rock(wet=0.4, mossy=0.5, a=(0.055, 0.06, 0.062), b=(0.21, 0.21, 0.20)):
    """Stone with moss gathering on top, darker and shinier where wet."""
    k = N('rock')
    n, f = k.noise(2.2, 10, 0.62, dist=0.5), k.noise(18, 6, 0.65)
    crack = k.val(k.n('ShaderNodeTexVoronoi', {'Vector': k.coord(), 'Scale': 1.7}, feature='DISTANCE_TO_EDGE').outputs[0], [(0, 0), (0.03, 1)])
    base = k.mix(k.math('MULTIPLY', k.math('ADD', n, f), 0.5), a, b)
    base = k.mix(k.math('SUBTRACT', 1.0, crack), base, tuple(v * 0.4 for v in a))
    up = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeNewGeometry').outputs['Normal']}).outputs[2]
    ms = k.val(k.math('ADD', k.math('MULTIPLY', up, 0.55), k.math('MULTIPLY', k.noise(3.1, 7, 0.7), 0.75)), [(0.86 - mossy * 0.25, 0), (0.95 - mossy * 0.25, 1)])
    mc = k.ramp(k.noise(30, 6, 0.75), [(0.3, (0.012, 0.020, 0.005)), (0.6, (0.042, 0.062, 0.014)), (0.85, (0.105, 0.125, 0.030))])
    k.to(k.mix(ms, base, mc), 'Base Color')
    wv = k.val(k.noise(1.3, 4), [(0.4, 0.18), (0.62, 0.7)])
    k.to(k.mix(ms, k.mix(wet, (0.8, 0.8, 0.8), wv), (0.95, 0.95, 0.95)), 'Roughness')
    h = k.math('ADD', k.math('MULTIPLY', n, 0.8), k.math('ADD', k.math('MULTIPLY', f, 0.22), k.math('MULTIPLY', ms, k.math('MULTIPLY', k.noise(55, 4, 0.8), 0.5))))
    k.to(k.bump(h, 0.85, 0.06), 'Normal')
    return k.m


@memo
def bark(mossy=0.45, c=(0.075, 0.052, 0.036)):
    k = N('bark')
    tc = k.n('ShaderNodeTexCoord')
    m = k.n('ShaderNodeMapping', {0: tc.outputs['Object'], 3: (5, 5, 0.9)}).outputs[0]
    r = k.n('ShaderNodeTexVoronoi', {'Vector': k.mix(0.35, m, k.n('ShaderNodeTexNoise', {'Vector': m, 'Scale': 1.5}).outputs[1])}, feature='DISTANCE_TO_EDGE').outputs[0]
    n = k.noise(6, 8, 0.7)
    h = k.math('ADD', k.val(r, [(0, 0), (0.35, 1)]), k.math('MULTIPLY', n, 0.5))
    col = k.ramp(h, [(0.1, tuple(v * 0.2 for v in c)), (0.6, c), (1.0, tuple(v * 2.1 for v in c))])
    nr = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeNewGeometry').outputs['Normal']})
    ms = k.val(k.math('ADD', k.math('MULTIPLY', nr.outputs[1], -0.22), k.noise(1.4, 7, 0.7)), [(0.72 - mossy * 0.35, 0), (0.86 - mossy * 0.35, 1)])
    mc = k.ramp(k.noise(26, 6, 0.75), [(0.3, (0.016, 0.03, 0.008)), (0.6, (0.055, 0.092, 0.02)), (0.85, (0.13, 0.17, 0.04))])
    k.to(k.mix(ms, col, mc), 'Base Color').to(0.88, 'Roughness').to(k.bump(h, 1.0, 0.08), 'Normal')
    return k.m
