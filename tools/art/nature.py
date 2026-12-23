"""Forest, alpine and coast scenery: mossy trees, tree ferns, ferns, rocks, logs, driftwood."""
import math

import numpy as np

import mats as M
from kit import *

C = lambda *v: np.array(v, float)


@M.memo
def leafmat(name='frond', trans=0.35):
    """Leaves: vertex-coloured cards with a soft alpha texture, letting light through."""
    k = M.N('leaf_' + name)
    tex = k.n('ShaderNodeTexImage', image=M._img(name + '_tex', leaf_tex(name)), extension='EXTEND')
    col = k.n('ShaderNodeVertexColor', layer_name='Col')
    c = k.mix(1.0, col.outputs[0], tex.outputs[0], 'MULTIPLY')
    k.to(c, 'Base Color').to(0.48, 'Roughness').to(tex.outputs[1], 'Alpha')
    k.b.inputs['Transmission Weight'].default_value = 0.0
    k.b.inputs['Subsurface Weight'].default_value = 0.0
    tr = k.n('ShaderNodeBsdfTranslucent', {'Color': k.mix(1.0, c, (1.5, 1.9, 0.7), 'MULTIPLY')})
    mx = k.n('ShaderNodeMixShader', {0: trans})
    tp = k.n('ShaderNodeBsdfTransparent')
    m2 = k.n('ShaderNodeMixShader', {0: tex.outputs[1]})
    k.t.links.new(k.b.outputs[0], mx.inputs[1])
    k.t.links.new(tr.outputs[0], mx.inputs[2])
    k.t.links.new(tp.outputs[0], m2.inputs[1])
    k.t.links.new(mx.outputs[0], m2.inputs[2])
    k.b.inputs['Alpha'].default_value = 1
    for l in list(k.t.links):
        if l.to_socket == k.b.inputs['Alpha']:
            k.t.links.remove(l)
    k.t.links.new(m2.outputs[0], k.t.nodes['Material Output'].inputs[0])
    return k.m


def leaf_tex(name, w=512, h=1024):
    """frond: a fern pinna row (v along the stem); leaves: a sprig of small oval leaves; needles: a pine spray."""
    from PIL import Image, ImageDraw
    S = 2
    im = Image.new('LA', (w * S, h * S), (0, 0))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(5)
    W, H = w * S, h * S

    def blade(x, y, a, ln, wd, g, droop=0.0, serr=0):
        L, R, mid = [], [], []
        for s in np.linspace(0, 1, 12):
            aa = a + droop * s
            px, py = x + math.cos(aa) * ln * s, y + math.sin(aa) * ln * s
            r = wd * math.sin(math.pi * min(1, s * 0.82 + 0.18)) ** 0.75
            if serr:
                r *= 1 - 0.28 * (int(s * 24) % 2)
            L.append((px - math.sin(aa) * r, py + math.cos(aa) * r))
            R.append((px + math.sin(aa) * r, py - math.cos(aa) * r))
            mid.append((px, py))
        d.polygon(L + R[::-1], fill=(g, 255))
        d.line(mid, fill=(min(255, g + 40), 255), width=max(1, int(wd * 0.16)))

    if name == 'frond':
        for i in range(34):
            t = i / 34
            y = H * (0.985 - 0.955 * t)
            ln = W * 0.485 * min(1, (t * 7 + 0.25)) * (1 - t ** 2.2) + W * 0.02
            for side in (0, 1):
                a = -0.30 - 0.35 * t if side == 0 else math.pi + 0.30 + 0.35 * t
                blade(W / 2, y, a, ln * (0.94 + 0.12 * rng.random()), H * 0.0135, int(150 + 70 * rng.random()), -0.25 if side == 0 else 0.25, 1)
        d.line([(W / 2, H), (W / 2, H * 0.02)], fill=(105, 255), width=int(W * 0.012))
    elif name == 'leaves':
        for i in range(15):
            t = i / 15
            y = H * (0.97 - 0.88 * t)
            for side in (0, 1):
                a = (-0.55 if side == 0 else math.pi + 0.55) + rng.normal(0, 0.16)
                blade(W / 2, y, a, W * (0.44 - 0.16 * t) * (0.8 + 0.3 * rng.random()), W * 0.075, int(135 + 95 * rng.random()), -0.3 if side == 0 else 0.3)
        blade(W / 2, H * 0.12, -math.pi / 2, H * 0.11, W * 0.07, 210)
        d.line([(W / 2, H), (W / 2, H * 0.08)], fill=(80, 255), width=int(W * 0.014))
    else:
        for i in range(150):
            t = rng.random()
            y = H * (0.99 - 0.93 * t)
            side = rng.choice([-1, 1])
            a = -math.pi / 2 + side * (0.95 - 0.3 * t + rng.normal(0, 0.12))
            blade(W / 2, y, a, W * 0.47 * (1 - 0.65 * t ** 2) * (0.7 + 0.3 * rng.random()), W * 0.012, int(110 + 110 * rng.random()))
        d.line([(W / 2, H), (W / 2, H * 0.05)], fill=(70, 255), width=int(W * 0.02))
    a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
    lum = np.clip(a[..., 0] / np.maximum(a[..., 1], 0.05), 0, 1)
    m = a[..., 1]
    lum = lum * (m > 0.02) + 0.62 * (m <= 0.02)
    return np.dstack([lum, lum, lum, np.clip(m * 1.15, 0, 1)])


