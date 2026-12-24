"""What crawled out of the wreck on the Coast, built like the other animals (rigged.py). python sea.py crab octopus jellyfish"""
import math

import numpy as np

import mats as M
from beasts import mix, ramp
from coat import relief, smooth, unit
from crawlers import gem
from kit import *
from reptiles import SIDES, SKIN, Animal
from rigged import A, finish, lid, main, thin


def crab(size=1024):
    """Bones as a spider's (body, belly for its apron, thigh/shin, fang, palp) and palp/claw/finger L or R for the arms, stalk L or R for the eyes.
    Its left claw is far too big for it."""
    red, dark, cream = A(0.62, 0.050, 0.018), A(0.115, 0.010, 0.010), A(0.80, 0.52, 0.28)
    b = Sculpt()
    b.ell((-0.02, 0, 0.62), (0.60, 0.84, 0.27), k=0.04)
    b.ell((0.06, 0, 0.70), (0.44, 0.60, 0.29), k=0.10)
    b.ell((0.05, 0, 0.44), (0.46, 0.60, 0.20), k=0.05)
    for y in (1, -1):  # the bumps on its back, and the teeth along the edge of the shell
        b.ell((0.20, 0.22 * y, 0.90), (0.17, 0.15, 0.10), k=0.08).ell((-0.20, 0.27 * y, 0.87), (0.19, 0.17, 0.10), k=0.08).ell((0.02, 0.54 * y, 0.80), (0.15, 0.13, 0.09), k=0.07)
        for i, (x, w, ln) in enumerate(((0.44, 0.46, 0.12), (0.32, 0.64, 0.14), (0.16, 0.77, 0.16), (-0.03, 0.84, 0.21))):
            d = unit(A(x + 0.22, w * y * 1.1, 0.05))
            b.cap(A(x - 0.02, w * y * 0.93, 0.645), A(x, w * y, 0.65) + d * ln, 0.085, 0.020, 0.035)
    b.ell((-0.05, 0, 0.93), (0.13, 0.10, 0.07), k=0.06)
    bones = {'body': (None, A(0, 0, 0.55)), 'belly': ('body', A(-0.38, 0, 0.42))}
    reach = {'body': [(A(-0.25, -0.35, 0.6), A(-0.25, 0.35, 0.6), 0.36), (A(0.25, -0.3, 0.6), A(0.25, 0.3, 0.6), 0.36)], 'belly': [(A(-0.42, 0, 0.36), A(-0.30, 0, 0.30), 0.10)]}
    for s, m in SIDES:
        big = 1.32 if s == 'L' else 0.92
        for i, (a, out) in enumerate(((22, 1.00), (-6, 1.08), (-34, 1.04))):
            d = A(math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
            x0 = 0.10 - i * 0.20
            h, k, f = (A(x0, 0, 0) + d * 0.52 + A(0, 0, 0.46)) * m, (A(x0, 0, 0) + d * (0.52 + out * 0.44) + A(0, 0, 0.84)) * m, (A(x0, 0, 0) + d * (0.52 + out) + A(0, 0, 0.02)) * m
            q = k * 0.40 + f * 0.60 + d * m * 0.08 + A(0, 0, 0.09)
            bones[f'thigh{s}{i}'], bones[f'shin{s}{i}'] = ('body', h), (f'thigh{s}{i}', k)
            b.cap(h, k, 0.110, 0.100, 0.04).cap(k, q, 0.088, 0.072, 0.02).cap(q, f + A(0, 0, 0.02), 0.064, 0.016, 0.02)
            reach[f'thigh{s}{i}'] = [(h * 0.8 + k * 0.2, k, 0.10)]
            reach[f'shin{s}{i}'] = [(k, q, 0.08), (q, f, 0.04)]
        q = [A(*v) * m for v in ((0.42, 0.46, 0.50), (0.66, 0.86, 0.56), (0.98, 0.84, 0.56))]
        bones['arm' + s], bones['claw' + s] = ('body', q[0]), ('arm' + s, q[1])
        b.cap(q[0], q[1], 0.135, 0.140, 0.05).cap(q[1], q[2], 0.140, 0.125, 0.03)
        hand = lambda x, y, z=0: q[2] + A(x * big, y * big * m[1], z * big)
        b.ell(hand(0.24, -0.03, 0.02), (0.33 * big, 0.265 * big, 0.235 * big), rot=(0, 0, -0.18 * m[1]), k=0.05)
        b.path([hand(0.42, 0.12, 0.02), hand(0.74, 0.12, 0.02), hand(0.96, -0.08, 0.0)], [0.135 * big, 0.105 * big, 0.026 * big], 0.05)
        for i in range(3):
            b.ell(hand(0.56 + 0.12 * i, 0.035 - 0.012 * i * i, 0.02), (0.040 * big,) * 3, k=0.02)
        reach['arm' + s] = [(q[0] * 0.8 + q[1] * 0.2, q[1], 0.135)]
        reach['claw' + s] = [(q[1], q[2], 0.13), (hand(0.18, 0), hand(0.86, 0.04), 0.20 * big)]
        bones['finger' + s] = ('claw' + s, hand(0.40, -0.15, 0.02))
        q2 = [A(*v) * m for v in ((0.50, 0.09, 0.44), (0.60, 0.085, 0.36))]
        bones['fang' + s] = ('body', q2[0])
        b.cap(q2[0], q2[1], 0.085, 0.060, 0.02)
        reach['fang' + s] = [(q2[0], q2[1], 0.07)]
        q3 = [A(*v) * m for v in ((0.56, 0.06, 0.70), (0.76, 0.10, 0.84), (0.94, 0.20, 0.86))]
        bones['palp' + s] = ('body', q3[0])
        b.path(q3, [0.036, 0.030, 0.016], 0.02)
        reach['palp' + s] = [(q3[0], q3[1], 0.03), (q3[1], q3[2], 0.025)]
        b.ell(A(0.50, 0.24, 0.80) * m, (0.10, 0.10, 0.09), k=0.03)
        bones['stalk' + s] = ('body', A(0.50, 0.24, 0.80) * m)
    b.ell((-0.42, 0, 0.36), (0.17, 0.24, 0.12), k=0.03)
    shell = b.mesh('coat', 0.0215, SKIN())
    thin(shell, 8200)
    an = Animal(bones, reach, 0.024)
    an.skin(shell)
    for s, m in SIDES:
        big = 1.32 if s == 'L' else 0.92
        o0 = A(0.98, 0.84, 0.56) * m
        hand = lambda x, y, z=0: o0 + A(x * big, y * big * m[1], z * big)
        f = Sculpt().path([hand(0.38, -0.17, 0.02), hand(0.66, -0.31, 0.02), hand(0.92, -0.17, 0.0)], [0.108 * big, 0.090 * big, 0.024 * big], 0.04)
        for i in range(3):
            f.ell(hand(0.56 + 0.11 * i, -0.21 + 0.012 * i, 0.02), (0.036 * big,) * 3, k=0.02)
        o = f.mesh('finger', 0.018, SKIN())
        thin(o, 420)
        an.skin(o, 'finger' + s)
        c = A(0.60, 0.29, 1.06) * m
        st = Sculpt().cap(A(0.50, 0.24, 0.80) * m, c - A(0.03, 0, 0.07), 0.062, 0.075, 0.02).ell(c - A(0.035, 0, 0.01), (0.105, 0.112, 0.112), k=0.03).ell(c + A(0.03, 0, 0), (0.108,) * 3, k=0.02, cut=True)
        o = st.mesh('stalk', 0.018, SKIN())
        thin(o, 420)
        an.skin(o, 'stalk' + s)
        e = lathe('eye', (0, 0, 0), (1, 0, 0), [(math.cos(a) * 0.112, math.sin(a) * 0.112) for a in np.linspace(math.pi, 0, 14)], M.eye((1.0, 0.62, 0.04)), 22)
        e.location, e.rotation_euler, e['detail'] = c, (0, -0.05, 0.22 * m[1]), 1.6
        an.solid(e, 'stalk' + s)
        l = lid(c, 0.127, 0.22, 14, 0.60, m[1])
        l.data.materials.append(SKIN())
        an.skin(l, 'stalk' + s, 'lid')
    barn = M.horn((0.82, 0.78, 0.68), (0.36, 0.30, 0.24), 2, 0.9, 1.05)
    tree = bvh([shell])
    for x, y, r in ((-0.30, 0.10, 0.085), (-0.36, 0.27, 0.060), (-0.14, -0.44, 0.075), (-0.27, -0.36, 0.052)):  # barnacles
        h = tree.ray_cast(Vector((x, y, 2)), Vector((0, 0, -1)))
        an.solid(lathe('barnacle', h[0], h[1], [(-0.03, r), (0.0, r * 1.02), (r * 0.95, r * 0.52), (r * 0.90, r * 0.36), (r * 0.35, r * 0.24), (r * 0.30, 0)], barn, 9), 'body')

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(red * 0.75, (len(P), 1)), None, 0.35
        side = np.abs(P[:, 1])
        n = fbm(P, 2.6, 3, 4)
        c = ramp(0.45 + 0.6 * n, tuple(red * 0.55), tuple(red), (0.80, 0.150, 0.035))
        back = (side < 0.86) & (P[:, 0] < 0.62) & (P[:, 2] > 0.60)
        dots = smooth(vnoise(P, 11, 3), 0.66, 0.76)
        c = mix(c, (0.90, 0.36, 0.10), back * dots * smooth(N[:, 2], 0.1, 0.5) * 0.85)
        c = mix(c, dark, back * smooth(fbm(P, 3.2, 2, 8), 0.05, 0.28) * 0.55 * smooth(N[:, 2], 0.2, 0.6))
        c = mix(c, cream, smooth(N[:, 2], -0.15, -0.55) * (side < 0.95) * 0.95)
        claw = smooth(P[:, 0], 1.02, 1.14) * (side > 0.3)
        tip = np.where(P[:, 1] > 0, smooth(P[:, 0], 1.62, 1.90), smooth(P[:, 0], 1.42, 1.62)) * (side > 0.3)
        c = mix(c, cream, claw * smooth(N[:, 2], 0.05, -0.35) * 0.9)
        c = mix(c, (0.035, 0.016, 0.018), tip * 0.95)
        c = mix(c, (0.90, 0.36, 0.10), smooth(np.abs(P[:, 2] - 0.34), 0.06, 0.03) * (side > 0.95) * (P[:, 0] < 0.66) * 0.8)
        c = mix(c, dark, smooth(P[:, 2], 0.16, 0.05) * (side > 0.9))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.007 * fbm(p, 8, 3, 3) + 0.010 * smooth(vnoise(p, 15, 6), 0.50, 0.80), tx, 0.004, 0.8), 0.32 + 0.1 * np.clip(n + 0.5, 0, 1)
    finish('crab', an.items, an.rig, painter, size)


