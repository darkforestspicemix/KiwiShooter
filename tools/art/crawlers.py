"""Things with too many legs, built like the other animals (rigged.py): one mesh, a skeleton, one texture. python crawlers.py spider centipede:512"""
import math

import numpy as np

import mats as M
from beasts import mix, ramp
from coat import Coat, get_attr, lock, relief, smooth, unit
from kit import *
from rigged import A, Rig, finish, lid, main, spots, thin

IVORY = ((0.30, 0.07, 0.03), (0.035, 0.010, 0.008), 2, 0.05, 0.45)


def eye(c, r, yaw, pitch, mat):
    e = lathe('eye', (0, 0, 0), (1, 0, 0), [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(math.pi, 0, 14)], mat, 22)
    e.location, e.rotation_euler, e['detail'] = c, (0, pitch, yaw), 1.6
    return e


def gem(tree, frm, toward, r, stretch=1.6, up=(1, 0, 0), seg=6):
    """A glowing mark set into the back, wherever the ray meets it."""
    d = unit(A(*toward) - A(*frm))
    hit = tree.ray_cast(Vector(frm), Vector(d))
    p, n = np.array(hit[0]), np.array(hit[1])
    n = n if n @ d < 0 else -n
    o = lathe('mark', (0, 0, 0), (0, 0, 1), [(-0.05, r), (0.008, r), (r * 0.22, r * 0.72), (r * 0.34, 0)], M.glowing(), seg)
    x = unit(A(*up) - (A(*up) @ n) * n)
    m = np.stack([x * stretch, np.cross(n, x), n], 1)
    set_co(o, get_mesh(o)[0] @ m.T + p)
    return o


def set_co(o, v):
    o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    o.data.update()


def eight_legs(name, size, *, body, belly, head, legs, fangs, palps, eyes, colour, marks, fur, budget, bristles, irises, iris2=(0.35, 0.02, 0.01), lids, lidup=20, slant=0.6, seed=3, legfur=0.7, shine=(), glowr=0.1):
    """legs: per leg (left side) hip, knee, ankle, foot and radii. eyes: (centre, radius, yaw, pitch), the first pair has lids."""
    rng = np.random.default_rng(seed)
    skin = M.vcol(0.8, 0.0, 40.0, 'skin')
    flip = A(1, -1, 1)
    sides = (('L', A(1, 1, 1)), ('R', flip))
    waist = A(*belly[0]) + A(belly[1][0] * 0.92, 0, -0.10)
    bones = {'body': (None, A(*body[0])), 'belly': ('body', waist)}
    b = Sculpt().ell(*body, k=0.1).ell(*head, k=0.10).ell(*belly, k=0.05)
    b.cap(A(*body[0]) - A(body[1][0] * 0.7, 0, 0), waist - A(0.12, 0, 0), 0.13, 0.13, 0.05)
    reach = {'body': [(A(*body[0]) - A(body[1][0] * 0.4, 0, 0), A(*head[0]), body[1][1] * 0.95)], 'belly': [(A(*belly[0]) - A(belly[1][0] * 0.3, 0, 0), A(*belly[0]) + A(belly[1][0] * 0.3, 0, 0), belly[1][1] * 1.0)]}
    segs = []  # (from, to, 0 thigh / 1 shin / 2 foot)
    for s, m in sides:
        for i, (h, k, a, f, r) in enumerate(legs):
            h, k, a, f = (A(*q) * m for q in (h, k, a, f))
            bones[f'thigh{s}{i}'], bones[f'shin{s}{i}'] = ('body', h), (f'thigh{s}{i}', k)
            b.cap(h, k, r * 1.05, r * 1.0, 0.05).cap(k, a, r * 1.0, r * 0.72, 0.02).cap(a, f + A(0, 0, r * 0.4), r * 0.66, r * 0.40, 0.02)
            reach[f'thigh{s}{i}'] = [(h + (k - h) * 0.12, k, r)]
            reach[f'shin{s}{i}'] = [(k, a, r * 0.86), (a, f, r * 0.5)]
            segs += [(h, k, 0), (k, a, 1), (a, f, 2)]
        for i, (pts, rad, at) in enumerate((fangs[0], palps)):
            n = ('fang', 'palp')[i] + s
            p = [A(*q) * m for q in pts]
            bones[n] = ('body', p[0])
            b.path(p, rad, 0.05)
            reach[n] = [(p[j], p[j + 1], (rad[j] + rad[j + 1]) / 2) for j in range(len(p) - 1)]
            if i:
                segs += [(p[j], p[j + 1], 3) for j in range(len(p) - 1)]
    pairs = [(A(*c) * m, r, yaw * m[1], pitch, j) for j, (c, r, yaw, pitch) in enumerate(eyes) for _, m in sides]
    for c, r, *_ in pairs:
        b.ell(c, (r * 1.02,) * 3, k=0.02, cut=True)
    c, r, yaw, _ = eyes[0]
    for _, m in sides:  # a scowling brow
        e = A(*c) * m
        b.cap(e + A(r * 0.9, -r * 0.9 * m[1], r * 0.72), e + A(-r * 0.4, r * 1.0 * m[1], r * 1.5), r * 0.36, r * 0.30, 0.04)
    obj = b.mesh('coat', 0.0205, skin)
    rig = Rig(bones, reach, 0.03)
    S0, S1 = np.array([q[0] for q in segs]), np.array([q[1] for q in segs])
    part = np.array([q[2] for q in segs])

    def limb(P):
        """Nearest stretch of leg: how far from its middle line, along it, and which."""
        ab = S1 - S0
        t = np.clip(((P[:, None] - S0) * ab).sum(-1) / (ab * ab).sum(-1), 0, 1)
        d = np.linalg.norm(P[:, None] - (S0 + t[..., None] * ab), axis=-1)
        j = d.argmin(1)
        i = np.arange(len(P))
        return d[i, j], t[i, j], j

    def trunk(P):
        return np.min([np.linalg.norm((P - A(*q[0])) / A(*q[1]), axis=1) for q in (body, belly, head)], 0)

    legness = lambda P: smooth(trunk(P), 1.12, 1.32)
    eye_d = lambda P: np.min([np.linalg.norm(P - q[0], axis=1) / q[1] for q in pairs], 0)

    def flow(P, N):
        _, _, j = limb(P)
        l = legness(P)[:, None]
        back = np.stack([-np.ones(len(P)), 0.25 * np.sign(P[:, 1]), 0.1 - 0.5 * (P[:, 2] < belly[0][2])], 1)
        return unit(back * (1 - l) + unit(S1 - S0)[j] * l)

    length = lambda P: fur * (1 - (1 - legfur) * legness(P)) * (0.45 + 0.55 * smooth(eye_d(P), 1.1, 2.6))
    high = lambda P: (0.008 + 0.085 * length(P)) * (0.1 + 0.9 * smooth(eye_d(P), 1.05, 1.9))
    coat = Coat(obj, rng, length, flow, high, aspect=0.40)
    coat.shape(obj, 0.45, lambda P: 0.008 * smooth(eye_d(P), 1.1, 2))
    thin(obj, budget)
    print(' ', coat.n, 'clumps', flush=True)

    def fur_(root, a, c, tone, base):
        _, t, j = limb(root)
        col = colour(root, tone, legness(root), part[j], t)
        deep = 0.44 + 0.56 * smooth(a, 0.02, 0.50)
        streak = (1 - 0.32 * smooth(np.abs(c), 0.62, 1.0) * smooth(a, 0.1, 0.5)) * (1 + 0.15 * np.sin(c * 11 + base * 7))
        k = (smooth(a, 0.60, 1.0) * (0.34 + 0.10 * tone).clip(0, 0.7) * (1 - 0.6 * np.abs(c)))[:, None]
        return np.clip(col * (deep * streak)[:, None] * (1 - k) + np.clip(col * 1.6 + 0.03, 0, 1) * k, 0, 1)

    extra = {}

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'coat':
            _, a, c, j = coat.at(P, N)
            col = marks(P, N, fur_(coat.P[j], a, c, coat.tone[j], coat.phase[j]))
            col = mix(col, (0.010, 0.006, 0.006), 0.92 * smooth(eye_d(P), 1.45, 1.10))
            return col, relief(lambda p, q: coat.at(p, q)[0], tx), 0.90
        if o['paint'] == 'lid':
            return np.tile(A(*lids), (len(P), 1)) * (0.8 + 0.3 * fbm(P, 30, 2, 3))[:, None], None, 0.6
        a, i, c = tx['extra'][0].T
        roots, tones = extra[o.name]
        i = np.clip(np.round(i).astype(int), 0, len(roots) - 1)
        return fur_(roots[i], 0.25 + 0.65 * a, c * 0.8, tones[i], tones[i]), None, 0.92

    obj['paint'], obj['detail'] = 'coat', 1.0
    items = [(obj, rig.weights(get_mesh(obj)[0]))]
    for where, n, gap, L, W, lift in bristles:
        P, N = spots(obj, rng, n, lambda P, N: where(P, N, legness(P)), gap)
        o = lock(P, N, flow(P, N), L * rng.uniform(0.75, 1.3, len(P)), np.full(len(P), W), rng, lift=lift, curl=0.25, seg=2, ring=3)
        o.data.materials.append(skin)
        o['paint'] = 'lock'
        extra[o.name] = (P, rng.normal(0.4, 0.8, len(P)))
        items.append((o, rig.weights(P)[get_attr(o.data, 'lock')[:, 1].astype(int)]))
    solid = lambda o, bone: items.append((o, rig.rigid(len(get_mesh(o)[0]), bone)))
    for c, r, yaw, pitch, j in pairs:
        solid(eye(c, r, yaw, pitch, M.eye(irises) if j == 0 else M.eye(iris2)), 'body')
    for s, m in sides:
        c, r, yaw, _ = eyes[0]
        l = lid(A(*c) * m, r * 1.10, yaw, lidup, slant, m[1])
        l.data.materials.append(skin)
        l['paint'] = 'lid'
        solid(l, 'body')
        pts, w = fangs[1]
        solid(tube('fangtip', [A(*q) * m for q in pts], w, M.horn(*IVORY), 8, taper=[1.1, 0.8, 0.08], up=(1, 0, 0)), 'fang' + s)
    tree = bvh([obj])
    for f, t, r, st in shine:
        solid(gem(tree, f, t, r, st, seg=6), 'belly')
    finish(name, items, rig, painter, size)


