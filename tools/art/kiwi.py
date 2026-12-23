"""The hero: a kiwi with a fern headband, leather harness and a scrap-metal gauntlet launcher."""
import math

import numpy as np

import mats as M
from kit import *


def build(detail=1.0, res=0.035, seed=7):
    """Returns {node: [objects]} for body, head, armL, armR, legL, legR (pivot points in PIVOTS)."""
    rng = np.random.default_rng(seed)
    parts = {k: [] for k in ('body', 'head', 'armL', 'armR', 'legL', 'legR')}
    skin = M.vcol(0.75, 0.3, 40.0, 'skin')

    # --- body and head volumes (mostly hidden under feathers) ---
    b = Sculpt()
    b.ell((-0.05, 0, 1.30), (0.66, 0.70, 0.74), (0, 0.25, 0))
    b.ell((0.22, 0, 1.45), (0.52, 0.60, 0.55), k=0.2)
    b.ell((-0.38, 0, 1.12), (0.52, 0.56, 0.52), k=0.2)
    b.ell((0.12, 0, 1.90), (0.50, 0.56, 0.45), k=0.25)
    b.both(lambda s, y: s.ell((0.02, 0.58 * y, 1.68), (0.32, 0.27, 0.32), k=0.18))
    body = b.mesh('body', res, skin)
    h = Sculpt()
    h.ell((0.40, 0, 2.34), (0.48, 0.43, 0.46))
    h.ell((0.20, 0, 2.10), (0.45, 0.46, 0.46), k=0.2)
    h.ell((0.76, 0, 2.18), (0.26, 0.21, 0.20), k=0.15)
    h.both(lambda s, y: s.ell((0.62, 0.23 * y, 2.08), (0.24, 0.17, 0.19), k=0.12))
    h.both(lambda s, y: s.ell((0.745, 0.255 * y, 2.315), (0.11, 0.11, 0.09), k=0.05, cut=True))
    h.both(lambda s, y: s.cap((0.94, 0.10 * y, 2.335), (0.66, 0.40 * y, 2.49), 0.062, 0.072, 0.05))
    head = h.mesh('head', res * 0.75, skin)
    for o, base in ((body, (0.08, 0.04, 0.02)), (head, (0.09, 0.045, 0.02))):
        set_cols(o.data, np.tile(base, (len(o.data.vertices), 1)))
    parts['body'].append(body)
    parts['head'].append(head)

    # --- eyes under a heavy brow ---
    for y in (1, -1):
        e = lathe('eye', (0, 0, 0), (1, 0, 0), [(math.cos(a) * 0.112, math.sin(a) * 0.112) for a in np.linspace(math.pi, 0, 16)], M.eye(), 28)
        e.location = (0.735, 0.262 * y, 2.305)
        e.rotation_euler = (0, 0.10, 0.72 * y)
        parts['head'].append(e)
        for up in (1, -1):  # eyelids
            pts = [np.array([0.735, 0.262 * y, 2.305]) + np.array(Matrix.Rotation(0.72 * y, 3, 'Z')) @ (np.array([math.cos(a) * 0.116, math.sin(a) * 0.116 * y, (0.058 + 0.034 * math.sin(a)) if up > 0 else -0.074])) for a in np.linspace(-1.2, 1.2, 7)]
            parts['head'].append(tube('lid', pts, 0.021, M.leather((0.06, 0.03, 0.02)), 8, taper=[0.5, 1, 0.5]))

    # --- beak: long, gently curved, two halves with a dark seam and nostrils near the tip ---
    n = 40
    ts = np.linspace(0, 1, n)
    cx = 0.86 + 1.30 * ts
    cz = 2.18 - 0.20 * ts - 0.20 * ts ** 2.4
    for half in (1, -1):
        V = []
        for i, t in enumerate(ts):
            r = 0.105 * (1 - t) ** 0.9 + 0.027 * (1 - t ** 8) + 0.004
            r *= 1 if half > 0 else 0.80
            for a in np.linspace(0, math.pi, 13):
                yy = math.cos(a) * r * 0.86
                zz = math.sin(a) * r * (0.95 if half > 0 else -0.62)
                V.append((cx[i] - (0.02 if half < 0 else 0) * t, yy, cz[i] + zz + half * 0.0035))
        F = [[i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1, (i + 1) * 13 + j] for i in range(n - 1) for j in range(12)]
        F += [[i * 13, (i + 1) * 13, (i + 1) * 13 + 12, i * 13 + 12] for i in range(n - 1)]
        o = mesh_obj('beak', V, F, M.horn(axis=0, lo=0.80, hi=1.9))
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        parts['head'].append(o)
    for y in (1, -1):
        parts['head'].append(tube('nostril', [(1.02, 0.098 * y, 2.205), (1.10, 0.088 * y, 2.185), (1.17, 0.080 * y, 2.165)], 0.012, M.leather((0.02, 0.012, 0.01)), 6, taper=[0.3, 1, 0.3]))

    # --- arms ---
    def arm(y, elbow, hand, node):
        s = Sculpt()
        sh = np.array([0.02, 0.62 * y, 1.70])
        s.ell(sh, (0.26, 0.25, 0.28))
        s.cap(sh, elbow, 0.235, 0.18, 0.1)
        s.ell((sh + elbow) / 2 + np.array([0.05, 0.03 * y, 0.02]), (0.21, 0.19, 0.22), k=0.1)
        s.cap(elbow, hand, 0.175, 0.125, 0.08)
        o = s.mesh('arm', res, skin)
        set_cols(o.data, np.tile((0.085, 0.043, 0.02), (len(o.data.vertices), 1)))
        parts[node].append(o)
        return o

    def fist(c, fwd, y, node, r=0.17, mat=None):
        """A clenched hand: palm block, four curled fingers, thumb and short dark claws."""
        R = frame(fwd)
        c = np.array(c)
        P = lambda v: c + R @ (np.array(v) * r)
        s = Sculpt()
        s.ell(c, (r * 0.95, r * 0.95, r * 0.85), k=0.05)
        for i, f in enumerate(np.linspace(-0.72, 0.72, 4)):
            s.path([P((0.3, f, 0.75)), P((1.02, f * 1.02, 0.55)), P((1.08, f * 1.02, -0.18)), P((0.62, f * 0.98, -0.52))], [r * 0.27, r * 0.29, r * 0.27, r * 0.24], 0.018)
        s.path([P((-0.1, -y * 0.9, -0.2)), P((0.75, -y * 1.05, -0.35)), P((1.25, -y * 0.45, -0.38))], [r * 0.3, r * 0.29, r * 0.23], 0.025)
        o = s.mesh('fist', 0.016, mat or M.vcol(0.6, 0.6, 22.0, 'hand'))
        if not mat:
            set_cols(o.data, np.tile((0.17, 0.095, 0.06), (len(o.data.vertices), 1)))
        parts[node].append(o)
        return R

    elL, haL = np.array([0.08, 1.02, 1.22]), np.array([0.58, 0.98, 1.12])
    elR, haR = np.array([0.02, -1.04, 1.24]), np.array([0.66, -0.96, 1.16])
    armL = arm(1, elL, haL, 'armL')
    armR = arm(-1, elR, haR, 'armR')
    fist(haL + np.array([0.13, 0, 0]), (1, -0.05, 0), 1, 'armL', 0.18)
    fist(haR + np.array([0.20, 0, -0.02]), (1, 0.08, 0), -1, 'armR', 0.19, M.leather((0.05, 0.028, 0.018)))

    # Left forearm: leather wraps.
    d = haL - elL
    for i, t in enumerate(np.linspace(0.42, 0.98, 6)):
        c = elL + d * t
        ax = d / np.linalg.norm(d) + np.array([0, 0, 0.22 * (-1) ** i])
        r0 = 0.172 - 0.03 * t
        parts['armL'].append(plate('wrap', c, ax, r0, r0 * 0.98, 0.105, 0, 2 * math.pi, M.cloth((0.085, 0.065, 0.045), 90.0), thick=0.018, nu=22, nv=2, bulge=0.05))

    # --- right gauntlet: overlapping rusted plates, straps, a blade and three bolt barrels ---
    d = haR - elR
    L = np.linalg.norm(d)
    ax = d / L
    rust, steel = M.metal('rust'), M.metal('steel')
    out = np.array([0, -1, 0.25])
    G = parts['armR']
    G.append(plate('sleeve', elR + d * 0.45, ax, 0.215, 0.20, 0.72, 0, 2 * math.pi, M.leather((0.09, 0.05, 0.028)), thick=0.03, nu=28))
    for i, t in enumerate((0.02, 0.34, 0.66, 0.96)):
        r = 0.30 - 0.018 * i
        c = elR + d * t
        G.append(plate('plate', c, ax, r + 0.028, r, 0.29, -0.55, math.pi + 0.95, rust, up=(0, 0.25, 1), thick=0.032, bulge=0.10, flare=0.02))
        R = frame(ax, (0, 0.25, 1))
        for a in np.linspace(-0.3, math.pi + 0.6, 6):
            for sgn in (-1, 1):
                nn = R @ np.array([0, math.cos(a), math.sin(a)])
                G.append(rivet(c + ax * 0.105 * sgn + nn * (r + 0.05), nn, 0.021, steel))
    for t in (0.18, 0.50, 0.82):
        c = elR + d * t
        G.append(plate('gstrap', c, ax, 0.315, 0.312, 0.07, 0, 2 * math.pi, M.leather(), thick=0.018, nu=30, nv=1, bulge=0))
    # Knuckle guard.
    kc = haR + np.array([0.27, 0, 0.02])
    G.append(plate('knuckle', kc, (1, 0.08, 0), 0.275, 0.235, 0.30, 0.15, math.pi - 0.05, rust, thick=0.035, bulge=0.12))
    for yy in (-0.14, 0.0, 0.14):
        G.append(rivet(kc + np.array([0.02, yy, 0.275 - abs(yy) * 0.45]), (0, yy, 1), 0.026, steel))
    # Blade: a broad ground edge rising from the elbow.
    bl = np.array([(-0.02, 0.10), (0.25, 0.10), (0.50, 0.09), (0.98, -0.02), (0.74, -0.17), (0.50, -0.21), (0.25, -0.19), (-0.02, -0.14)])
    base, u1, u2 = elR + np.array([0.10, -0.12, 0.27]), np.array([-0.30, -0.25, 0.92]), np.array([-0.80, -0.62, -0.10])
    u1 /= np.linalg.norm(u1)
    u2 -= (u2 @ u1) * u1
    u2 /= np.linalg.norm(u2)
    w = np.cross(u1, u2)
    ctr = np.array([(-0.02, 0.06), (0.25, 0.06), (0.48, 0.04), (0.82, -0.05), (0.68, -0.09), (0.48, -0.11), (0.25, -0.10), (-0.02, -0.08)])
    V = [base + u1 * p[0] * 1.05 + u2 * p[1] * 1.35 for p in bl] + [base + u1 * p[0] * 1.05 + u2 * p[1] * 1.35 + w * 0.028 for p in ctr] + [base + u1 * p[0] * 1.05 + u2 * p[1] * 1.35 - w * 0.028 for p in ctr]
    F = [[i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i] for i in range(8)] + [[(i + 1) % 8, i, 16 + i, 16 + (i + 1) % 8] for i in range(8)]
    F += [[8, 9, 14, 15], [9, 10, 13, 14], [10, 11, 12, 13], [16, 23, 22, 17], [17, 22, 21, 18], [18, 21, 20, 19]]
    G.append(bevelled(mesh_obj('blade', V, F, steel, smooth=False), 0.006, 2))
    G.append(box('bladebase', base + u1 * 0.05 - u2 * 0.08, (0.17, 0.34, 0.11), rust, rot=tuple(Matrix(np.stack([u1, u2, w], 1)).to_euler()), bevel=0.02))
    # Barrels with drill-tip bolts along the outside.
    for i, (dy, dz) in enumerate(((-0.36, 0.10), (-0.38, -0.08), (-0.30, -0.24))):
        o0 = elR + d * 0.35 + np.array([0, dy, dz])
        G.append(lathe('barrel', o0, ax, [(-0.24, 0.0), (-0.24, 0.058), (-0.18, 0.066), (0.10, 0.066), (0.12, 0.078), (0.19, 0.078), (0.19, 0.045)], M.metal('iron'), 20, bevel=0.004))
        G.append(lathe('bolt', o0 + ax * 0.19, ax, [(0, 0.045), (0.08, 0.045), (0.09, 0.062), (0.13, 0.062), (0.14, 0.050), (0.18, 0.050), (0.19, 0.040), (0.42, 0.0)], steel, 18, bevel=0.003))
        for t in (-0.12, 0.05):
            G.append(lathe('ring', o0 + ax * t, ax, [(-0.02, 0.066), (-0.02, 0.079), (0.02, 0.079), (0.02, 0.066)], M.metal('brass'), 18))

    # --- legs: dark trousers, knee pads, thick scaly shins, four toes with claws ---
    for y, node in ((1, 'legL'), (-1, 'legR')):
        hip, knee, ank = np.array([-0.05, 0.36 * y, 0.95]), np.array([0.16, 0.45 * y, 0.60]), np.array([-0.04, 0.48 * y, 0.24])
        s = Sculpt().ell(hip, (0.34, 0.30, 0.32)).cap(hip, knee, 0.29, 0.215, 0.1).cap(knee, ank + np.array([0.03, 0, 0.17]), 0.205, 0.165, 0.06)
        tr = s.mesh('trouser', 0.025, M.cloth((0.022, 0.025, 0.026), 110.0), noise=lambda P: 0.022 * vnoise(P * np.array([1.0, 1.0, 2.6]), 5.0, 3))
        parts[node].append(tr)
        parts[node].append(plate('cuff', ank + np.array([0.02, 0, 0.17]), (0.12, 0, 1), 0.165, 0.18, 0.10, 0, 2 * math.pi, M.leather(), thick=0.02, nu=24))
        kn = (knee - hip) / np.linalg.norm(knee - hip)
        parts[node].append(plate('kneepad', knee + np.array([0.02, 0, 0.0]), (-0.12, 0, 1), 0.215, 0.215, 0.26, -math.pi / 2 - 0.95, -math.pi / 2 + 0.95, M.leather((0.075, 0.04, 0.025)), up=(-1, 0, 0), thick=0.035, bulge=0.22))
        for a in (-0.6, 0.6):
            parts[node].append(rivet(knee + np.array([0.25 * math.cos(a) + 0.02, 0.25 * math.sin(a), 0.09]), (math.cos(a), math.sin(a), 0), 0.018, M.metal('brass')))
        f = Sculpt().cap(ank + np.array([0.02, 0, 0.17]), ank + np.array([0, 0, -0.10]), 0.115, 0.12, 0.05).ell(ank + np.array([0.06, 0, -0.13]), (0.17, 0.15, 0.10), k=0.06)
        toes = [(0.0, 0.60, 0.082), (0.55, 0.50, 0.072), (-0.55, 0.50, 0.072), (math.pi, 0.24, 0.055)]
        for a, ln, r in toes:
            a2 = a + 0.10 * y
            dr = np.array([math.cos(a2), math.sin(a2), 0])
            p0 = np.array([ank[0] + 0.05, ank[1], 0.10])
            f.path([p0, p0 + dr * ln * 0.5 + np.array([0, 0, 0.035]), p0 + dr * ln + np.array([0, 0, -0.03])], [r * 1.25, r * 1.08, r * 0.92], 0.035)
            for q in (0.36, 0.68, 0.98):  # knuckle pads
                f.ell(p0 + dr * ln * q + np.array([0, 0, 0.02 - 0.03 * q]), (r * 1.12, r * 1.18, r * 1.02), (0, 0, a2), 0.03)
            tip = p0 + dr * (ln + 0.035)
            parts[node].append(tube('claw', [tip + np.array([0, 0, 0.005]), tip + dr * 0.10 + np.array([0, 0, 0.02]), tip + dr * 0.19 + np.array([0, 0, -0.075])], r * 0.72, M.horn((0.17, 0.13, 0.10), (0.035, 0.025, 0.02), 0, -1, 2), 10, taper=[1, 0.75, 0.06]))
        parts[node].append(f.mesh('foot', 0.018, M.scaly()))

    # --- harness and headband ---
    tb = bvh([body])
    lea = M.leather()
    P1, n1 = wrap(tb, (0.02, 0, 1.52), (0.10, 0.60, 0.80), 56, 0.06)
    parts['body'].append(strap('bandolier', P1, (0.10, 0.60, 0.80), 0.155, 0.035, lea))
    P2, n2 = wrap(tb, (0.0, 0, 1.12), (0.12, 0, 1), 56, 0.065)
    parts['body'].append(strap('belt', P2, (0.12, 0, 1), 0.15, 0.035, lea))
    P3, _ = wrap(tb, (0.0, 0, 1.55), (0.10, -0.80, 0.55), 56, 0.05)
    parts['body'].append(strap('strap2', P3, (0.10, -0.80, 0.55), 0.115, 0.03, lea))

    def buckle(p, nrm, w, sz, node='body'):
        R = np.array(nrm, float) / np.linalg.norm(nrm)
        wv = np.array(w, float) - (np.array(w, float) @ R) * R
        wv /= np.linalg.norm(wv)
        t = np.cross(R, wv)
        c = [np.array(p) + R * 0.035 + t * a * sz * 0.8 + wv * bb * sz for a, bb in ((-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1))]
        parts[node].append(tube('buckle', c, 0.017, M.metal('steel'), 8, cyclic=True, up=R))
        parts[node].append(tube('pin', [np.array(p) + R * 0.05 - t * sz * 0.8, np.array(p) + R * 0.05 + t * sz * 0.9], 0.011, M.metal('steel'), 6, up=R))

    c0 = P1.mean(0)
    i = int(np.argmin(((P1 - np.array([0.75, -0.05, 1.45])) ** 2).sum(1)))
    buckle(P1[i], P1[i] - c0, (0.10, 0.60, 0.80), 0.095)
    i = int(np.argmin(((P2 - np.array([0.75, 0.22, 1.05])) ** 2).sum(1)))
    buckle(P2[i], P2[i] - P2.mean(0), (0.12, 0, 1), 0.10)
    for path, w in ((P1, 0), (P3, 0)):
        for j in range(0, len(path), 4):
            nn = path[j] - path.mean(0)
            parts['body'].append(rivet(path[j] + nn / np.linalg.norm(nn) * 0.032, nn, 0.015, M.metal('brass')))

    th = bvh([head])
    bn = np.array([0.10, 0, 0.99])
    H, _ = wrap(th, (0.36, 0, 2.555), bn, 60, 0.05)
    wd = 0.21 + 0.03 * np.sin(np.arange(len(H)) * 1.7) * 0.5
    band = strap('band', H, bn, wd, 0.035, M.cloth(), bevel=0.01)
    parts['head'].append(band)
    kb = H[int(np.argmin(H[:, 0]))]
    parts['head'].append(Sculpt().ell(kb + np.array([-0.03, 0, 0]), (0.085, 0.10, 0.085)).ell(kb + np.array([-0.05, 0.02, 0.03]), (0.05, 0.09, 0.05), k=0.03).mesh('knot', 0.018, M.cloth()))
    for sgn, ln in ((1, 0.62), (-1, 0.50)):
        pts = np.array([kb + np.array([-0.05, 0.02 * sgn, 0]), kb + np.array([-0.24, 0.10 * sgn, 0.09]), kb + np.array([-0.42, 0.20 * sgn, 0.05]), kb + np.array([-ln, 0.23 * sgn, -0.10])])
        q = np.array([np.array(pts[0]) * (1 - t) ** 3 + 3 * pts[1] * t * (1 - t) ** 2 + 3 * pts[2] * t * t * (1 - t) + pts[3] * t ** 3 for t in np.linspace(0, 1, 12)])
        parts['head'].append(strap('tail', q, (0.25, 0.35 * sgn, 0.9), np.interp(np.linspace(0, 1, 12), [0, 0.4, 1], [0.07, 0.17, 0.11]), 0.016, M.cloth(), cyclic=False, bevel=0.004))
    tbn = bvh([band])
    for y in (1, -1):
        dr = np.array([math.cos(0.98), math.sin(0.98) * y, 0.05])
        hit = np.array(tbn.ray_cast(Vector(np.array([0.36, 0, 2.55]) + dr * 2), Vector(-dr))[0])
        parts['head'].append(decal('fern', tbn, hit, dr, np.array([dr[1] * y, -dr[0] * y, 0.42]), 0.30, 0.34, M.emblem(), off=0.03))

    # --- plumage ---
    tight = bvh([band, *[o for o in parts['body'] if o.name.startswith(('bandolier', 'belt', 'strap2'))]])

    def clear(P, r=0.05):
        """Keep feathers from poking through straps: short near them."""
        return np.array([min(1.0, max(0.0, (tight.find_nearest(Vector(p))[3] or 9) - r) / 0.12) for p in P])

    def col(P, front):
        """Rufous-brown with dark streaks; cream throat, chest and belly."""
        n = len(P)
        k = rng.random((n, 1))
        dark, mid, warm = np.array([0.030, 0.014, 0.007]), np.array([0.105, 0.046, 0.018]), np.array([0.25, 0.115, 0.042])
        m = np.clip(0.5 + 0.55 * fbm(P, 2.6, 3, 5) + 0.22 * rng.normal(size=n), 0, 1)[:, None]
        c = np.where(m < 0.5, dark + (mid - dark) * m * 2, mid + (warm - mid) * (m - 0.5) * 2)
        cream = np.array([0.50, 0.37, 0.23]) * (0.72 + 0.45 * k)
        return c * (1 - front[:, None]) + cream * front[:, None]

    def frontness(P):
        a = np.arctan2(P[:, 1], P[:, 0] - 0.02)
        return np.clip((1.0 - np.abs(a) / 0.92) * 3 + 0.5, 0, 1) * (P[:, 0] > 0.1)

    for o in (body, armL, armR):
        v, _, _n = get_mesh(o)
        set_cols(o.data, col(v, frontness(v) if o is body else np.zeros(len(v))) * 0.5)
    v, _, _n = get_mesh(head)
    set_cols(head.data, col(v, np.clip((2.17 - v[:, 2]) / 0.10, 0, 1) * np.clip((v[:, 0] - 0.18) / 0.2, 0, 1)) * 0.55)

    N0 = int(17000 * detail)
    P, N = scatter(body, N0, rng, lambda P, N: ((P[:, 2] > 0.72) & ~((P[:, 0] > 0.15) & (P[:, 2] > 2.12))).astype(float))
    keep = clear(P, 0.035) > 0.03
    P, N = P[keep], N[keep]
    cl = clear(P, 0.035)
    ang = np.arctan2(P[:, 1], P[:, 0] - 0.02)
    front = np.clip((1.0 - np.abs(ang) / 0.92) * 3 + 0.5 + 0.35 * rng.normal(size=len(P)), 0, 1) * (P[:, 0] > 0.1)
    D = np.stack([-0.35 - 0.35 * (P[:, 0] < 0.2), 0.25 * P[:, 1], -np.ones(len(P))], 1)
    ln = (0.17 + 0.12 * (P[:, 0] < 0)) * (0.75 + 0.5 * rng.random(len(P))) * (0.35 + 0.65 * cl)
    big = 1 / math.sqrt(min(1, detail))
    parts['body'].append(cards('plume', P, N, D, ln * (0.8 + 0.2 * big), 0.052 * (0.8 + 0.4 * rng.random(len(P))) * big, col(P, front), M.feather(), rng, lift=0.50, curl=0.40))

    # Head: short and tight on the face, longer to a shaggy crest and nape.
    P, N = scatter(head, int(14000 * detail), rng, lambda P, N: 1.0 * ((P[:, 0] < 0.985) & (np.hypot(P[:, 0] - 0.775, np.hypot((np.abs(P[:, 1]) - 0.30), P[:, 2] - 2.31)) > 0.125)))
    keep = clear(P, 0.03) > 0.05
    P, N = P[keep], N[keep]
    cl = clear(P, 0.03)
    back = np.clip((0.75 - P[:, 0]) / 0.75, 0, 1)
    top = np.clip((P[:, 2] - 2.5) / 0.2, 0, 1)
    D = P - np.array([1.35, 0, 2.18])
    D[:, 2] -= 0.35 * (P[:, 2] < 2.4) + 0
    ln = (0.072 + 0.17 * back + 0.09 * top) * (0.75 + 0.5 * rng.random(len(P))) * (0.4 + 0.6 * cl)
    cheek = np.clip((2.17 - P[:, 2]) / 0.10 + 0.25 * rng.normal(size=len(P)), 0, 1) * np.clip((P[:, 0] - 0.18) / 0.2, 0, 1)
    c = col(P, cheek)
    browy = ((np.abs(P[:, 2] - (2.33 + 0.35 * np.abs(P[:, 1]))) < 0.07) & (P[:, 0] > 0.55))[:, None]
    c = np.where(browy, c * 0.45, c)
    parts['head'].append(cards('crest', P, N, D, ln, (0.030 + 0.030 * back) * big * (0.8 + 0.4 * rng.random(len(P))), c, M.feather(), rng, lift=0.42 + 0.30 * top, curl=0.30))

    for o, node in ((armL, 'armL'), (armR, 'armR')):
        y = 1 if node == 'armL' else -1
        el, ha = (elL, haL) if y > 0 else (elR, haR)
        lim = 0.45 if y > 0 else 0.0
        P, N = scatter(o, int(2600 * detail), rng, lambda P, N: ((P - el) @ (ha - el) / ((ha - el) @ (ha - el)) < lim).astype(float))
        D = np.stack([-0.15 + 0 * P[:, 0], 0.35 * y + 0 * P[:, 0], -np.ones(len(P))], 1)
        parts[node].append(cards('wing', P, N, D, 0.19 * (0.75 + 0.5 * rng.random(len(P))), 0.078 * big * (0.8 + 0.4 * rng.random(len(P))), col(P, np.zeros(len(P))), M.feather(), rng, lift=0.45, curl=0.38))
    return parts


PIVOTS = {'body': (0, 0, 1.1), 'head': (0.15, 0, 2.0), 'armL': (0.02, 0.62, 1.70), 'armR': (0.02, -0.62, 1.70), 'legL': (-0.05, 0.36, 0.95), 'legR': (-0.05, -0.36, 0.95)}