ARMS = [(i + 0.5) * 45 for i in range(8)]


def octopus(size=1024):
    """Bones: body, mantle (the bag behind its eyes), siphon, a0_0-a7_3 for the arms, counted to the left from straight ahead."""
    plum, pale, hot = A(0.20, 0.030, 0.150), A(0.86, 0.50, 0.42), A(0.90, 0.30, 0.050)
    b = Sculpt()
    b.ell((0.10, 0, 0.66), (0.40, 0.42, 0.40), k=0.05).ell((0.02, 0, 0.42), (0.44, 0.46, 0.26), k=0.12)
    b.ell((-0.30, 0, 1.18), (0.50, 0.50, 0.52), rot=(0, 0.35, 0), k=0.16).ell((-0.56, 0, 1.50), (0.36, 0.36, 0.40), rot=(0, 0.5, 0), k=0.16)
    bones = {'body': (None, A(0, 0, 0.52)), 'mantle': ('body', A(-0.10, 0, 0.86))}
    reach = {'body': [(A(0.12, 0, 0.72), A(0.05, 0, 0.42), 0.40)], 'mantle': [(A(-0.28, 0, 1.18), A(-0.55, 0, 1.48), 0.44)]}
    er, eyeat = 0.135, A(0.38, 0.23, 0.88)
    for s, m in SIDES:
        e = eyeat * m
        b.ell(e - A(0.06, 0, 0.01), (0.19, 0.18, 0.19), k=0.06).ell(e + A(0.02, 0, 0), (er * 1.03,) * 3, k=0.02, cut=True)
        b.cap(e + A(0.10, -0.12 * m[1], 0.09), e + A(-0.06, 0.13 * m[1], 0.20), 0.050, 0.042, 0.05)
    b.cap((0.10, -0.38, 0.62), (0.30, -0.56, 0.60), 0.090, 0.075, 0.04).ell((0.34, -0.60, 0.60), (0.055, 0.055, 0.055), k=0.02, cut=True)
    bones['siphon'] = ('body', A(0.10, -0.38, 0.62))
    reach['siphon'] = [(A(0.16, -0.44, 0.62), A(0.32, -0.58, 0.60), 0.07)]
    lines = []
    for i, a in enumerate(ARMS):
        d = A(math.cos(math.radians(a)), math.sin(math.radians(a)), 0)
        up = A(0, 0, 1)
        pts = [d * 0.30 + up * 0.36, d * 0.72 + up * 0.20, d * 1.12 + up * 0.105, d * 1.48 + up * 0.10, d * 1.78 + up * 0.20, d * 1.90 + up * 0.40]
        r = [0.185, 0.150, 0.112, 0.082, 0.056, 0.026]
        b.path(pts, r, 0.045)
        lines.append((d, pts, r))
        par = 'body'
        for j in range(4):
            n = f'a{i}_{j}'
            bones[n] = (par, pts[j])
            par = n
            seg = [(pts[j] + (d * 0.10 if j == 0 else 0), pts[j + 1], (r[j] + r[j + 1]) / 2)]
            if j == 3:
                seg.append((pts[4], pts[5], 0.04))
            reach[n] = seg
    skin = b.mesh('coat', 0.0225, SKIN())
    thin(skin, 9800)
    an = Animal(bones, reach, 0.032)
    an.skin(skin)
    an.eyes(tuple(eyeat), er, 0.42, -0.10, (1.0, 0.66, 0.03), 18, 0.50, True, 'body')
    # Tough old stowaway: a brass porthole ring round one arm, like a bangle.
    d, pts, r = lines[1]
    c = pts[1] * 0.45 + pts[2] * 0.55
    ax = unit(pts[2] - pts[1])
    an.solid(lathe('ring', c, ax, [(-0.055, 0.128), (-0.055, 0.172), (0.055, 0.172), (0.055, 0.128)], M.metal('brass'), 20), 'a1_1')

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(plum * 0.85, (len(P), 1)), None, 0.35
        n = fbm(P, 2.4, 3, 4)
        c = ramp(0.45 + 0.6 * n, tuple(plum * 0.50), tuple(plum), (0.36, 0.070, 0.230))
        rad = np.hypot(P[:, 0], P[:, 1])
        high = smooth(P[:, 2], 0.60, 0.95)
        rings = vnoise(P, 6.5, 7)
        c = mix(c, hot, high * smooth(np.abs(rings - 0.72), 0.075, 0.03) * 0.9)  # hollow spots on the mantle
        c = mix(c, hot * 0.9, (rad > 0.7) * smooth(N[:, 2], 0.1, 0.5) * smooth(np.sin(rad * 24), 0.55, 0.85) * 0.75)
        under = smooth(N[:, 2], -0.05, -0.40) * (P[:, 2] < 0.62)
        c = mix(c, pale, under)
        # Suckers, in two rows.
        ang = np.arctan2(P[:, 1], P[:, 0]) - np.radians(22.5)
        off = (ang / (math.pi / 4) - np.round(ang / (math.pi / 4))) * (math.pi / 4) * rad
        cell = np.hypot(((rad * 9 + 0.5) % 1 - 0.5) / 9, np.abs(off) - 0.055 * np.clip(1.7 - 0.6 * rad, 0.4, 1.4))
        c = mix(c, (0.42, 0.13, 0.16), under * (rad > 0.35) * smooth(np.abs(cell - 0.036), 0.013, 0.005))
        ed = np.linalg.norm(P * A(1, 0, 1) + np.abs(P[:, 1:2]) * A(0, 1, 0) - eyeat, axis=1)
        c = mix(c, (0.010, 0.004, 0.008), 0.9 * smooth(ed, 0.200, 0.150))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.010 * smooth(vnoise(p, 13, 6), 0.50, 0.85) + 0.006 * fbm(p, 9, 2, 3), tx, 0.004, 0.9), 0.24 + 0.12 * np.clip(n + 0.5, 0, 1)
    finish('octopus', an.items, an.rig, painter, size)