def leg(a, hip, out, up, low, r, z=0.60, at=0.30):
    """One leg from its angle (degrees from straight sideways, forward positive)."""
    d = A(math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
    c = A(at, 0, 0)
    return (c + d * hip + A(0, 0, z), c + d * (hip + out * 0.42) + A(0, 0, up), c + d * (hip + out * 0.86) + A(0, 0, low), c + d * (hip + out) + A(0, 0, 0.02), r)


def spider(size=1024):
    """The caves' ambusher: charcoal velvet, burning orange knees and a red-hot warning down its back."""
    hot, dark = A(0.72, 0.17, 0.012), A(0.020, 0.013, 0.015)

    def colour(P, tone, l, part, t):
        c = ramp(0.46 + 0.36 * fbm(P, 2.4, 2, 9) + 0.12 * tone, (0.012, 0.008, 0.010), (0.045, 0.026, 0.028), (0.110, 0.060, 0.052))
        knee = np.maximum((part == 0) * smooth(t, 0.66, 0.82), (part == 1) * smooth(t, 0.26, 0.12))
        band = (part == 1) * smooth(np.abs(t - 0.86), 0.13, 0.07) + (part == 3) * smooth(t, 0.55, 0.8)
        c = mix(c, hot * (0.85 + 0.12 * tone)[:, None], l * np.clip(np.maximum(knee, band), 0, 1) * 0.95)
        c = mix(c, (0.26, 0.10, 0.030), (1 - l) * smooth(P[:, 0], 0.62, 0.74) * smooth(P[:, 2], 0.60, 0.72) * 0.55)
        side = np.abs(P[:, 1])
        chevron = smooth(np.sin((P[:, 0] + 0.75 * side) * 17), 0.45, 0.75) * (P[:, 0] < -0.25) * smooth(side, 0.10, 0.18) * smooth(P[:, 2], 0.72, 0.90)
        return mix(c, (0.34, 0.075, 0.015), (1 - l) * chevron * 0.8)

    eight_legs('spider', size, body=((0.30, 0, 0.62), (0.45, 0.38, 0.25)), head=((0.66, 0, 0.68), (0.27, 0.31, 0.24)), belly=((-0.66, 0, 0.84), (0.66, 0.56, 0.50)),
               legs=[leg(56, 0.34, 1.75, 1.30, 0.42, 0.112), leg(20, 0.36, 1.55, 1.22, 0.42, 0.108), leg(-16, 0.36, 1.50, 1.18, 0.42, 0.108), leg(-52, 0.36, 1.85, 1.28, 0.42, 0.112)],
               fangs=(([(0.76, 0.13, 0.62), (0.93, 0.145, 0.44)], [0.135, 0.105], 0), ([(0.95, 0.145, 0.42), (1.04, 0.13, 0.27), (0.95, 0.09, 0.13)], 0.052)),
               palps=([(0.70, 0.27, 0.55), (1.02, 0.46, 0.66), (1.20, 0.36, 0.30), (1.26, 0.32, 0.18)], [0.075, 0.070, 0.062, 0.045], 0),
               eyes=[((0.85, 0.135, 0.76), 0.098, 0.30, -0.10), ((0.76, 0.265, 0.77), 0.058, 0.85, -0.15), ((0.74, 0.10, 0.895), 0.044, 0.35, -0.75), ((0.63, 0.235, 0.89), 0.040, 1.0, -0.65)],
               irises=(1.0, 0.42, 0.02), lids=(0.050, 0.024, 0.024), colour=colour, marks=lambda P, N, c: c, fur=0.17, budget=9500, slant=0.62, lidup=16,
               bristles=[(lambda P, N, l: (1 - l) * (P[:, 0] < -0.3) * (N[:, 2] > -0.3), 150, 0.085, 0.20, 0.050, 0.75), (lambda P, N, l: l * (P[:, 2] > 0.30), 260, 0.075, 0.125, 0.040, 0.70)],
               shine=[((x, 0, 3), (x, 0, 0), r, 1.7) for x, r in ((-0.34, 0.095), (-0.62, 0.145), (-0.93, 0.095))])


def skitter(size=512):
    """A jumping spider: small, square-faced, all eyes, and hopping mad."""
    teal = A(0.012, 0.34, 0.30)

    def colour(P, tone, l, part, t):
        c = ramp(0.50 + 0.36 * fbm(P, 3.0, 2, 9) + 0.12 * tone, (0.060, 0.022, 0.008), (0.20, 0.080, 0.022), (0.42, 0.19, 0.055))
        c = mix(c, (0.62, 0.40, 0.13), l * (np.sin(t * 9 + part) > 0.55) * 0.75)
        c = mix(c, (0.72, 0.58, 0.34), (1 - l) * smooth(np.abs(np.abs(P[:, 1]) - 0.20), 0.07, 0.04) * (P[:, 0] < 0.1) * smooth(P[:, 2], 0.60, 0.72))
        c = mix(c, (0.030, 0.016, 0.012), (1 - l) * smooth(np.abs(P[:, 1]), 0.10, 0.06) * (P[:, 0] < -0.1) * smooth(P[:, 2], 0.60, 0.72))
        return mix(c, teal * (0.9 + 0.2 * tone)[:, None], l * np.maximum(part == 3, (part == 2) + (part == 1) * smooth(t, 0.55, 0.75)) * 0.9)

    def marks(P, N, c):
        return mix(c, teal, 0.9 * smooth(P[:, 0], 0.90, 0.98) * smooth(P[:, 2], 0.46, 0.38))
    eight_legs('skitter', size, body=((0.32, 0, 0.56), (0.50, 0.44, 0.32)), head=((0.62, 0, 0.62), (0.34, 0.45, 0.33)), belly=((-0.52, 0, 0.62), (0.55, 0.44, 0.40)),
               legs=[leg(58, 0.42, 0.98, 0.82, 0.32, 0.128, 0.46), leg(20, 0.42, 0.80, 0.74, 0.30, 0.105, 0.46), leg(-18, 0.42, 0.80, 0.74, 0.30, 0.105, 0.46), leg(-52, 0.42, 1.0, 0.80, 0.30, 0.112, 0.46)],
               fangs=(([(0.80, 0.14, 0.42), (0.94, 0.15, 0.24)], [0.145, 0.105], 0), ([(0.95, 0.15, 0.22), (1.0, 0.13, 0.13), (0.94, 0.09, 0.06)], 0.045)),
               palps=([(0.80, 0.30, 0.40), (1.06, 0.38, 0.40), (1.14, 0.30, 0.16)], [0.085, 0.085, 0.075], 0),
               eyes=[((0.86, 0.165, 0.68), 0.170, 0.16, -0.06), ((0.76, 0.385, 0.74), 0.085, 0.60, -0.12), ((0.42, 0.36, 0.86), 0.060, 1.1, -0.6)],
               irises=(0.03, 0.72, 0.42), iris2=(0.02, 0.30, 0.18), lids=(0.20, 0.115, 0.055), colour=colour, marks=marks, fur=0.17, budget=5200, slant=0.50, lidup=26, legfur=0.75,
               bristles=[(lambda P, N, l: (1 - l) * (N[:, 2] > 0.1) * (np.linalg.norm(P - A(0.86, 0, 0.68), axis=1) > 0.42), 90, 0.09, 0.19, 0.055, 0.80), (lambda P, N, l: l * (P[:, 2] > 0.22), 90, 0.10, 0.14, 0.050, 0.70)],
               shine=[((x, 0, 3), (x, 0, 0), 0.075, 1.3) for x in (-0.42, -0.72)])


def centipede(size=1024):
    """Three pieces the game strings together: a head, any number of middles ('seg'), and a tail. Those two are parked far below
    while the shadows are baked; their root bones bring them up again."""
    skin = M.vcol(0.8, 0.0, 40.0, 'skin')
    rng = np.random.default_rng(5)
    flip = A(1, -1, 1)
    sides = (('L', A(1, 1, 1)), ('R', flip))
    PARK = {'head': A(0, 0, 0), 'seg': A(0, 0, -6), 'tail': A(0, 0, -12)}
    rust, amber = A(0.20, 0.018, 0.010), A(0.82, 0.27, 0.018)
    bones, reach, items, plates = {}, {}, [], []

    def tergite(b, x, w, ln, h=0.46, thick=0.24):
        """A back plate: its rear edge rides up over the next one."""
        b.ell((x, 0, h), (ln, w, thick), rot=(0, 0.10, 0), k=0.035)
        b.ell((x - ln * 0.62, 0, h + 0.075), (ln * 0.34, w * 0.94, thick * 0.80), rot=(0, 0.10, 0), k=0.045)

    def legs(b, part, tag, x, w, sweep, ln=0.80):
        for s, m in sides:
            n = f'{tag}{s}'
            h, k, a, f = (A(*q) * m for q in ((x, w * 0.72, 0.36), (x + sweep * 0.35, w + ln * 0.36, 0.60), (x + sweep * 0.8, w + ln * 0.80, 0.24), (x + sweep, w + ln, 0.02)))
            bones[n] = (part, h + PARK[part])
            b.path([h, k, a, f], [0.090, 0.082, 0.056, 0.022], 0.035)
            reach[n] = [(h * 0.8 + k * 0.2 + PARK[part], k + PARK[part], 0.085), (k + PARK[part], a + PARK[part], 0.07), (a + PARK[part], f + PARK[part], 0.04)]

    def build(part, fn, budget, marks):
        b = Sculpt()
        fn(b)
        o = b.mesh('shell', 0.019, skin)
        thin(o, budget)
        tree = bvh([o])
        lights = [gem(tree, (x, y * 3, 1.4), (x, y * 0.55, 0.44), r, 1.5, seg=6) for x, y, r in marks]
        for q in (o, *lights):
            set_co(q, get_mesh(q)[0] + PARK[part])
            if part != 'head':
                q['mesh'] = {'seg': 'segment', 'tail': 'hindmost'}[part]
        o['paint'], o['detail'] = 'shell', 1.0
        items.append((o, None, part))
        items.extend((q, part, part) for q in lights)
        return o

    for p in PARK:
        bones[p] = (None if p != 'head' else None, PARK[p])
    # --- head: shield, first plate, venom claws, feelers ---
    def head(b):
        b.ell((0.46, 0, 0.50), (0.42, 0.42, 0.23), k=0.03)
        tergite(b, -0.14, 0.47, 0.36)
        b.ell((0.1, 0, 0.34), (0.55, 0.34, 0.18), k=0.06)
        legs(b, 'head', 'h', -0.14, 0.44, -0.10, 0.70)
        for s, m in sides:
            q = [A(*v) * m for v in ((0.26, 0.34, 0.34), (0.66, 0.56, 0.30), (0.98, 0.36, 0.25))]
            b.path(q, [0.16, 0.145, 0.085], 0.05)
            bones['claw' + s] = ('head', q[0])
            reach['claw' + s] = [(q[0] * 0.7 + q[1] * 0.3, q[1], 0.15), (q[1], q[2], 0.11)]
            q = [A(*v) * m for v in ((0.74, 0.17, 0.60), (1.12, 0.40, 0.98), (1.58, 0.66, 0.98), (1.98, 0.86, 0.66))]
            b.path(q, [0.060, 0.050, 0.040, 0.022], 0.03)
            bones['feel' + s], bones['tip' + s] = ('head', q[0]), ('feel' + s, q[1])
            reach['feel' + s] = [(q[0], q[1], 0.05)]
            reach['tip' + s] = [(q[1], q[2], 0.045), (q[2], q[3], 0.03)]
            e = A(0.66, 0.255, 0.635) * m
            b.ell(e, (0.110,) * 3, k=0.02, cut=True)
            b.cap(e + A(0.09, -0.09 * m[1], 0.075), e + A(-0.05, 0.10 * m[1], 0.16), 0.042, 0.036, 0.04)
    reach['head'] = [(A(-0.3, 0, 0.45), A(0.55, 0, 0.50), 0.36)]
    build('head', head, 5200, [(-0.12, 1, 0.055), (-0.12, -1, 0.055)])

    def seg(b):
        for x in (0.32, -0.30):
            tergite(b, x, 0.49, 0.37)
        b.ell((0, 0, 0.34), (0.62, 0.36, 0.18), k=0.06)
        legs(b, 'seg', 'a', 0.32, 0.45, 0.02)
        legs(b, 'seg', 'b', -0.30, 0.45, -0.10)
    reach['seg'] = [(A(-0.45, 0, 0.45) + PARK['seg'], A(0.45, 0, 0.45) + PARK['seg'], 0.40)]
    build('seg', seg, 3400, [(x, y, 0.055) for x in (0.32, -0.30) for y in (1, -1)])

    def tail(b):
        tergite(b, 0.32, 0.46, 0.36)
        b.ell((-0.14, 0, 0.45), (0.36, 0.34, 0.20), k=0.035)
        b.ell((0.1, 0, 0.34), (0.50, 0.32, 0.17), k=0.06)
        legs(b, 'tail', 'c', 0.32, 0.42, -0.12)
        for s, m in sides:  # the last pair trails behind like a fork
            q = [A(*v) * m for v in ((-0.34, 0.17, 0.42), (-0.72, 0.36, 0.60), (-1.12, 0.50, 0.42), (-1.50, 0.52, 0.10))]
            b.path(q, [0.085, 0.080, 0.062, 0.022], 0.035)
            bones['fork' + s] = ('tail', q[0] + PARK['tail'])
            reach['fork' + s] = [(q[i] + PARK['tail'], q[i + 1] + PARK['tail'], 0.065) for i in range(3)]
    reach['tail'] = [(A(-0.25, 0, 0.45) + PARK['tail'], A(0.45, 0, 0.45) + PARK['tail'], 0.36)]
    build('tail', tail, 3400, [(0.32, 1, 0.055), (0.32, -1, 0.055)])

    rig = Rig(bones, reach, 0.022)
    own = {'head': [n for n in reach if n == 'head' or n[:4] in ('claw', 'feel') or n[:3] == 'tip' or n in ('hL', 'hR')], 'seg': ['seg', 'aL', 'aR', 'bL', 'bR'], 'tail': ['tail', 'cL', 'cR', 'forkL', 'forkR']}
    out = [(o, rig.weights(get_mesh(o)[0], own[part]) if w is None else rig.rigid(len(get_mesh(o)[0]), w)) for o, w, part in items]
    for s, m in sides:
        o = eye(A(0.66, 0.255, 0.635) * m, 0.106, 0.55 * m[1], -0.25, M.eye((1.0, 0.55, 0.03)))
        out.append((o, rig.rigid(len(get_mesh(o)[0]), 'head')))
        l = lid(A(0.66, 0.255, 0.635) * m, 0.117, 0.55, 14, 0.70, m[1])
        l.data.materials.append(skin)
        l['paint'] = 'lid'
        out.append((l, rig.rigid(len(get_mesh(l)[0]), 'head')))
        o = tube('claw', [A(*q) * m for q in ((0.93, 0.40, 0.25), (1.16, 0.24, 0.23), (1.22, 0.05, 0.20))], 0.078, M.horn((0.10, 0.03, 0.02), (0.02, 0.008, 0.006), 0, 0.9, 1.3), 9, taper=[1.05, 0.72, 0.06], up=(0, 0, 1))
        out.append((o, rig.rigid(len(get_mesh(o)[0]), 'claw' + s)))

    centres = {'head': (-0.14,), 'seg': (0.32, -0.30), 'tail': (0.32,)}

    def local(P):
        """Back to where each piece was modelled, and which piece it is."""
        k = np.clip(np.round(-(P[:, 2] - 0.5) / 6), 0, 2)
        return P + A(0, 0, 6) * k[:, None], k

    def high(P, N):
        q, k = local(P)
        up = smooth(N[:, 2], 0.05, 0.45) * (np.abs(q[:, 1]) < 0.50)
        groove = -0.010 * smooth(np.abs(np.abs(q[:, 1]) - 0.17), 0.028, 0.004) * up
        return groove + 0.0035 * np.sin(q[:, 0] * 46 + 2.0 * np.sin(q[:, 1] * 6)) * up + 0.0035 * fbm(q, 11, 2, 3)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(A(0.10, 0.010, 0.008), (len(P), 1)), None, 0.4
        q, k = local(P)
        side = np.abs(q[:, 1])
        n = fbm(q, 2.2, 3, 4)
        c = ramp(0.45 + 0.6 * n, (0.060, 0.007, 0.006), tuple(rust), (0.36, 0.045, 0.014))
        edge = np.zeros(len(P))
        for i, part in enumerate(PARK):  # the rear rim of every plate glows amber
            for x in centres[part]:
                edge = np.maximum(edge, (k == i) * smooth(np.abs(q[:, 0] - (x - 0.40 + 0.10 * side)), 0.085, 0.035) * smooth(q[:, 2], 0.42, 0.52) * (side < 0.50))
        c = mix(c, amber * 0.9, 0.85 * edge)
        c = mix(c, (0.46, 0.055, 0.012), (k == 0) * smooth(q[:, 0], 0.18, 0.34) * (side < 0.42) * smooth(q[:, 2], 0.42, 0.52) * 0.8)  # a brighter head
        c = mix(c, (0.40, 0.21, 0.09), smooth(N[:, 2], -0.1, -0.6) * (side < 0.42))
        limb = np.maximum(smooth(side, 0.50, 0.56), np.maximum((k == 2) * smooth(q[:, 0], -0.42, -0.50), (k == 0) * smooth(q[:, 0], 0.86, 0.92)))
        c = mix(c, amber * (0.9 + 0.35 * n)[:, None], limb)
        c = mix(c, (0.030, 0.008, 0.006), limb * smooth(q[:, 2], 0.24, 0.06) * (k * 0 + 1) * ((k != 0) | (q[:, 0] < 0.2)))
        c = mix(c, (0.05, 0.010, 0.008), limb * (k == 0) * (q[:, 0] > 0.72) * smooth(q[:, 0], 1.5, 1.9))
        c = mix(c, (0.012, 0.005, 0.005), 0.9 * (k == 0) * smooth(np.linalg.norm(q * A(1, 0, 1) + side[:, None] * A(0, 1, 0) - A(0.66, 0.255, 0.635), axis=1), 0.155, 0.118))
        return np.clip(c, 0, 1), relief(high, tx, limit=0.8), 0.30 + 0.12 * np.clip(n + 0.5, 0, 1)
    finish('centipede', out, rig, painter, size)


def beetle(size=1024):
    """The Bombardier Beetle. Bones: body, belly (the end with the nozzles), wingL/R (the cases on its back), thigh/shin L or R 0-2, fang and palp (feelers) L/R."""
    orange, blue, dark = A(0.72, 0.190, 0.018), A(0.010, 0.050, 0.120), A(0.030, 0.014, 0.012)
    b = Sculpt()
    b.ell((0.36, 0, 0.54), (0.30, 0.46, 0.29), k=0.05).ell((0.78, 0, 0.52), (0.28, 0.32, 0.235), k=0.05).ell((-0.02, 0, 0.46), (0.40, 0.44, 0.22), k=0.10)
    for y in (1, -1):
        b.cap((0.18, 0.44 * y, 0.52), (0.54, 0.38 * y, 0.54), 0.060, 0.060, 0.04)  # the collar's rims
    bones = {'body': (None, A(0.05, 0, 0.48)), 'belly': ('body', A(-0.10, 0, 0.46))}
    reach = {'body': [(A(-0.05, 0, 0.48), A(0.80, 0, 0.50), 0.34)]}
    for s, m in (('L', A(1, 1, 1)), ('R', A(1, -1, 1))):
        for i, (a, out) in enumerate(((46, 0.82), (-6, 0.86), (-48, 1.02))):
            d = A(math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
            x0 = 0.38 - i * 0.24
            h, k, f = (A(x0, 0, 0) + d * 0.34 + A(0, 0, 0.42)) * m, (A(x0, 0, 0) + d * (0.34 + out * 0.42) + A(0, 0, 0.62)) * m, (A(x0, 0, 0) + d * (0.34 + out) + A(0, 0, 0.02)) * m
            q = k * 0.36 + f * 0.64 + A(0, 0, 0.05)
            bones[f'thigh{s}{i}'], bones[f'shin{s}{i}'] = ('body', h), (f'thigh{s}{i}', k)
            b.cap(h, k, 0.092, 0.075, 0.04).cap(k, q, 0.066, 0.046, 0.02).cap(q, f + A(0, 0, 0.02), 0.042, 0.032, 0.02)
            reach[f'thigh{s}{i}'] = [(h * 0.8 + k * 0.2, k, 0.08)]
            reach[f'shin{s}{i}'] = [(k, q, 0.055), (q, f, 0.035)]
        q = [A(*v) * m for v in ((0.94, 0.17, 0.44), (1.16, 0.20, 0.42), (1.30, 0.08, 0.41))]
        bones['fang' + s] = ('body', q[0])
        b.path(q, [0.075, 0.058, 0.018], 0.03)
        reach['fang' + s] = [(q[0], q[2], 0.06)]
        q = [A(*v) * m for v in ((0.88, 0.20, 0.60), (1.10, 0.38, 0.80), (1.40, 0.62, 0.86), (1.68, 0.84, 0.78))]
        bones['palp' + s] = ('body', q[0])
        b.path(q, [0.046, 0.040, 0.036, 0.028], 0.03)
        for t in (0.35, 0.55, 0.75, 0.95):
            j = min(2, int(t * 3))
            b.ell(q[j] + (q[j + 1] - q[j]) * (t * 3 - j), (0.050,) * 3, k=0.02)
        reach['palp' + s] = [(q[0], q[1], 0.045), (q[1], q[2], 0.045), (q[2], q[3], 0.045)]
        e = A(0.90, 0.255, 0.640) * m
        b.ell(e, (0.108,) * 3, k=0.02, cut=True).cap(e + A(0.09, -0.08 * m[1], 0.08), e + A(-0.06, 0.09 * m[1], 0.14), 0.036, 0.030, 0.04)
    body = b.mesh('coat', 0.0205, M.vcol(0.8, 0.0, 40.0, 'shell'))
    thin(body, 6000)
    bb = Sculpt()
    for i in range(5):  # rings, each a little out of the one before
        x = -0.30 - 0.20 * i
        bb.ell((x, 0, 0.46), (0.185, 0.450 - 0.017 * (i - 1) ** 2, 0.275 - 0.012 * i), k=0.03)
    bb.ell((-1.27, 0, 0.45), (0.13, 0.165, 0.135), k=0.04)
    for y in (1, -1):
        bb.cap((-1.30, 0.075 * y, 0.46), (-1.47, 0.105 * y, 0.475), 0.072, 0.060, 0.03).ell((-1.50, 0.110 * y, 0.478), (0.05, 0.036, 0.036), k=0.01, cut=True)
    belly = bb.mesh('belly', 0.021, M.vcol(0.8, 0.0, 40.0, 'shell'))
    thin(belly, 1500)
    items = []
    rig = None
    cases = []
    for s, m in (('L', A(1, 1, 1)), ('R', A(1, -1, 1))):
        bones['wing' + s] = ('body', A(0.10, 0.17, 0.66) * m)
        w = Sculpt().ell(A(-0.48, 0.250, 0.525) * m, (0.730, 0.325, 0.390), k=0.02).ell(A(-0.48, 0.250, 0.440) * m, (0.85, 0.40, 0.255), k=0.02, cut=True)
        for i in range(5):  # furrows
            y = 0.055 + 0.100 * i
            w.cap(A(0.10, y, 0.86 - 1.0 * (y - 0.22) ** 2) * m, A(-0.48, y, 0.915 - 1.0 * (y - 0.22) ** 2) * m, 0.0115, 0.0115, 0.018, cut=True).cap(A(-0.48, y, 0.915 - 1.0 * (y - 0.22) ** 2) * m, A(-1.10, y, 0.85 - 1.0 * (y - 0.22) ** 2) * m, 0.0115, 0.0115, 0.018, cut=True)
        o = w.mesh('case', 0.019, M.vcol(0.8, 0.0, 40.0, 'shell'))
        thin(o, 1500)
        cases.append((o, 'wing' + s))
    rig = Rig(bones, reach, 0.024)
    body['paint'] = belly['paint'] = 'hide'
    items.append((body, rig.weights(get_mesh(body)[0])))
    items.append((belly, rig.rigid(len(get_mesh(belly)[0]), 'belly')))
    for o, bone in cases:
        o['paint'], o['detail'] = 'case', 1.3
        items.append((o, rig.rigid(len(get_mesh(o)[0]), bone)))
    for m in (A(1, 1, 1), A(1, -1, 1)):
        c = A(0.90, 0.255, 0.640) * m
        o = eye(c, 0.105, 0.62 * m[1], -0.2, M.eye((1.0, 0.42, 0.02)))
        items.append((o, rig.rigid(len(get_mesh(o)[0]), 'body')))
        l = lid(c, 0.118, 0.62, 16, 0.6, m[1])
        l.data.materials.append(M.vcol(0.8, 0.0, 40.0, 'shell'))
        l['paint'] = 'lid'
        items.append((l, rig.rigid(len(get_mesh(l)[0]), 'body')))
        g = lathe('mark', A(-1.49, 0.108, 0.478) * m, (-1, 0, 0), [(-0.05, 0.05), (0.0, 0.05), (0.02, 0.03), (0.028, 0)], M.glowing(), 8)
        items.append((g, rig.rigid(len(get_mesh(g)[0]), 'belly')))
    tree = bvh([belly])
    for x in (-0.42, -0.62, -0.82, -1.02):  # its boiler shows between the rings, once the cases are up
        g = gem(tree, (x, 0, 1.4), (x, 0, 0.4), 0.075, 1.0)
        items.append((g, rig.rigid(len(get_mesh(g)[0]), 'belly')))

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        n = fbm(P, 3.0, 3, 4)
        if o['paint'] == 'lid':
            return np.tile(orange * 0.7, (len(P), 1)), None, 0.3
        if o['paint'] == 'case':
            under = smooth(N[:, 2], 0.0, -0.4)
            c = ramp(0.45 + 0.5 * n + 0.35 * N[:, 0], (0.008, 0.030, 0.090), (0.014, 0.075, 0.150), (0.030, 0.200, 0.190))  # blue going green, as beetles do
            y = np.abs(P[:, 1])
            c = mix(c, orange * 1.1, smooth(np.hypot((P[:, 0] + 0.10) / 1.1, (y - 0.31) / 1.1), 0.175, 0.155))
            c = mix(c, orange * 1.1, smooth(np.hypot((P[:, 0] + 0.86) / 1.0, (y - 0.24) / 1.3), 0.155, 0.135))
            c = mix(c, dark, under)
            return np.clip(c, 0, 1), relief(lambda p, q: 0.003 * fbm(p, 20, 2, 3), tx, 0.004, 0.6), 0.17
        c = ramp(0.45 + 0.5 * n, tuple(orange * 0.55), tuple(orange), tuple(orange * 1.35))
        side = np.abs(P[:, 1])
        c = mix(c, dark, smooth(side, 0.50, 0.56) * (1 - smooth(np.abs(P[:, 2] - 0.30), 0.075, 0.055)) * 0.95)  # black legs with one bright band
        c = mix(c, blue * 0.8, smooth(np.hypot((P[:, 0] - 0.36) / 0.9, side - 0.23), 0.17, 0.15) * smooth(N[:, 2], 0.0, 0.3))  # two dark marks on the collar
        c = mix(c, dark, smooth(P[:, 0], 1.14, 1.26) * (P[:, 2] < 0.55))
        c = mix(c, dark, smooth(np.abs(P[:, 1]), 0.05, 0.03) * smooth(N[:, 2], 0.4, 0.7) * (P[:, 0] > 0.1) * 0.8)
        if o.name.startswith('belly'):
            c = mix(c, dark, smooth(np.abs(((P[:, 0] + 0.30) / 0.20 + 0.5) % 1 - 0.5), 0.30, 0.44) * 0.85)
            c = mix(c, dark, smooth(P[:, 0], -1.30, -1.42))
        ed = np.linalg.norm(P * A(1, 0, 1) + side[:, None] * A(0, 1, 0) - A(0.90, 0.255, 0.640), axis=1)
        c = mix(c, (0.008, 0.004, 0.004), 0.9 * smooth(ed, 0.155, 0.116))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.006 * fbm(p, 9, 3, 3) + 0.005 * smooth(vnoise(p, 19, 6), 0.45, 0.75), tx, 0.004, 0.8), 0.28
    finish('beetle', items, rig, painter, size)


def wasp(size=1024):
    """Hovers; its feet dangle. Bones: body, head, belly, b1, b2 and sting (the end that bends under), wingL/R, leg L or R 0-2, palp (feelers) L/R.
    The wings are a mesh of their own, 'wings', so the game can make them see-through."""
    gold, black = A(0.90, 0.46, 0.015), A(0.022, 0.014, 0.012)
    b = Sculpt()
    b.ell((0.10, 0, 1.00), (0.36, 0.30, 0.31), k=0.04).ell((0.20, 0, 1.13), (0.23, 0.22, 0.20), k=0.06).ell((-0.20, 0, 1.03), (0.16, 0.17, 0.17), k=0.05)
    bones = {'body': (None, A(0.05, 0, 1.00)), 'head': ('body', A(0.44, 0, 1.02)), 'belly': ('body', A(-0.32, 0, 1.03))}
    reach = {'body': [(A(-0.18, 0, 1.03), A(0.20, 0, 1.02), 0.29)]}
    b.ell((0.66, 0, 1.00), (0.235, 0.335, 0.300), k=0.03).ell((0.80, 0, 0.86), (0.14, 0.18, 0.15), k=0.06)
    b.cap((0.35, 0, 1.02), (0.52, 0, 1.01), 0.12, 0.12, 0.04)
    reach['head'] = [(A(0.56, 0, 1.0), A(0.78, 0, 0.96), 0.27)]
    # The waist, then six rings of belly hanging down and under.
    spine = [A(*q) for q in ((-0.32, 0, 1.03), (-0.56, 0, 1.03), (-0.90, 0, 0.93), (-1.22, 0, 0.72), (-1.42, 0, 0.44))]
    b.cap(spine[0] + A(0.08, 0, 0), spine[1] + A(0.10, 0, 0), 0.080, 0.075, 0.04)
    ring = lambda t: (1 - t % 1) * spine[1 + int(t)] + (t % 1) * spine[min(4, 2 + int(t))]
    for i in range(7):
        t = 0.10 + i * 0.43
        c, d = ring(min(2.95, t)), unit(ring(min(2.95, t + 0.1)) - ring(max(0, t - 0.1)))
        r = (0.23, 0.315, 0.335, 0.315, 0.265, 0.195, 0.115)[i]
        b.ell(tuple(c), (0.175, r, r), rot=(0, math.atan2(d[2], -d[0]), 0), k=0.030)
    par = 'body'
    for i, n in enumerate(('belly', 'b1', 'b2')):
        bones[n] = (par, spine[[0, 2, 3][i]])
        par = n
    reach['belly'] = [(spine[0] - A(0.02, 0, 0), spine[1], 0.09), (spine[1], spine[2], 0.30)]
    reach['b1'] = [(spine[2] - A(0.06, 0, 0.04), spine[3], 0.28)]
    reach['b2'] = [(spine[3] - A(0.05, 0, 0.06), spine[4], 0.17)]
    bones['sting'] = ('b2', spine[4])
    er, eyeat = 0.165, A(0.735, 0.215, 1.045)
    for s, m in (('L', A(1, 1, 1)), ('R', A(1, -1, 1))):
        e = eyeat * m
        b.ell(e, (er * 1.02,) * 3, k=0.02, cut=True)
        b.cap(e + A(0.13, -0.13 * m[1], 0.10), e + A(-0.06, 0.12 * m[1], 0.20), 0.045, 0.038, 0.04)
        q = [A(*v) * m for v in ((0.82, 0.075, 1.17), (0.98, 0.14, 1.40), (1.26, 0.24, 1.44), (1.48, 0.34, 1.30))]
        bones['palp' + s] = ('head', q[0])
        b.path(q, [0.045, 0.036, 0.040, 0.030], 0.03)
        reach['palp' + s] = [(q[0] + A(0.02, 0, 0.05), q[1], 0.04), (q[1], q[2], 0.04), (q[2], q[3], 0.04)]
        q = [A(*v) * m for v in ((0.86, 0.13, 0.82), (1.00, 0.16, 0.74), (1.06, 0.05, 0.68))]
        bones['fang' + s] = ('head', q[0])
        b.path(q, [0.080, 0.062, 0.020], 0.03)
        reach['fang' + s] = [(q[0], q[2], 0.06)]
        for i, (x, out, back) in enumerate(((0.28, 0.40, 0.30), (0.08, 0.46, 0.0), (-0.12, 0.40, -0.42))):
            h = A(x, 0.16, 0.80) * m
            k = A(x + back * 0.45, 0.16 + out, 0.74) * m
            f = A(x + back * 0.9, 0.10 + out, 0.36) * m
            t = A(x + back * 0.9 - 0.12, 0.06 + out * 0.8, 0.10) * m
            bones[f'leg{s}{i}'], bones[f'foot{s}{i}'] = ('body', h), (f'leg{s}{i}', k)
            b.cap(h, k, 0.062, 0.058, 0.04).cap(k, f, 0.052, 0.036, 0.02).cap(f, t, 0.030, 0.020, 0.02)
            reach[f'leg{s}{i}'] = [(h * 0.7 + k * 0.3, k, 0.06)]
            reach[f'foot{s}{i}'] = [(k, f, 0.045), (f, t, 0.03)]
        bones['wing' + s] = ('body', A(0.10, 0.20, 1.27) * m)
    body = b.mesh('coat', 0.0205, M.vcol(0.8, 0.0, 40.0, 'shell'))
    thin(body, 7600)
    rig = Rig(bones, reach, 0.022)
    body['paint'] = 'hide'
    items = [(body, rig.weights(get_mesh(body)[0]))]
    solid = lambda o, bone: items.append((o, rig.rigid(len(get_mesh(o)[0]), bone)))
    # Down on its collar.
    rng = np.random.default_rng(4)
    P, N = spots(body, rng, 90, lambda P, N: (P[:, 0] > -0.18) * (P[:, 0] < 0.46) * (P[:, 2] > 1.02) * (np.abs(P[:, 1]) < 0.34), 0.055)
    o = lock(P, N, np.tile(A(-1, 0, 0.1), (len(P), 1)), 0.13 * rng.uniform(0.8, 1.25, len(P)), np.full(len(P), 0.060), rng, lift=0.75, curl=0.25, seg=2, ring=3)
    o.data.materials.append(M.vcol(0.8, 0.0, 40.0, 'shell'))
    o['paint'] = 'lock'
    solid(o, 'body')
    for s, m in (('L', A(1, 1, 1)), ('R', A(1, -1, 1))):
        solid(eye(eyeat * m, er, 0.62 * m[1], -0.08, M.eye((0.95, 0.10, 0.02))), 'head')
        l = lid(eyeat * m, er * 1.11, 0.62, 18, 0.62, m[1])
        l.data.materials.append(M.vcol(0.8, 0.0, 40.0, 'shell'))
        l['paint'] = 'lid'
        solid(l, 'head')
        root = A(0.10, 0.20, 1.27)
        V, F = [], []
        for fore in (1, 0):  # both wings of a side in one piece
            L, W, turn, z = (1.42, 0.46, 0.55, 0.0) if fore else (0.98, 0.36, 0.98, -0.03)
            nu, nv, k0 = 12, 4, len(V)
            for i in range(nu + 1):
                t = i / nu
                half = W * 0.5 * (math.sin(math.pi * min(1, 0.06 + 0.94 * t) ** 1.25)) ** 0.62 + 0.012
                for j in range(nv + 1):
                    v = (j / nv - 0.40) * 2 * half
                    c, sn = math.cos(turn), math.sin(turn)
                    y, x = t * L, v
                    V.append(root + A(-y * sn + x * c, y * c + x * sn, z + 0.10 * math.sin(t * 2.4) + 0.02 * math.cos(j * 1.6)))
            F += [[k0 + i * (nv + 1) + j, k0 + i * (nv + 1) + j + 1, k0 + (i + 1) * (nv + 1) + j + 1, k0 + (i + 1) * (nv + 1) + j] for i in range(nu) for j in range(nv)]
        w = mesh_obj('wing' + s, np.array(V) * m, F, M.vcol(0.3, 0.0, 40.0, 'shell'))
        w['paint'], w['mesh'], w['detail'] = 'wing', 'wings', 1.2
        solid(w, 'wing' + s)
    q = [spine[4] + A(0.04, 0, 0.06), spine[4] + A(-0.08, 0, -0.16), spine[4] + A(-0.05, 0, -0.42)]
    solid(tube('barb', q, 0.062, M.horn((0.10, 0.03, 0.02), (0.02, 0.008, 0.006), 2, 0.0, 0.5), 9, taper=[1.1, 0.7, 0.05], up=(0, 1, 0)), 'sting')
    tree = bvh([body])
    for x in (-0.62, -0.86):
        solid(gem(tree, (x, 0, 2.4), (x, 0, 0.9), 0.070, 1.5), 'belly')
    solid(gem(tree, (-1.6, 0, 1.6), (-1.05, 0, 0.82), 0.060, 1.5), 'b1')

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(gold * 0.55, (len(P), 1)), None, 0.3
        if o['paint'] == 'lock':
            return np.tile(gold * 0.95, (len(P), 1)) * (0.6 + 0.8 * vnoise(P, 9, 2))[:, None], None, 0.9
        if o['paint'] == 'wing':
            y = np.abs(P[:, 1])
            vein = smooth(np.abs(np.sin(9 * (P[:, 0] + 0.7 * y) + 2 * np.sin(5 * y))), 0.16, 0.05)
            c = np.tile(A(0.95, 0.72, 0.36), (len(P), 1))
            return mix(c, (0.16, 0.055, 0.012), vein * 0.9), None, 0.2
        n = fbm(P, 3.0, 3, 4)
        side = np.abs(P[:, 1])
        c = np.tile(gold, (len(P), 1)) * (1 + 0.25 * n)[:, None]
        # Stripes run along the belly's own curve.
        ts = np.linspace(0, 2.95, 60)
        line = np.array([ring(t) for t in ts])
        at = ts[np.linalg.norm(P[:, None] * A(1, 0, 1) - line[None], axis=2).argmin(1)]
        belly = (P[:, 0] < -0.42) & (side < 0.40)
        c = mix(c, black, belly * smooth(np.abs((at / 0.43 - 0.23 + 0.5 + 0.10 * np.cos(P[:, 1] * 16)) % 1 - 0.5), 0.20, 0.27))
        c = mix(c, black, belly * smooth(at, 2.45, 2.65))
        chest = (P[:, 0] > -0.42) & (P[:, 0] < 0.45)
        c = mix(c, black, chest * smooth(np.abs(side - 0.16), 0.040, 0.075) * 0.95)
        c = mix(c, black, (P[:, 0] > 0.45) * smooth(P[:, 2], 1.14, 1.20) * 0.95)
        c = mix(c, black, (P[:, 0] > 0.75) * (P[:, 2] > 1.19))
        c = mix(c, black, (P[:, 0] > 0.90) * smooth(P[:, 2], 0.80, 0.74))
        leg = (P[:, 2] < 0.80) & (side > 0.24) & (P[:, 0] > -0.75)
        c = np.where(leg[:, None], mix(np.tile(gold, (len(P), 1)), black, smooth(P[:, 2], 0.52, 0.60) * 0.95), c)
        ed = np.linalg.norm(P * A(1, 0, 1) + side[:, None] * A(0, 1, 0) - eyeat, axis=1)
        c = mix(c, (0.008, 0.004, 0.004), 0.9 * smooth(ed, 0.215, 0.172))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.005 * fbm(p, 9, 3, 3), tx, 0.004, 0.7), 0.26
    finish('wasp', items, rig, painter, size)



if __name__ == '__main__':
    main(globals())