def fronds(name, roots, dirs, ups, length, width, col, mat, droop=1.2, seg=8, fold=0.35, rng=None, rise=0.6):
    """Arching leaves: each starts along dirs lifted by `rise` and bends down by `droop` radians along its length."""
    n = len(roots)
    dirs = np.array(dirs, float)
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    ups = np.broadcast_to(np.array(ups, float), dirs.shape)
    S = np.cross(ups, dirs)
    S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-9
    U = np.cross(dirs, S)
    length, width = np.broadcast_to(length, n), np.broadcast_to(width, n)
    rise, droop = np.broadcast_to(rise, n), np.broadcast_to(droop, n)
    p = np.array(roots, float)
    V, UV = [], []
    for i in range(seg + 1):
        t = i / seg
        a = rise - droop * t
        T = dirs * np.cos(a)[:, None] + U * np.sin(a)[:, None]
        B = -dirs * np.sin(a)[:, None] + U * np.cos(a)[:, None]
        for s in (-1, 0, 1):
            V.append(p + S * (s * width * 0.5)[:, None] - B * (abs(s) * fold * width * 0.5)[:, None])
            UV.append(np.stack([np.full(n, 0.5 + s * 0.495), np.full(n, t)], 1))
        p = p + T * (length / seg)[:, None]
    k = 3 * (seg + 1)
    V, UV = np.stack(V, 1).reshape(-1, 3), np.stack(UV, 1).reshape(-1, 2)
    q = np.array([[i * 3 + s, i * 3 + s + 1, (i + 1) * 3 + s + 1, (i + 1) * 3 + s] for i in range(seg) for s in range(2)])
    F = (q[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, 4)
    col = np.asarray(col, float)
    cc = np.repeat(np.broadcast_to(col, (n, 3)), k, 0) * np.tile(np.repeat(np.linspace(0.75, 1.15, seg + 1), 3), n)[:, None]
    return mesh_obj(name, V, F, mat, uvs=UV, cols=np.clip(cc, 0, 1))


GREENS = (C(0.022, 0.052, 0.014), C(0.055, 0.108, 0.026), C(0.120, 0.185, 0.044))


def greens(rng, n, pal=GREENS):
    m = np.clip(rng.normal(0.45, 0.25, n), 0, 1)[:, None]
    return np.where(m < 0.5, pal[0] + (pal[1] - pal[0]) * m * 2, pal[1] + (pal[2] - pal[1]) * (m - 0.5) * 2)


def fern(rng, size=1.0, n=13, seg=8, pal=GREENS):
    a = np.arange(n) * 2.39996 + rng.random() * 6
    e = np.sqrt(np.arange(n) / n)
    d = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    ln = size * (0.75 + 0.45 * e) * (0.85 + 0.3 * rng.random(n))
    return fronds('fern', d * 0.04 * size, d, (0, 0, 1), ln, ln * 0.30, greens(rng, n, pal), leafmat('frond'), droop=1.55, rise=1.25 - 0.55 * e, seg=seg)


def ponga(rng, h=3.2, n=22, seg=9, size=2.0):
    """Tree fern: a shaggy dark trunk and a wide crown of arching fronds."""
    bend = rng.normal(0, 0.12, 2)
    pts = [C(bend[0] * t * t * h, bend[1] * t * t * h, h * t - 0.1) for t in np.linspace(0, 1, 6)]
    t = tube('trunk', pts, 0.17, M.bark(0.25, (0.050, 0.032, 0.022)), 12, taper=[1.35, 1.0, 0.95, 1.05, 1.25])
    top = pts[-1]
    a = np.arange(n) * 2.39996
    e = np.sqrt(np.arange(n) / n)
    d = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    f = fronds('crown', top + d * 0.10, d, (0, 0, 1), size * (0.80 + 0.25 * rng.random(n)), size * 0.36, greens(rng, n), leafmat('frond'), droop=1.75, rise=1.15 - 0.75 * e, seg=seg)
    m = 14  # dead skirt hanging under the crown
    a = rng.random(m) * 6.28
    d = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    s = fronds('skirt', top + d * 0.12 - C(0, 0, 0.12), d, (0, 0, 1), size * 0.55, size * 0.16, np.tile(C(0.10, 0.055, 0.025), (m, 1)) * (0.6 + 0.8 * rng.random((m, 1))), leafmat('frond'), droop=1.0, rise=-0.45, seg=max(3, seg // 2))
    return [t, f, s]


def tree(rng, h=4.2, r=0.42, crown=2.3, n=420, roots=6, bloom=False, pal=None, res=0.05, mossy=0.5, weep=False):
    """A broad podocarp-like tree: flared buttress roots, mossy bark, a crown built from leafy sprigs. weep: a rimu, its foliage hanging down."""
    s = Sculpt()
    lean = rng.normal(0, 0.10, 2)
    spine = [C(lean[0] * t * h * 0.5, lean[1] * t * h * 0.5, h * 0.72 * t) for t in np.linspace(0, 1, 6)]
    s.path(spine, [r * v for v in (1.25, 0.98, 0.88, 0.80, 0.72, 0.6)], 0.1)
    for i in range(roots):
        a = i / roots * 6.283 + rng.normal(0, 0.25)
        d = C(math.cos(a), math.sin(a), 0)
        ln = r * (2.0 + rng.random())
        s.path([spine[0] + C(0, 0, r * 1.1) + d * r * 0.5, d * ln * 0.55 + C(0, 0, r * 0.28), d * ln + C(0, 0, -r * 0.15)], [r * 0.42, r * 0.33, r * 0.14], 0.14)
    tips = []
    top = spine[-1]
    for i in range(6):
        a = i / 6 * 6.283 + rng.normal(0, 0.3)
        d = C(math.cos(a), math.sin(a), 0.75 + 0.5 * rng.random())
        e = top + d * crown * 0.46
        s.path([top - C(0, 0, h * 0.10), (top + e) / 2 + C(0, 0, 0.12), e], [r * 0.45, r * 0.27, r * 0.13], 0.08)
        tips.append(e)
    trunk = s.mesh('trunk', res, M.bark(mossy), noise=lambda P: 0.05 * r / 0.42 * vnoise(P * C(1.6, 1.6, 0.35), 4.2, 2))
    blobs = [(top + C(0, 0, crown * 0.42), crown * 0.62)] + [(t + C(0, 0, 0.12), crown * (0.40 + 0.12 * rng.random())) for t in tips]
    P, D = [], []
    w = np.array([b[1] ** 2 for b in blobs])
    for i in rng.choice(len(blobs), n, p=w / w.sum()):
        d = rng.normal(size=3)
        d /= np.linalg.norm(d)
        d[2] = abs(d[2]) * 0.9 - 0.25 * (rng.random() < 0.35)
        d /= np.linalg.norm(d)
        P.append(blobs[i][0] + d * blobs[i][1] * C(1, 1, 0.72) * (0.55 + 0.45 * rng.random() ** 0.5))
        D.append(d + rng.normal(0, 0.45, 3))
    P, D = np.array(P), np.array(D)
    zz = np.clip((P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2]), 0, 1)[:, None]
    pal = pal or (C(0.022, 0.052, 0.014), C(0.060, 0.120, 0.026), C(0.135, 0.215, 0.045))
    sz = crown * 0.36 * (0.75 + 0.5 * rng.random(n)) * (420 / n) ** 0.45
    if weep:
        D[:, 2] *= 0.3
        leaves = fronds('leaves', P, D, (0, 0, 1), sz * 1.45, sz * 0.60, greens(rng, n, pal) * (0.45 + 0.85 * zz), leafmat('frond'), droop=2.0, rise=0.65, seg=4)
    else:
        leaves = fronds('leaves', P, D, (0, 0, 1), sz, sz * 0.62, greens(rng, n, pal) * (0.45 + 0.85 * zz), leafmat('leaves'), droop=0.7, rise=0.25, seg=3)
    out = [trunk, leaves]
    if bloom:  # pōhutukawa: crimson brushes on the outer crown
        m = n // 3
        i = rng.choice(n, m, replace=False)
        d = D[i] / np.linalg.norm(D[i], axis=1, keepdims=True)
        d[:, 2] = np.abs(d[:, 2])
        c = np.tile(C(0.42, 0.012, 0.016), (m, 1)) * (0.7 + 0.8 * rng.random((m, 1)))
        out.append(fronds('bloom', P[i] + d * sz[i, None] * 0.55, d, (0, 0, 1), sz[i] * 0.42, sz[i] * 0.42, c, leafmat('needles'), droop=0.3, rise=0.2, seg=2))
    return out


def pine(rng, h=4.6, tiers=11, seg=3, snow=True, r=1.75):
    t = tube('trunk', [C(0, 0, -0.1), C(0.02, 0, h * 0.5), C(0, 0, h)], 0.20, M.bark(0.05, (0.060, 0.042, 0.032)), 9, taper=[1.4, 0.8, 0.12])
    P, D, L = [], [], []
    for i in range(tiers):
        f = i / (tiers - 1)
        z = h * (0.20 + 0.76 * f)
        ln = r * (1 - f) ** 0.85 + 0.26
        m = max(5, int(13 - 7 * f))
        for j in range(m):
            a = j / m * 6.283 + i * 0.7 + rng.normal(0, 0.12)
            P.append(C(0, 0, z + rng.normal(0, 0.05)))
            D.append(C(math.cos(a), math.sin(a), 0))
            L.append(ln * (0.85 + 0.3 * rng.random()))
    P, D, L = np.array(P), np.array(D), np.array(L)
    pal = (C(0.012, 0.034, 0.022), C(0.026, 0.066, 0.040), C(0.052, 0.105, 0.058))
    out = [t, fronds('boughs', P, D, (0, 0, 1), L, L * 0.62, greens(rng, len(P), pal), leafmat('needles', 0.15), droop=0.65, rise=0.12, seg=seg, fold=0.45)]
    if snow:
        V = fronds('snow', P + C(0, 0, 0.055), D, (0, 0, 1), L * 0.93, L * 0.44, np.tile(C(0.80, 0.86, 0.93), (len(P), 1)), leafmat('needles', 0.15), droop=0.65, rise=0.14, seg=seg, fold=0.40)
        out.append(V)
    return out


def boulder(seed, r=1.0, flat=0.72, mat=None, res=0.05, sharp=0.5):
    """A weathered rock: a lump cut by random planes, roughened with noise."""
    rng = np.random.default_rng(seed)
    pl = rng.normal(size=(11, 3))
    pl /= np.linalg.norm(pl, axis=1, keepdims=True)
    dd = 0.70 + 0.26 * rng.random(11)

    class Rock(Sculpt):
        def bounds(self):
            return C(-1.25, -1.25, -1.25), C(1.25, 1.25, 1.25)

        def field(self, P):
            d = np.linalg.norm(P, axis=-1) - 1.0
            for n, h in zip(pl, dd):
                e = P @ n - h
                k = 0.10 * (1.2 - sharp)
                hh = np.clip(0.5 - 0.5 * (d - e) / k, 0, 1)
                d = d * (1 - hh) + e * hh + k * hh * (1 - hh)
            return (d + 0.050 * fbm(P, 2.6, 4, seed) + 0.018 * vnoise(P, 11, seed)).astype(np.float32)
    o = Rock().mesh('rock', res, mat or M.rock())
    o.data.transform(Matrix.Diagonal((r, r * (0.85 + 0.25 * rng.random()), r * flat, 1)))
    o.data.update()
    return o


def log(seed, length=3.0, r=0.38, mat=None, res=0.045, snow=False):
    """A fallen trunk along X, with broken ends, stubs and shelf fungus."""
    rng = np.random.default_rng(seed)
    s = Sculpt().path([C(-length / 2 + r, 0, 0), C(0, 0.03, 0.02), C(length / 2 - r, 0, 0)], [r * 0.96, r * 0.90, r * 0.84], 0.05)
    s.ell((-length / 2 + 0.02, 0, 0), (r * 0.42, r * 0.66, r * 0.66), k=0.05, cut=True).ell((length / 2 - 0.02, 0, 0), (r * 0.42, r * 0.58, r * 0.58), k=0.05, cut=True)
    for i in range(3):
        a, x = rng.random() * 2.2 + 0.5, (rng.random() - 0.5) * length * 0.6
        d = C(0.25, math.cos(a), math.sin(a))
        s.cap(C(x, 0, 0) + d * r * 0.6, C(x, 0, 0) + d * r * 1.55, r * 0.24, r * 0.15, 0.06)
    o = s.mesh('log', res, mat or M.bark(0.55, (0.085, 0.055, 0.036)), noise=lambda P: 0.035 * vnoise(P * C(0.35, 1.8, 1.8), 4.5, seed) + 0.02 * vnoise(P, 9, seed))
    return o


def crate():
    """A battered supply crate: planks, iron corners and the fern stencil."""
    w, i = M.wood((0.20, 0.115, 0.06)), M.metal('rust')
    o = [box('core', (0, 0, 0.5), (0.90, 0.90, 0.90), M.wood((0.06, 0.036, 0.02)), bevel=0)]
    for f in range(3):
        z = 0.20 + 0.30 * f
        for s in (-1, 1):
            o.append(box('plank', (0, s * 0.46, z), (0.96, 0.06, 0.27), w, bevel=0.015))
            o.append(box('plank', (s * 0.46, 0, z), (0.06, 0.96, 0.27), w, bevel=0.015))
        o.append(box('plank', (0, -0.32 + 0.32 * f, 0.96), (0.98, 0.29, 0.06), w, bevel=0.015))
    for x in (-1, 1):
        for y in (-1, 1):
            o.append(box('post', (x * 0.475, y * 0.475, 0.5), (0.10, 0.10, 1.0), i, bevel=0.02))
            for z in (0.12, 0.88):
                o.append(rivet((x * 0.53, y * 0.475, z), (x, 0, 0), 0.028, M.metal('steel')))
                o.append(rivet((x * 0.475, y * 0.53, z), (0, y, 0), 0.028, M.metal('steel')))
    q = C([-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5])
    for c, a, b in (((0.496, 0, 0.5), (0, 1, 0), (0, 0, 1)), ((0, -0.496, 0.5), (1, 0, 0), (0, 0, 1)), ((-0.496, 0, 0.5), (0, -1, 0), (0, 0, 1)), ((0, 0.496, 0.5), (-1, 0, 0), (0, 0, 1)), ((0, 0, 0.996), (1, 0, 0), (0, 1, 0))):
        o.append(mesh_obj('fern', [C(*c) + C(*a) * u * 0.42 + C(*b) * v * 0.74 for u, v in q], [[0, 1, 2, 3]], M.emblem(), uvs=q + 0.5))
    return o


def honey():
    """A pot of mānuka honey."""
    pot = lathe('pot', (0, 0, 0), (0, 0, 1), [(0.0, 0.0), (0.0, 0.30), (0.10, 0.40), (0.35, 0.45), (0.58, 0.38), (0.68, 0.30), (0.74, 0.30), (0.74, 0.35), (0.82, 0.35), (0.82, 0.26), (0.72, 0.25)], M.leather((0.20, 0.085, 0.035)), 28, up=(1, 0, 0), bevel=0.012)
    gold = M.N('honeygold')
    gold.to((0.75, 0.33, 0.03, 1), 'Base Color').to(0.12, 'Roughness')
    top = Sculpt().ell((0, 0, 0.80), (0.30, 0.30, 0.10))
    for a, d in ((0.4, 0.30), (2.4, 0.42), (4.1, 0.20), (5.3, 0.36)):
        x, y = math.cos(a), math.sin(a)
        top.path([C(x * 0.28, y * 0.28, 0.83), C(x * 0.37, y * 0.37, 0.80), C(x * 0.41, y * 0.41, 0.78 - d)], [0.05, 0.055, 0.045], 0.05)
    lid = top.mesh('honey', 0.02, gold.m)
    stick = tube('dipper', [C(0, 0, 0.75), C(0.16, 0.05, 1.25)], 0.028, M.wood(), 8, up=(1, 0, 0))
    band = lathe('band', (0, 0, 0.33), (0, 0, 1), [(-0.05, 0.445), (-0.05, 0.47), (0.05, 0.47), (0.05, 0.445)], M.cloth(), 28, up=(1, 0, 0))
    return [pot, lid, stick, band]


def plume(rng):
    """The charge pickup: a fan of glowing blue feathers bound with cord."""
    a = np.linspace(-0.65, 0.65, 7)
    d = np.stack([np.sin(a), 0.05 * a, np.cos(a)], 1)
    n = np.tile(C(0, 1, 0), (7, 1))
    f = cards('plume', C(0, 0, 0.12) + 0 * d, n, d, 0.95 - 0.25 * np.abs(a), np.full(7, 0.26), np.tile(C(0.10, 0.45, 0.75), (7, 1)), M.feather(), rng, lift=0.05, curl=0.1, seg=4, twist=0)
    cord = lathe('cord', (0, 0, 0.12), (0, 0, 1), [(-0.10, 0.0), (-0.10, 0.07), (-0.04, 0.09), (0.06, 0.09), (0.10, 0.07), (0.10, 0)], M.leather(), 12, up=(1, 0, 0))
    return [f, cord]


def portal(rng):
    """An arch of weathered stones, wound with roots. The light inside is added by the game."""
    st = [boulder(40 + i, 0.46, 0.8, M.rock(0.5, 0.75), res=0.06) for i in range(5)]
    out = []
    for i in range(13):
        a = math.pi * (i / 12) * 1.16 - 0.08 * math.pi
        o = link(bpy.data.objects.new('stone', st[i % 5].data.copy()))
        o.location = (0, math.cos(a) * 1.75, 1.45 + math.sin(a) * 1.75)
        o.rotation_euler = (a + rng.normal(0, 0.2), rng.normal(0, 0.2), rng.random() * 6)
        o.scale = (1.0, 1.0, 1.1 if 2 < i < 10 else 1.35)
        out.append(o)
    for o in st:
        bpy.data.objects.remove(o)
    for k in range(3):
        out.append(tube('root', [C(0.40 * math.cos(3 * t + k * 2), math.cos(a) * (1.75 + 0.30 * math.sin(3 * t + k * 2)), 1.45 + math.sin(a) * (1.75 + 0.30 * math.sin(3 * t + k * 2))) for t in np.linspace(0, 3.4, 16) for a in [t * 0.95 - 0.1 + 0.05 * k]], 0.075, M.bark(0.8), 7, taper=[1.4, 1, 0.8, 0.5], up=(1, 0, 0)))
    P = np.array([C(0.1 * rng.normal(), math.cos(a) * 1.85, 1.45 + math.sin(a) * 1.95) for a in rng.uniform(0.1, 3.0, 16)])
    D = P - C(0, 0, 1.45) + rng.normal(0, 0.6, P.shape)
    out.append(fronds('ferns', P, D, (0, 0, 1), 0.75, 0.24, greens(rng, 16), leafmat('frond'), droop=1.3, rise=0.7, seg=4))
    return out


# ---------------------------------------------------------------- goals: what the kiwi gathers and guards


# ---------------------------------------------------------------- autumn forest, volcano, caves

AUTUMN = ((C(0.24, 0.055, 0.006), C(0.52, 0.150, 0.010), C(0.80, 0.330, 0.025)), (C(0.20, 0.018, 0.008), C(0.46, 0.050, 0.012), C(0.70, 0.150, 0.020)), (C(0.30, 0.140, 0.010), C(0.62, 0.330, 0.018), C(0.86, 0.560, 0.060)))


def glowmat(name, c, power=1.0):
    """Bright all by itself; the baked model keeps the colour and the game makes it shine."""
    k = M.N(name)
    k.to((*c, 1), 'Base Color').to(0.5, 'Roughness').to((*c, 1), 'Emission Color').to(power, 'Emission Strength')
    return k.m


def litter(rng, n, reach, pal=AUTUMN, heap=0.0, size=0.30):
    """Fallen leaves lying flat, or heaped up in the middle."""
    a, d = rng.random(n) * 6.283, np.sqrt(rng.random(n)) * reach
    z = heap * np.clip(1 - (d / reach) ** 2, 0, 1) ** 0.8
    P = np.stack([np.cos(a) * d, np.sin(a) * d, z + 0.03 * rng.random(n)], 1)
    b = rng.random(n) * 6.283
    D = np.stack([np.cos(b), np.sin(b), rng.normal(0.10, 0.28, n)], 1)
    c = np.concatenate([greens(rng, n // 3 + 1, p) for p in pal])[:n]
    ln = size * (0.7 + 0.7 * rng.random(n))
    return fronds('litter', P, D, (0, 0, 1), ln, ln * 0.72, c[rng.permutation(n)] * 0.8, leafmat('leaves'), droop=0.7, rise=0.35, seg=2)


def leafpile(rng):
    """A heap of leaves, big enough to hide in."""
    core = Sculpt().ell((0, 0, 0.05), (1.02, 1.02, 0.62)).ell((0.42, 0.22, 0.05), (0.62, 0.55, 0.42), k=0.2).ell((-0.45, -0.18, 0.02), (0.66, 0.60, 0.46), k=0.2)
    core.ell((0, 0, -1.6), (4, 4, 1.55), k=0.03, cut=True)
    o = core.mesh('heap', 0.05, M.rock(0.1, -1.2, (0.11, 0.034, 0.008), (0.36, 0.125, 0.016)), noise=lambda P: 0.07 * fbm(P, 4.5, 3, 5))
    t = [litter(rng, 150, 1.25, heap=0.66, size=0.46), litter(rng, 60, 1.55, heap=0.0, size=0.40)]
    return [o, *t]


def stump(rng):
    """A sawn stump with roots, moss and a few shelf mushrooms."""
    s = Sculpt().cap((0, 0, -0.1), (0, 0, 0.62), 0.72, 0.60, 0.05)
    for i in range(7):
        a = i / 7 * 6.283 + rng.normal(0, 0.2)
        d = C(math.cos(a), math.sin(a), 0)
        s.path([d * 0.45 + C(0, 0, 0.30), d * 0.85 + C(0, 0, 0.12), d * (1.10 + 0.25 * rng.random()) - C(0, 0, 0.12)], [0.20, 0.15, 0.06], 0.14)
    s.ell((0, 0, 1.45), (1.2, 1.2, 0.83), k=0.03, cut=True)
    body = s.mesh('stump', 0.045, M.bark(0.7, (0.095, 0.060, 0.036)), noise=lambda P: 0.04 * vnoise(P * C(1.6, 1.6, 0.4), 4.5, 2))
    face = lathe('face', (0, 0, 0.585), (0, 0, 1), [(0, 0.56), (0.035, 0.55), (0.040, 0.42), (0.034, 0.30), (0.042, 0.18), (0.036, 0.0)], M.wood((0.40, 0.23, 0.10)), 30, up=(1, 0, 0))
    out = [body, face]
    cap = M.leather((0.55, 0.13, 0.015))
    for a, z, k in ((0.4, 0.32, 0.24), (0.75, 0.46, 0.17), (3.6, 0.30, 0.22), (4.0, 0.44, 0.15)):
        d = C(math.cos(a), math.sin(a), 0)
        out.append(Sculpt().ell(d * 0.68 + C(0, 0, z), (k, k, k * 0.32)).ell(d * 0.68 + C(0, 0, z - k * 0.42), (k * 1.2, k * 1.2, k * 0.36), k=0.02, cut=True).mesh('shelf', 0.022, cap))
    return out


BASALT = lambda: M.rock(0.45, -1.2, (0.014, 0.012, 0.013), (0.070, 0.058, 0.055))


def basalt(rng, n=11):
    """A cluster of six-sided basalt columns, glowing faintly where they split."""
    out, m, hot = [], BASALT(), glowmat('glow_ember', (1.0, 0.16, 0.012), 2.0)
    for i in range(n):
        a, d = i * 2.39996, 0.29 * math.sqrt(i) * 1.12
        h = (1.75 - 1.15 * d + rng.normal(0, 0.16)) * (1.0 if i else 1.15)
        o = lathe('column', (math.cos(a) * d, math.sin(a) * d, -0.2), (rng.normal(0, 0.045), rng.normal(0, 0.045), 1), [(0, 0.285), (max(0.3, h) + 0.14, 0.270), (max(0.3, h) + 0.20, 0.235), (max(0.3, h) + 0.19, 0)], m, 6, up=(1, 0, 0), bevel=0.018)
        for p in o.data.polygons:
            p.use_smooth = False
        out.append(o)
    out.append(lathe('ember', (0, 0, -0.1), (0, 0, 1), [(0, 0.92), (0.20, 0.80), (0.30, 0.0)], hot, 9, up=(1, 0, 0)))
    return out


def lavarock(seed, flat=0.8):
    """Clinker: a jagged black boulder with fire still in its cracks."""
    k = M.N(f'clinker{seed}')
    f = k.noise(9, 8, 0.7)
    e = k.n('ShaderNodeTexVoronoi', {'Vector': k.coord(1.0), 'Scale': 1.9}, feature='DISTANCE_TO_EDGE').outputs[0]
    up = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeTexCoord').outputs['Object']}).outputs[2]
    crack = k.math('MULTIPLY', k.val(k.math('ADD', e, k.math('MULTIPLY', f, 0.05)), [(0.035, 1), (0.075, 0)]), k.val(up, [(-0.3, 1), (0.42, 0)]))
    k.to(k.mix(crack, k.mix(f, (0.012, 0.010, 0.011), (0.085, 0.066, 0.060)), (1.0, 0.17, 0.010)), 'Base Color').to(0.85, 'Roughness')
    k.to(k.bump(k.math('ADD', f, k.math('MULTIPLY', e, 1.5)), 1.0, 0.09), 'Normal')
    return boulder(seed, 1.0, flat, k.m, res=0.045, sharp=0.95)


def charred(rng, h=4.2, mat=None):
    """A tree the last eruption left: bare, black, its bark still smouldering low down. Or another bare tree, in its own material."""
    k = M.N('char')
    n = k.noise(7, 8, 0.7)
    z = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeTexCoord').outputs['Object']}).outputs[2]
    v = k.n('ShaderNodeTexVoronoi', {'Vector': k.coord(1.0), 'Scale': 5.5}, feature='DISTANCE_TO_EDGE').outputs[0]
    hot = k.math('MULTIPLY', k.val(v, [(0.02, 1), (0.06, 0)]), k.val(z, [(0.3, 1), (1.5, 0)]))
    k.to(k.mix(hot, k.mix(n, (0.008, 0.007, 0.007), (0.060, 0.050, 0.046)), (1.0, 0.20, 0.015)), 'Base Color').to(0.9, 'Roughness').to(k.bump(k.math('ADD', n, v), 1.0, 0.06), 'Normal')
    s = Sculpt()
    sp = [C(0.10 * math.sin(t * 5), 0.12 * math.sin(t * 4 + 1), h * 0.62 * t) for t in np.linspace(0, 1, 6)]
    s.path(sp, [0.50, 0.37, 0.32, 0.29, 0.25, 0.20], 0.1)
    for i in range(5):
        a = i / 5 * 6.283 + rng.normal(0, 0.25)
        d = C(math.cos(a), math.sin(a), 0)
        s.path([d * 0.2 + C(0, 0, 0.45), d * 0.55 + C(0, 0, 0.12), d * 0.95 - C(0, 0, 0.1)], [0.18, 0.13, 0.05], 0.12)
    for i in range(6):
        a, j = i * 2.4 + rng.normal(0, 0.3), 2 + i // 2
        d = C(math.cos(a), math.sin(a), 0.75 + 0.5 * rng.random())
        p = sp[min(5, j + 1)]
        q = p + d * (0.75 + 0.35 * rng.random())
        e = q + C(d[0] * 0.35 + rng.normal(0, 0.2), d[1] * 0.35 + rng.normal(0, 0.2), 0.65)
        s.path([p, q, e], [0.15, 0.09, 0.025], 0.06)
        s.path([q, q + C(-d[1] * 0.35, d[0] * 0.35, 0.40)], [0.07, 0.02], 0.04)
    return s.mesh('charred', 0.045, mat or k.m, noise=lambda P: 0.035 * vnoise(P * C(1.8, 1.8, 0.5), 4.5, 3))


DRIP = lambda: M.rock(0.95, -1.2, (0.045, 0.055, 0.066), (0.20, 0.225, 0.245))


def stalagmite(rng, k=1.0):
    """Dripstone: rings on rings, one tall spire and its smaller neighbours."""
    s = Sculpt()
    for x, y, r, h in ((0, 0, 0.62, 2.7), (0.62, 0.30, 0.36, 1.45), (-0.52, 0.42, 0.33, 1.15), (0.10, -0.62, 0.30, 0.85), (-0.55, -0.42, 0.24, 0.55)):
        h *= 0.9 + 0.2 * rng.random()
        s.path([C(x, y, -0.15), C(x * 0.96, y * 0.96, h * 0.35), C(x * 0.93, y * 0.93, h * 0.72), C(x * 0.92, y * 0.92, h)], [r, r * 0.66, r * 0.36, r * 0.10], 0.14)
    return s.mesh('dripstone', 0.042, DRIP(), noise=lambda P: 0.035 * np.sin(P[..., 2] * 15 + 2.0 * vnoise(P, 1.6, 4)) + 0.035 * vnoise(P, 3.4, 2))


def stalactite():
    """What falls from the ceiling, point down."""
    s = Sculpt().path([C(0, 0, 2.3), C(0.03, 0, 1.5), C(0, 0.02, 0.7), C(0, 0, 0)], [0.52, 0.36, 0.20, 0.035], 0.1).cap((0.26, 0.12, 2.25), (0.22, 0.10, 1.35), 0.24, 0.03, 0.1).cap((-0.22, -0.18, 2.25), (-0.20, -0.16, 1.55), 0.22, 0.03, 0.1)
    return s.mesh('stalactite', 0.04, DRIP(), noise=lambda P: 0.03 * np.sin(P[..., 2] * 15) + 0.03 * vnoise(P, 3.4, 2))


def mushrooms(rng, c=(0.05, 0.62, 0.95)):
    """Lantern mushrooms: pale stalks, caps that shine."""
    hot, stalk = glowmat('glow_lantern', c, 2.2), M.leather((0.34, 0.42, 0.44))
    out = []
    for i in range(7):
        a, d = i * 2.4, 0.16 * i ** 0.8
        b = C(math.cos(a) * d, math.sin(a) * d, -0.04)
        h = (0.95 - 0.10 * i) * (0.85 + 0.3 * rng.random())
        t = b + C(rng.normal(0, 0.08) + b[0] * 0.3, rng.normal(0, 0.08) + b[1] * 0.3, h)
        r = 0.30 * (0.55 + 0.5 * h)
        out.append(tube('stalk', [b, (b + t) / 2 + C(0.03, 0, 0), t], r * 0.20, stalk, 7, taper=[1.3, 0.9, 0.8], up=(1, 0, 0)))
        n = t - (b + t) / 2
        out.append(lathe('cap', t, n / np.linalg.norm(n), [(-0.02, r * 0.18), (-0.10 * r, r * 0.98), (0.10 * r, r), (0.42 * r, r * 0.78), (0.66 * r, r * 0.40), (0.72 * r, 0.0)], hot, 14, up=(1, 0, 0)))
    return out


def grub():
    """A huhu grub: fat creamy rings curling up a little at both ends, a small brown head. Lies along X."""
    k = M.N('grubskin')
    x = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeTexCoord').outputs['Object']}).outputs[0]
    g = k.n('ShaderNodeMapRange', {0: x, 1: -0.6, 2: 0.6}).outputs[0]
    k.to(k.mix(k.math('MULTIPLY', k.noise(5, 4), 0.35), k.ramp(g, [(0.0, (0.46, 0.30, 0.13)), (0.25, (0.80, 0.63, 0.36)), (0.7, (0.90, 0.78, 0.52)), (1.0, (0.82, 0.60, 0.30))]), (0.62, 0.42, 0.18)), 'Base Color')
    k.to(0.30, 'Roughness').to(k.bump(k.noise(34, 4), 0.12, 0.006), 'Normal')
    n = 9
    at = lambda u: C(-0.52 + 1.02 * u, 0.05 * math.sin(u * 5), 0.20 + 0.16 * (2 * u - 1) ** 2)
    s = Sculpt()
    for i in range(n):
        u = i / (n - 1)
        r = 0.205 * (0.70 + 0.42 * math.sin(math.pi * (0.12 + 0.76 * u)))
        s.ell(at(u), (0.088, r, r * 0.96), rot=(0, 0.45 * (1 - 2 * u), 0), k=0.022)
    body = s.mesh('grub', 0.016, k.m)
    h = at(1.0) + C(0.10, 0, 0.03)
    head = Sculpt().ell(h, (0.095, 0.115, 0.105)).ell(h + C(0.075, 0.045, -0.035), (0.045, 0.022, 0.022), k=0.02).ell(h + C(0.075, -0.045, -0.035), (0.045, 0.022, 0.022), k=0.02).mesh('head', 0.012, M.horn((0.42, 0.17, 0.05), (0.13, 0.04, 0.015)))
    legs = Sculpt()
    for i in (6, 7):
        for y in (-1, 1):
            p = at(i / (n - 1))
            legs.cap(p + C(0.02, y * 0.13, -0.10), p + C(0.05, y * 0.20, -0.19), 0.026, 0.012, 0.01)
    return [body, head, legs.mesh('legs', 0.012, M.horn((0.42, 0.17, 0.05), (0.13, 0.04, 0.015)))]


def egg():
    """A kiwi egg: huge for the bird, smooth, off-white with a green cast and faint freckles. Stands on its blunt end."""
    k = M.N('eggshell')
    n = k.noise(26, 5, 0.7)
    base = k.mix(k.noise(3, 3), (0.74, 0.80, 0.66), (0.90, 0.88, 0.76))
    k.to(k.mix(k.val(n, [(0.63, 0), (0.70, 0.55)]), base, (0.36, 0.25, 0.12)), 'Base Color').to(0.26, 'Roughness')
    k.to(k.bump(k.noise(60, 3), 0.08, 0.004), 'Normal')
    prof = [(0.80 * (0.5 - 0.5 * math.cos(a)), 0.315 * math.sin(a) * (1.10 - 0.24 * (0.5 - 0.5 * math.cos(a)))) for a in np.linspace(0, math.pi, 22)]
    return [lathe('egg', (0, 0, 0), (0, 0, 1), prof, k.m, 32, up=(1, 0, 0))]


def nest(rng):
    """A ring of woven twigs round a bed of leaves, wide enough for three eggs."""
    out = [Sculpt().ell((0, 0, -0.12), (1.45, 1.45, 0.34)).ell((0, 0, 0.50), (0.95, 0.95, 0.48), k=0.15, cut=True).mesh('bed', 0.05, M.bark(0.55, (0.10, 0.065, 0.035)), noise=lambda P: 0.05 * vnoise(P, 5, 3))]
    woods = [M.wood((0.20, 0.12, 0.065)), M.wood((0.115, 0.068, 0.038)), M.bark(0.35, (0.085, 0.056, 0.036))]
    for i in range(74):
        a = rng.random() * 6.283
        r = 1.20 + rng.normal(0, 0.11)
        z = 0.10 + 0.34 * rng.random()
        span = 0.45 + 0.5 * rng.random()
        tilt = rng.normal(0, 0.10)
        flare = rng.normal(0.03, 0.09)
        pts = [C(math.cos(a + span * u) * (r + flare * u * 2), math.sin(a + span * u) * (r + flare * u * 2), z + tilt * u + 0.05 * math.sin(3 * u + i)) for u in np.linspace(-0.6, 0.6, 5)]
        out.append(tube('twig', pts, 0.030 + 0.028 * rng.random(), woods[i % 3], 5, taper=[0.6, 1, 1, 0.8, 0.35]))
    m = 26
    a = rng.random(m) * 6.283
    q = np.stack([np.cos(a) * 1.15, np.sin(a) * 1.15, 0.12 + 0.2 * rng.random(m)], 1)
    d = np.stack([np.cos(a + rng.normal(0, 0.5, m)), np.sin(a + rng.normal(0, 0.5, m)), 0.25 + 0 * a], 1)
    out.append(fronds('trim', q, d, (0, 0, 1), 0.55 + 0.35 * rng.random(m), 0.26, greens(rng, m), leafmat('frond'), droop=0.9, rise=0.25, seg=3))
    return out


def burrow(rng):
    """The kiwi's burrow: a mossy bank with a dark mouth between roots, facing -Y (toward the camera in the game)."""
    s = Sculpt().ell((0, 0.35, 0.30), (1.95, 1.45, 1.25)).ell((-1.1, 0.35, 0.05), (1.0, 0.95, 0.75), k=0.3).ell((1.15, 0.45, 0.05), (1.0, 0.95, 0.65), k=0.3)
    s.ell((0, -1.05, 0.42), (0.66, 1.15, 0.62), k=0.10, cut=True)
    s.ell((0, 0.5, -1.9), (4, 4, 1.75), k=0.04, cut=True)
    earth = s.mesh('bank', 0.055, M.bark(1.0, (0.085, 0.060, 0.038)), noise=lambda P: 0.07 * fbm(P, 2.2, 3, 5) + 0.02 * vnoise(P, 9, 2))
    dark = M.N('mouth')
    dark.to((0.004, 0.004, 0.004, 1), 'Base Color').to(1.0, 'Roughness')
    hole = Sculpt().ell((0, -0.42, 0.42), (0.60, 0.42, 0.56)).mesh('mouth', 0.05, dark.m)
    out = [earth, hole]
    w = M.bark(0.45, (0.115, 0.074, 0.044))
    for x, r in ((-1, 0.13), (1, 0.12)):
        out.append(tube('root', [C(x * 0.10, -0.62, 1.22), C(x * 0.50, -0.88, 1.06), C(x * 0.74, -1.04, 0.62), C(x * 0.80, -1.18, 0.18), C(x * 1.10, -1.50, -0.06)], r, w, 9, taper=[0.8, 1.15, 1, 0.85, 0.35]))
        out.append(tube('root', [C(x * 0.40, -0.70, 1.20), C(x * 1.00, -0.86, 0.86), C(x * 1.36, -1.10, 0.36), C(x * 1.80, -1.26, -0.05)], r * 0.7, w, 7, taper=[1, 1, 0.8, 0.3]))
    st = boulder(33, 0.30, 0.7, M.rock(0.4, 0.7), res=0.08)
    for x, y, k in ((-1.45, -0.98, 1.0), (1.55, -0.80, 0.8), (1.05, -1.30, 0.55)):
        o = link(bpy.data.objects.new('stone', st.data.copy()))
        o.location, o.scale, o.rotation_euler = (x, y, 0.06), (k,) * 3, (0, 0, x * 3)
        out.append(o)
    bpy.data.objects.remove(st)
    m = 24
    a = rng.uniform(0.0, 3.14, m)
    r = 0.45 + 0.6 * rng.random(m)
    q = np.stack([np.cos(a) * 1.75 * r, 0.35 + np.sin(a) * 1.25 * r - 0.35, 1.30 - 0.85 * r ** 2], 1)
    d = np.stack([np.cos(a), np.sin(a) * 0.6 - 0.35, 0.7 + 0 * a], 1) + rng.normal(0, 0.3, (m, 3))
    out.append(fronds('ferns', q, d, (0, 0, 1), 0.75 + 0.45 * rng.random(m), 0.30, greens(rng, m), leafmat('frond'), droop=1.2, rise=0.6, seg=4))
    return out


# ---------------------------------------------------------------- geyser fields, stormy fiord


@M.memo
def sinter():
    """What hot springs leave behind: chalky bands of cream, ochre and rust."""
    k = M.N('sinter')
    n, f = k.noise(2.0, 8, 0.6), k.noise(16, 6, 0.7)
    z = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeTexCoord').outputs['Object']}).outputs[2]
    band = k.math('FRACT', k.math('ADD', k.math('MULTIPLY', z, 2.3), k.math('MULTIPLY', n, 0.9)))
    c = k.ramp(band, [(0.0, (0.47, 0.41, 0.33)), (0.35, (0.56, 0.50, 0.41)), (0.55, (0.46, 0.27, 0.10)), (0.70, (0.36, 0.13, 0.045)), (0.85, (0.50, 0.40, 0.27)), (1.0, (0.47, 0.41, 0.33))])
    k.to(k.mix(k.math('MULTIPLY', f, 0.55), c, (0.20, 0.155, 0.12)), 'Base Color').to(0.72, 'Roughness')
    k.to(k.bump(k.math('ADD', k.math('MULTIPLY', band, 0.5), f), 0.9, 0.05), 'Normal')
    return k.m


def sinterrock(seed, flat=0.8):
    """A lump of sinter, worn into steps by running water."""
    o = boulder(seed, 1.0, flat, sinter(), res=0.04, sharp=0.55)
    n = len(o.data.vertices)
    v = np.empty(n * 3)
    o.data.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    v[:, :2] *= (1 + 0.055 * np.sign(np.sin(v[:, 2] * 17)) * np.abs(np.sin(v[:, 2] * 17)) ** 0.5)[:, None]
    o.data.vertices.foreach_set('co', v.ravel())
    o.data.update()
    return o


def vent():
    """A geyser's mouth: low terraces round a deep hole, orange where the water runs."""
    k = M.N('ventstone')
    p = k.n('ShaderNodeTexCoord').outputs['Object']
    x = k.n('ShaderNodeSeparateXYZ', {0: p})
    d = k.math('SQRT', k.math('ADD', k.math('MULTIPLY', x.outputs[0], x.outputs[0]), k.math('MULTIPLY', x.outputs[1], x.outputs[1])))
    n, f = k.noise(2.6, 8, 0.65), k.noise(15, 6, 0.7)
    r = k.math('ADD', d, k.math('MULTIPLY', k.math('SUBTRACT', n, 0.5), 0.5))
    c = k.ramp(r, [(0.0, (0.008, 0.030, 0.036)), (0.40, (0.012, 0.085, 0.095)), (0.47, (0.62, 0.55, 0.44)), (0.62, (0.60, 0.30, 0.06)), (0.76, (0.50, 0.16, 0.025)), (0.90, (0.56, 0.44, 0.28)), (1.0, (0.50, 0.44, 0.36))])
    k.to(k.mix(k.math('MULTIPLY', f, 0.4), c, (0.20, 0.13, 0.08)), 'Base Color').to(0.34, 'Roughness').to(k.bump(k.math('ADD', n, f), 0.8, 0.04), 'Normal')
    s = Sculpt()
    for i, (r, h) in enumerate(((1.30, 0.10), (1.05, 0.19), (0.82, 0.28), (0.62, 0.40))):
        s.ell((0.03 * i, 0.02 * i, 0), (r, r * (0.94 + 0.03 * i), h), k=0.02)
    s.ell((0.09, 0.06, 0.42), (0.36, 0.34, 0.50), k=0.06, cut=True)
    s.ell((0, 0, -1.1), (3, 3, 1.05), k=0.02, cut=True)
    return s.mesh('vent', 0.03, k.m, noise=lambda P: 0.030 * fbm(P, 3.6, 3, 5))


def fiordrock(seed):
    """Dark, streaming wet, thick with moss."""
    return boulder(seed, 1.0, 0.92, M.rock(0.95, 0.95, (0.026, 0.031, 0.036), (0.125, 0.138, 0.145)), res=0.04, sharp=0.75)


def cliff(rng):
    """A piece of the fiord's wall, 10 wide and 11 high, facing -Y; pieces stand side by side."""
    class Wall(Sculpt):
        def bounds(self):
            return C(-6.2, -3.0, -0.6), C(6.2, 3.4, 11.8)

        def field(self, P):
            x, y, z = P[..., 0], P[..., 1], P[..., 2]
            q = P * C(1, 1, 0.22)  # ribs run down the face
            face = -0.9 + 0.17 * z - 0.55 * np.abs(np.sin(x * 0.9 + 1.4 * vnoise(q, 0.5, 3))) - 0.28 * np.floor(z / 2.7 + 0.35 * vnoise(P * C(1, 0.2, 0.2), 0.6, 8)) * -1
            d = np.maximum(np.maximum(face - y, np.abs(x) - 5.5), y - 3.0)
            d = np.maximum(d, z - (10.6 + 0.7 * np.sin(x * 0.8 + 1)))
            return (d * 0.7 + 0.42 * fbm(q, 0.9, 4, 6) + 0.10 * vnoise(P, 2.7, 4)).astype(np.float32)
    return Wall().mesh('cliff', 0.15, M.rock(0.95, 0.70, (0.028, 0.034, 0.040), (0.150, 0.165, 0.172)))


def swamptree(rng, h=4.4, r=0.34, crown=2.2, n=150, res=0.055, pal=None):
    """A tree on stilts: roots that arch out of the mud, a bent trunk, and a crown that hangs down in curtains."""
    s = Sculpt()
    a0 = rng.random() * 6.283
    b = C(math.cos(a0), math.sin(a0), 0)
    spine = [b * 0.10 + C(0, 0, 0.75), b * -0.10 + C(0, 0, 1.5), b * 0.22 + C(0, 0, 2.3), b * 0.05 + C(0, 0, h * 0.74)]
    s.path(spine, [r * 1.05, r * 0.86, r * 0.78, r * 0.55], 0.1)
    for i in range(9):
        a = i / 9 * 6.283 + rng.normal(0, 0.16)
        d = C(math.cos(a), math.sin(a), 0)
        k = 0.85 + 0.5 * rng.random()
        s.path([spine[0] + C(0, 0, 0.35 - 0.4 * rng.random()), d * 0.42 * k + C(0, 0, 0.78), d * 0.82 * k + C(0, 0, 0.34), d * 1.02 * k + C(0, 0, -0.15)], [r * 0.52, r * 0.42, r * 0.33, r * 0.26], 0.09)
    tips = []
    for i in range(6):
        a = i / 6 * 6.283 + rng.normal(0, 0.3)
        d = C(math.cos(a), math.sin(a), 0.42 + 0.35 * rng.random())
        e = spine[-1] + d * crown * 0.55
        s.path([spine[-1] - C(0, 0, 0.35), (spine[-1] + e) / 2 + C(0, 0, 0.18), e], [r * 0.46, r * 0.30, r * 0.13], 0.08)
        tips.append(e)
    trunk = s.mesh('trunk', res, M.bark(0.85, (0.070, 0.055, 0.040)), noise=lambda P: 0.035 * vnoise(P * C(1.8, 1.8, 0.4), 4.5, 2))
    pal = pal or (C(0.026, 0.044, 0.012), C(0.070, 0.100, 0.022), C(0.150, 0.180, 0.045))
    P, D = [], []
    for i in range(n):
        t = tips[i % 6] if i % 7 else spine[-1] + C(0, 0, 0.3)
        d = rng.normal(size=3) * C(1, 1, 0.55)
        d /= np.linalg.norm(d)
        P.append(t + d * crown * (0.18 + 0.30 * rng.random()) + C(0, 0, 0.15))
        D.append(C(d[0], d[1], 0.25) + rng.normal(0, 0.25, 3) * C(1, 1, 0.4))
    P, D = np.array(P), np.array(D)
    zz = np.clip((P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2]), 0, 1)[:, None]
    sz = crown * 0.44 * (0.75 + 0.5 * rng.random(n))
    out = [trunk, fronds('leaves', P, D, (0, 0, 1), sz * 1.3, sz * 0.52, greens(rng, n, pal) * (0.5 + 0.8 * zz), leafmat('frond'), droop=2.3, rise=0.5, seg=4)]
    # Old man's beard, hanging off the boughs.
    q = np.array([(spine[-1] * (1 - f) + t * f) + C(0, 0, -0.05) for t in tips for f in (0.45, 0.7, 0.95)])
    m = len(q)
    out.append(fronds('beard', q, rng.normal(0, 1, (m, 3)) * C(1, 1, 0) + C(0, 0, -0.6), (0, 0, 1), 0.95 + 0.5 * rng.random(m), np.full(m, 0.26), np.tile(C(0.17, 0.20, 0.115), (m, 1)) * (0.7 + 0.5 * rng.random((m, 1))), leafmat('needles'), droop=1.6, rise=0.0, seg=3))
    return out


def cattail(rng, n=9):
    """A clump of bulrush: tall blades, brown velvet heads."""
    out, stem, velvet = [], M.vcol(0.6, 0.3, 30.0, 'reed'), M.vcol(0.95, 0.5, 60.0, 'velvet')
    for i in range(n):
        a, d = i * 2.4, 0.09 * math.sqrt(i)
        b = C(math.cos(a), math.sin(a), 0)
        h = 1.25 + 0.75 * rng.random()
        top = b * (d + 0.22 * h * rng.random()) + C(0, 0, h)
        o = tube('reed', [b * d - C(0, 0, 0.1), b * (d + 0.03) + C(0, 0, h * 0.5), top], 0.026, stem, 4, taper=[1, 0.85, 0.5])
        set_cols(o.data, np.tile(C(0.105, 0.135, 0.035) * (0.7 + 0.6 * rng.random()), (len(o.data.vertices), 1)))
        out.append(o)
        if i % 3 != 2:
            o = lathe('head', top - C(0, 0, 0.34), (0.03, 0.02, 1), [(0, 0.0), (0.02, 0.055), (0.16, 0.064), (0.30, 0.052), (0.33, 0.012), (0.50, 0.007), (0.50, 0)], velvet, 7)
            set_cols(o.data, np.tile(C(0.125, 0.060, 0.026) * (0.8 + 0.4 * rng.random()), (len(o.data.vertices), 1)))
            out.append(o)
    m = 13
    a = rng.random(m) * 6.283
    D = np.stack([np.cos(a) * 0.35, np.sin(a) * 0.35, np.ones(m)], 1)
    out.append(fronds('blades', D * C(0.4, 0.4, 0) - C(0, 0, 0.05), D, (0, 0, 1), 1.1 + 0.8 * rng.random(m), np.full(m, 0.075), greens(rng, m, (C(0.040, 0.070, 0.016), C(0.095, 0.140, 0.034), C(0.170, 0.200, 0.060))), M.vcol(0.55, 0.2, 30.0, 'blade'), droop=0.7, rise=0.0, seg=4))
    return out


@M.memo
def sandstone():
    """Desert rock: thin beds of red, ochre and cream, blasted smooth by the wind."""
    k = M.N('sandstone')
    n, f = k.noise(1.4, 8, 0.6), k.noise(18, 6, 0.7)
    z = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeTexCoord').outputs['Object']}).outputs[2]
    band = k.math('FRACT', k.math('ADD', k.math('MULTIPLY', z, 1.7), k.math('MULTIPLY', n, 0.7)))
    c = k.ramp(band, [(0.0, (0.52, 0.27, 0.125)), (0.22, (0.60, 0.36, 0.18)), (0.36, (0.68, 0.47, 0.27)), (0.48, (0.46, 0.20, 0.085)), (0.70, (0.56, 0.30, 0.14)), (0.84, (0.64, 0.42, 0.23)), (1.0, (0.52, 0.27, 0.125))])
    k.to(k.mix(k.math('MULTIPLY', f, 0.45), c, (0.26, 0.125, 0.065)), 'Base Color').to(0.88, 'Roughness')
    k.to(k.bump(k.math('ADD', k.math('MULTIPLY', band, 0.7), f), 0.9, 0.05), 'Normal')
    return k.m


def steps(o, deep, freq):
    """Wears a rock into ledges: soft beds in, hard beds out."""
    n = len(o.data.vertices)
    v = np.empty(n * 3)
    o.data.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    w = np.sin(v[:, 2] * freq + 0.8 * np.sin(v[:, 0] * 2) + 0.6 * np.sin(v[:, 1] * 2.7))
    v[:, :2] *= (1 + deep * np.sign(w) * np.abs(w) ** 0.6)[:, None]
    o.data.vertices.foreach_set('co', v.ravel())
    o.data.update()
    return o


def redrock(seed, flat=0.95):
    return steps(boulder(seed, 1.0, flat, sandstone(), res=0.04, sharp=0.45), 0.075, 11)


def hoodoo(rng):
    """A pillar the wind has eaten from below, with a cap of harder stone still on it."""
    s = Sculpt()
    z = np.linspace(0, 2.9, 9)
    w = [0.95, 0.70, 0.50, 0.44, 0.52, 0.42, 0.40, 0.62, 0.78]
    s.path([C(0.07 * math.sin(t * 2), 0.06 * math.cos(t * 1.7), t - 0.2) for t in z], w, 0.16)
    s.ell((0.05, 0, 3.0), (1.02, 0.92, 0.34), k=0.14)
    return steps(s.mesh('hoodoo', 0.05, sandstone(), noise=lambda P: 0.07 * vnoise(P, 2.0, 3) + 0.03 * vnoise(P, 6, 5)), 0.07, 9)


def arch(rng):
    """A bridge of rock with daylight under it."""
    s = Sculpt()
    s.path([C(-2.3, 0, -0.4), C(-2.05, 0.1, 1.5), C(-1.1, 0.05, 2.9), C(0.35, -0.05, 3.2), C(1.6, 0, 2.5), C(2.3, 0, 1.0), C(2.5, 0.1, -0.4)], [1.15, 0.86, 0.72, 0.62, 0.74, 0.95, 1.25], 0.2)
    s.ell((-3.0, 0.3, 0.2), (1.1, 1.0, 0.9), k=0.3).ell((3.2, -0.2, 0.1), (1.0, 1.1, 0.7), k=0.3)
    return steps(s.mesh('arch', 0.075, sandstone(), noise=lambda P: 0.11 * vnoise(P, 1.3, 3) + 0.04 * vnoise(P, 4.5, 5)), 0.02, 7)


def cactus(rng, kind=1):
    """1: a tall one with arms; 2: a round one with a flower. Ribs, and rows of spines."""
    out, skin, thorn = [], M.vcol(0.55, 0.35, 26.0, 'cactus'), M.vcol(0.5, 0.0, 30.0, 'thorn')

    def rib(pts, r, ribs, col):
        o = tube('stem', pts, r, skin, ribs * 6, taper=[0.86, 1.0, 1.0, 0.94, 0.62, 0.12] if len(pts) == 6 else None, up=(0, 1, 0))
        m = o.data
        k = len(m.vertices)
        v = np.empty(k * 3)
        nn = np.empty(k * 3)
        m.vertices.foreach_get('co', v)
        m.vertices.foreach_get('normal', nn)
        v, nn = v.reshape(-1, 3), nn.reshape(-1, 3)
        ring = np.arange(k) % (ribs * 6)
        g = np.cos(ring / 6 * 2 * np.pi)
        v += nn * (g * r * 0.13)[:, None]
        m.vertices.foreach_set('co', v.ravel())
        m.update()
        set_cols(m, np.clip(np.array(col)[None] * (0.72 + 0.42 * (g[:, None] * 0.5 + 0.5)), 0, 1))
        out.append(o)
        tops = v[(ring % 6 == 0)]
        tn = nn[(ring % 6 == 0)]
        pick = rng.choice(len(tops), min(len(tops), 34 if kind == 1 else 60), replace=False)
        for p, q in zip(tops[pick], tn[pick]):
            if abs(np.linalg.norm(q) - 1) > 0.2:
                continue
            for _ in range(2):
                d = q + rng.normal(0, 0.45, 3)
                d /= np.linalg.norm(d)
                t = lathe('thorn', p, d, [(0, 0.013), (0.13, 0.001)], thorn, 3)
                set_cols(t.data, np.tile(C(0.80, 0.68, 0.44), (len(t.data.vertices), 1)))
                out.append(t)
    green = C(0.085, 0.165, 0.055)
    if kind == 1:
        rib([C(0, 0, -0.1), C(0.01, 0, 0.7), C(0, 0.02, 1.5), C(0, 0, 2.2), C(0, 0, 2.6), C(0, 0, 2.72)], 0.30, 9, green)
        for a, z, l in ((0.3, 1.0, 1.0), (3.3, 1.35, 0.8)):
            d = C(math.cos(a), math.sin(a), 0)
            rib([d * 0.16 + C(0, 0, z), d * 0.50 + C(0, 0, z + 0.02), d * 0.70 + C(0, 0, z + 0.20), d * 0.74 + C(0, 0, z + 0.2 + l * 0.5), d * 0.73 + C(0, 0, z + 0.2 + l * 0.9), d * 0.73 + C(0, 0, z + 0.2 + l)], 0.19, 7, green * 1.08)
        crowns = [(C(0, 0, 2.66), 0.14)]
    else:
        rib([C(0, 0, -0.1), C(0, 0, 0.14), C(0, 0, 0.36), C(0, 0, 0.58), C(0, 0, 0.76), C(0, 0, 0.82)], 0.50, 13, green * C(1.1, 1.0, 1.0))
        crowns = [(C(0, 0, 0.82), 0.20)]
    petal = M.vcol(0.45, 0.2, 30.0, 'petal')
    for c, r in crowns:
        m = 11
        a = np.arange(m) / m * 6.283
        D = np.stack([np.cos(a), np.sin(a), np.full(m, 0.9)], 1)
        out.append(fronds('flower', np.tile(c, (m, 1)), D, (0, 0, 1), np.full(m, r * 1.7), np.full(m, r * 0.75), np.tile(C(0.75, 0.10, 0.22), (m, 1)) * (0.8 + 0.4 * rng.random((m, 1))), petal, droop=0.5, rise=0.1, seg=3))
    return out


def wreck(rng):
    """The smugglers' ship, what the sand has left of it: keel, ribs, planks, a broken mast. 12 long, along X."""
    out = []
    w, dark = M.wood((0.30, 0.215, 0.145)), M.wood((0.17, 0.115, 0.075))
    out.append(tube('keel', [C(-6.2, 0, 0.9), C(-5.2, 0, 0.1), C(0, 0, -0.1), C(5.0, 0, 0.1), C(6.0, 0, 1.6), C(6.3, 0, 2.6)], 0.24, dark, 8, taper=[0.8, 1, 1, 1, 0.8, 0.5]))
    for i in range(10):
        x = -4.6 + i * 1.02
        b = 1.9 * math.sqrt(max(0.05, 1 - (x / 6.4) ** 2))
        for s in (-1, 1):
            h = (2.5 if s < 0 else 1.5) * (0.55 + 0.6 * rng.random())
            pts = [C(x, 0, -0.05), C(x, s * b * 0.75, 0.25), C(x + 0.05, s * b * 1.12, 1.0), C(x + 0.1 * rng.normal(), s * b * (1.12 + 0.05 * rng.normal()), 1.0 + h * 0.6)]
            out.append(tube('rib', pts, 0.125, dark, 6, taper=[1, 1, 0.9, 0.55]))
    for j in range(6):
        z = 0.35 + 0.33 * j
        for s in (-1, 1):
            if s > 0 and j > 2:
                continue
            x0 = -4.8 + rng.random() * 1.6
            while x0 < 3.6:
                ln = 1.8 + 2.0 * rng.random()
                if rng.random() < 0.78:
                    xs = np.linspace(x0, min(4.7, x0 + ln), 5)
                    pts = [C(x, s * (1.9 * math.sqrt(max(0.05, 1 - (x / 6.4) ** 2)) * (0.80 + 0.32 * min(1, z / 1.1)) + 0.10), z + 0.02 * rng.normal()) for x in xs]
                    o = tube('plank', pts, 0.13, w, 4, taper=[1] * 5)
                    out.append(o)
                x0 += ln + 0.1
    out.append(tube('mast', [C(-1.0, 0.2, 0.2), C(-0.4, 1.4, 2.2), C(0.2, 2.7, 4.3)], 0.17, w, 8, taper=[1.2, 1, 0.65]))
    out.append(tube('yard', [C(-1.6, 1.9, 2.5), C(-0.1, 2.1, 3.3), C(1.6, 2.2, 3.9)], 0.09, w, 6, taper=[0.6, 1, 0.6]))
    return out


def dune(rng):
    """Sand heaped up by the wind."""
    k = M.N('dune')
    n, f = k.noise(3.0, 6, 0.5), k.noise(24, 5, 0.7)
    k.to(k.mix(f, k.mix(n, (0.50, 0.33, 0.175), (0.62, 0.44, 0.25)), (0.40, 0.25, 0.125)), 'Base Color').to(0.95, 'Roughness').to(k.bump(f, 0.5, 0.02), 'Normal')
    return boulder(9, 1.0, 0.5, k.m, res=0.045, sharp=0.05)