def jellyfish(size=512):
    """Bones: bell, rim (which opens and closes), core, o0-o3 the frilly arms, t0_0-t7_2 the stinging threads. It hangs with the bell's rim at height 0."""
    rose, deep, pale = A(0.86, 0.085, 0.330), A(0.40, 0.020, 0.260), A(1.0, 0.62, 0.60)
    b = Sculpt().ell((0, 0, 0.10), (0.74, 0.74, 0.66), k=0.02).ell((0, 0, -0.16), (0.64, 0.64, 0.56), k=0.05, cut=True).ell((0, 0, -0.92), (1.2, 1.2, 0.86), k=0.06, cut=True)
    for i in range(16):  # the frill
        a = i * math.pi / 8
        b.ell((0.70 * math.cos(a), 0.70 * math.sin(a), -0.02), (0.115, 0.115, 0.095), k=0.05)
    bones = {'bell': (None, A(0, 0, 0.30)), 'rim': ('bell', A(0, 0, 0.18)), 'core': ('bell', A(0, 0, 0.20))}
    er, eyeat = 0.120, A(0.625, 0.235, 0.30)
    for s, m in SIDES:
        e = eyeat * m
        b.ell(e - A(0.05, 0, 0), (0.17, 0.165, 0.165), k=0.05).ell(e + A(0.02, 0, 0), (er * 1.03,) * 3, k=0.02, cut=True)
        b.cap(e + A(0.10, -0.10 * m[1], 0.07), e + A(-0.05, 0.11 * m[1], 0.17), 0.036, 0.030, 0.04)
    bell = b.mesh('coat', 0.024, SKIN())
    thin(bell, 4200)
    reach = {'bell': [(A(0, 0, 0.5), A(0, 0, 0.6), 0.3)]}
    c = Sculpt().ell((0, 0, 0.12), (0.30, 0.30, 0.26), k=0.05)
    for i in range(4):
        a = i * math.pi / 2 + 0.6
        d = A(math.cos(a), math.sin(a), 0)
        pts = [d * 0.12 + A(0, 0, 0.04), d * 0.24 - A(0, 0, 0.30), d * 0.20 - A(0, 0, 0.62), d * 0.27 - A(0, 0, 0.94)]
        bones[f'o{i}'], bones[f'p{i}'] = ('core', pts[0]), (f'o{i}', pts[1])
        c.path(pts, [0.115, 0.105, 0.080, 0.022], 0.04)
        side = A(-d[1], d[0], 0)
        for j in range(7):
            q = pts[0] + (pts[3] - pts[0]) * (0.12 + j * 0.12) + side * 0.07 * (1 if j % 2 else -1)
            c.ell(q + d * 0.05, (0.062, 0.062, 0.050), k=0.035)
        reach[f'o{i}'] = [(pts[0], pts[1], 0.10)]
        reach[f'p{i}'] = [(pts[1], pts[2], 0.08), (pts[2], pts[3], 0.05)]
    reach['core'] = [(A(0, 0, 0.10), A(0, 0, 0.16), 0.24)]
    for i in range(8):
        a = (i + 0.5) * math.pi / 4
        d = A(math.cos(a), math.sin(a), 0)
        pts = [d * 0.66 + A(0, 0, 0.0), d * 0.70 - A(0, 0, 0.36), d * 0.64 - A(0, 0, 0.74), d * 0.72 - A(0, 0, 1.14)]
        for j in range(3):
            bones[f't{i}_{j}'] = ('rim' if j == 0 else f't{i}_{j - 1}', pts[j])
    core = c.mesh('core', 0.022, SKIN())
    thin(core, 2400)
    an = Animal(bones, reach, 0.05)
    P = get_mesh(bell)[0]
    w = np.zeros((len(P), len(an.rig.names)))
    k = smooth(P[:, 2], 0.34, 0.02)
    w[:, an.rig.names.index('rim')], w[:, an.rig.names.index('bell')] = k, 1 - k
    an.skin(bell, w)
    an.skin(core, None, 'core')
    core_w = an.rig.weights(get_mesh(core)[0], [n for n in reach if n != 'bell'])
    an.items[-1] = (core, core_w)
    for i in range(8):
        a = (i + 0.5) * math.pi / 4
        d = A(math.cos(a), math.sin(a), 0)
        pts = [d * 0.66 + A(0, 0, 0.02), d * 0.70 - A(0, 0, 0.36), d * 0.64 - A(0, 0, 0.74), d * 0.72 - A(0, 0, 1.14)]
        line = np.array([(1 - t % 1) * pts[int(t)] + (t % 1) * pts[min(3, int(t) + 1)] for t in np.linspace(0, 2.999, 15)])
        o = tube('thread', line, 0.034, SKIN(), 6, taper=list(np.linspace(1, 0.4, 15) * (1 + 0.5 * (np.arange(15) % 3 == 2))))
        Q = get_mesh(o)[0]
        w = np.zeros((len(Q), len(an.rig.names)))
        z = -Q[:, 2]
        for j, (lo, hi) in enumerate(((-9, 0.36), (0.36, 0.74), (0.74, 9))):
            w[:, an.rig.names.index(f't{i}_{j}')] = smooth(z, lo - 0.09, lo + 0.09) * smooth(z, hi + 0.09, hi - 0.09)
        an.skin(o, w / w.sum(1, keepdims=True), 'thread', 0.8)
    an.eyes(tuple(eyeat), er, 0.34, -0.10, (1.0, 0.86, 0.10), 16, 0.60, False, 'bell')
    tree = bvh([bell])
    for i in range(6):  # lamps on the crown
        a = i * math.pi / 3 + 0.5
        d = A(math.cos(a), math.sin(a), 0)
        an.solid(gem(tree, tuple(d * 0.55 + A(0, 0, 1.6)), tuple(d * 0.28 + A(0, 0, 0.4)), 0.062, 1.5, tuple(d)), 'bell')

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(rose * 0.7, (len(P), 1)), None, 0.3
        if o['paint'] == 'thread':
            return mix(np.tile(rose, (len(P), 1)), pale, smooth(np.sin(P[:, 2] * 26), 0.2, 0.6)), None, 0.3
        n = fbm(P, 2.6, 2, 4)
        if o['paint'] == 'core':
            return mix(np.tile(pale, (len(P), 1)), rose, smooth(n, -0.1, 0.3) * 0.7), relief(lambda p, q: 0.006 * fbm(p, 10, 2, 3), tx, 0.004, 0.8), 0.35
        a = np.arctan2(P[:, 1], P[:, 0])
        c = ramp(0.5 + 0.4 * n + 0.45 * (0.40 - P[:, 2]), tuple(deep * 1.3), tuple(rose), tuple(pale * 0.95))
        c = mix(c, pale, smooth(np.cos(a * 8), 0.70, 0.95) * smooth(P[:, 2], 0.60, 0.30) * smooth(N[:, 2], -0.4, 0.0) * 0.75)
        c = mix(c, deep, smooth(np.hypot(P[:, 0], P[:, 1]), 0.20, 0.08) * (P[:, 2] > 0.4) * 0.7)
        c = mix(c, deep * 0.8, smooth(P[:, 2], 0.45, 0.35) * smooth(np.hypot(P[:, 0], P[:, 1]), 0.60, 0.52) * 0.8)
        ed = np.linalg.norm(P * A(1, 0, 1) + np.abs(P[:, 1:2]) * A(0, 1, 0) - eyeat, axis=1)
        c = mix(c, (0.05, 0.004, 0.030), 0.9 * smooth(ed, 0.172, 0.130))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.004 * fbm(p, 8, 2, 3), tx, 0.004, 0.6), 0.16
    finish('jellyfish', an.items, an.rig, painter, size)


if __name__ == '__main__':
    main(globals())
