"""The introduced predators. One four-legged builder, tuned per species, plus the spiny ones."""
import math

import numpy as np

import mats as M
from kit import *

C = lambda *v: np.array(v, float)


def whiskers(node, c, n, ln, rng, spread=0.9):
    out = []
    for y in (1, -1):
        for i in range(n):
            a = (i / max(1, n - 1) - 0.5) * spread
            p = C(c[0], c[1] * y, c[2] + 0.02 * a)
            d = C(-0.25 + 0.2 * rng.random(), y, a * 0.6)
            out.append(tube('whisker', [p, p + d * ln * 0.5, p + d * ln + C(0, 0, -0.10 * ln)], 0.0045, M.vcol(0.5, 0.0, 10.0, 'whisker'), 4, taper=[1, 0.7, 0.2]))
            set_cols(out[-1].data, np.tile((0.55, 0.5, 0.45), (len(out[-1].data.vertices), 1)))
    return out


def eyes(c, r, iris, yaw=0.75, brow=0.03, lid=(0.03, 0.02, 0.016)):
    out = []
    for y in (1, -1):
        p = C(c[0], c[1] * y, c[2])
        e = lathe('eye', (0, 0, 0), (1, 0, 0), [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(math.pi, 0, 14)], M.eye(iris), 24)
        e.location, e.rotation_euler = p, (0, 0, yaw * y)
        R = np.array(Matrix.Rotation(yaw * y, 3, 'Z'))
        out.append(e)
        for up in (1, -1):
            pts = [p + R @ C(math.cos(a) * r * 1.03, math.sin(a) * r * 1.03 * y, (r * 0.55 + brow * math.sin(a)) if up > 0 else -r * 0.66) for a in np.linspace(-1.25, 1.25, 7)]
            t = tube('lid', pts, r * 0.23, M.vcol(0.55, 0.2, 40.0, 'lid'), 8, taper=[0.5, 1, 0.5])
            set_cols(t.data, np.tile(lid, (len(t.data.vertices), 1)))
            out.append(t)
    return out


def quad(p, detail=1.0, seed=1, res=0.03):
    rng = np.random.default_rng(seed)
    parts = {k: [] for k in ('body', 'head', 'legFL', 'legFR', 'legBL', 'legBR', 'tail')}
    skin = M.vcol(0.8, 0.3, 40.0, 'skin')
    fur = M.feather('fur')
    big = 1 / math.sqrt(min(1, detail))
    colour = p['colour']
    base = p.get('skin', (0.05, 0.035, 0.028))
    soft = {}

    def paint(o, c=base):
        set_cols(o.data, np.tile(c, (len(o.data.vertices), 1)))
        return o

    def under(o, node, k=0.62):
        """Skin takes the coat's own pattern, so gaps between tufts never show."""
        v, _, nn = get_mesh(o)
        set_cols(o.data, np.clip(colour(v, nn, rng, node) * k, 0, 1))

    def coat(o, node, n, ln, flow, wd=None, lift=0.45, curl=0.35, mask=None):
        if node[:3] != 'leg':
            under(o, node)
        P, N = scatter(o, int(n * detail), rng, mask)
        L = ln(P) if callable(ln) else np.full(len(P), ln)
        L = L * (0.7 + 0.6 * rng.random(len(P)))
        D = flow(P)
        parts[node].append(cards('fur', P, N, D, L, (wd or 0.075) * big * (0.8 + 0.5 * rng.random(len(P))), colour(P, N, rng, node), fur, rng, lift=lift, curl=curl, twist=0.35))

    # Body.
    b = Sculpt()
    for i, (c, r) in enumerate(p['torso']):
        b.ell(c, r, k=0.22)
    hc = C(*p['head'])
    hr = p['hr']
    neck = C(*p['torso'][0][0])
    b.cap(neck, hc - C(hr * 0.5, 0, 0), p['torso'][0][1][1] * 0.78, hr * 0.8, 0.2)
    for y in (1, -1):
        b.ell((p['fx'], p['fy'] * 0.92 * y, p['fz']), (p['lr'] * 1.9, p['lr'] * 1.25, p['lr'] * 2.3), k=0.14)
        b.ell((p['bx'], p['by'] * 0.92 * y, p['bz']), (p['lr'] * 2.5, p['lr'] * 1.45, p['lr'] * 2.5), k=0.16)
    body = paint(b.mesh('body', res, skin))
    parts['body'].append(body)
    F = p.get('fur', 0.17)
    coat(body, 'body', p.get('n', 11000), lambda P: F * (1 + p.get('mane', 0) * np.clip((P[:, 2] - p['ridge']) / 0.2, 0, 1)), lambda P: np.stack([-np.ones(len(P)), 0 * P[:, 1], -0.55 * np.ones(len(P)) * (P[:, 2] < p['ridge'])], 1), p.get('fw'), lift=p.get('lift', 0.42))

    # Head.
    sl, s0, s1, drop = p['snout']
    h = Sculpt().ell(hc, (hr * 1.05, hr * 0.98, hr * 0.95))
    tip = hc + C(hr * 0.75 + sl, 0, -drop)
    h.cap(hc + C(hr * 0.45, 0, -drop * 0.35), tip, s0, s1, hr * 0.35)
    h.cap(hc + C(hr * 0.25, 0, -hr * 0.45), tip + C(-sl * 0.22, 0, -s1 * 0.95), s0 * 0.6, s1 * 0.55, hr * 0.12)  # jaw
    ex, ey, ez, er = p['eye']
    ec = hc + C(ex * hr, ey * hr, ez * hr)
    for y in (1, -1):
        h.ell(hc + C(hr * 0.35, hr * 0.62 * y, -hr * 0.30), (hr * 0.52, hr * 0.42, hr * 0.45), k=hr * 0.3)
        h.ell((ec[0], ec[1] * y, ec[2]), (er * hr * 1.05,) * 3, k=0.03, cut=True)
        h.cap(C(ec[0] + er * hr * 0.75, (ey - er * 0.9) * hr * y, ec[2] + er * hr * 0.55), C(ec[0] - er * hr * 0.6, (ey + er * 0.9) * hr * y, ec[2] + er * hr * 1.35), hr * 0.10, hr * 0.12, 0.05)
    head = paint(h.mesh('head', res * 0.7, skin))
    parts['head'] += [head] + eyes(ec, er * hr, p['iris'], p.get('eyaw', 0.75), er * hr * 0.32)
    hf = p.get('hfur', F * 0.5)

    def hmask(P, N):
        d = np.linalg.norm(np.stack([P[:, 0] - ec[0], np.abs(P[:, 1]) - ec[1], P[:, 2] - ec[2]], 1), axis=1)
        return ((d > er * hr * 1.12) & (P[:, 0] < tip[0] + s1 * 0.55)).astype(float)

    coat(head, 'head', p.get('hn', 11000), lambda P: hf * (0.62 + 0.8 * np.clip((hc[0] + hr * 0.7 - P[:, 0]) / hr, 0, 1)), lambda P: P - (tip + C(hr * 0.6, 0, 0.05)), p.get('hw', 0.040), lift=0.62, curl=0.30, mask=hmask)
    # Nose, mouth line, teeth.
    nz = p.get('nose', (0.02, 0.012, 0.012))
    ns = p.get('ns', 0.62)
    nose = Sculpt().ell(tip + C(s1 * 0.72 * (1 - 0.25 * (ns > 1)), 0, s1 * 0.32 * (ns < 1)), (s1 * ns * (0.8 if ns < 1 else 0.42), s1 * ns * 1.15, s1 * ns * 0.8))
    for y in (1, -1):
        nose.ell(tip + C(s1 * 0.72 + s1 * ns * (0.7 if ns < 1 else 0.24), s1 * ns * 0.42 * y, s1 * (0.28 if ns < 1 else 0.02)), (s1 * (0.16 if ns < 1 else 0.24),) * 3, k=0.01, cut=True)
    nose = nose.mesh('nose', 0.012, M.vcol(0.32, 0.25, 60.0, 'nose'))
    parts['head'].append(paint(nose, nz))
    if p.get('teeth'):
        for y, x, ln, rr in p['teeth']:
            a = tip + C(-sl * x, s1 * y, -s1 * 0.40)
            parts['head'].append(tube('tooth', [a, a + C(0.01, 0, -ln * 0.6), a + C(-0.01, 0, -ln)], rr, M.horn((0.75, 0.66, 0.46), (0.42, 0.30, 0.15), 2, -9, -8), 8, taper=[1, 0.85, 0.15], up=(1, 0, 0)))
    if p.get('whisk'):
        parts['head'] += whiskers('head', tip + C(-sl * 0.15, s1 * 0.85, 0), 5, p['whisk'], rng)
    # Ears: cupped shells, bare pink inside.
    kind, ew, eh, eout, eback = p['ear']
    for y in (1, -1):
        root = hc + C(-hr * eback, hr * eout * y, hr * 0.72)
        e = Sculpt()
        if kind == 'point':
            e.path([root, root + C(-0.02, eh * 0.16 * y, eh * 0.6), root + C(-0.03, eh * 0.24 * y, eh * 1.12)], [ew * 0.62, ew * 0.42, ew * 0.08], 0.05)
            e.path([root + C(ew * 0.55, eh * 0.02 * y, eh * 0.06), root + C(ew * 0.38, eh * 0.18 * y, eh * 0.6), root + C(ew * 0.10, eh * 0.25 * y, eh * 1.05)], [ew * 0.48, ew * 0.30, ew * 0.02], 0.015, True)
        elif kind == 'flop':
            e.path([root + C(0, 0, -0.02), root + C(0.02, eh * 0.34 * y, eh * 0.22), root + C(0.08, eh * 0.62 * y, -eh * 0.18), root + C(0.12, eh * 0.66 * y, -eh * 0.62)], [ew * 0.40, ew * 0.42, ew * 0.40, ew * 0.12], 0.04)
        else:
            rot = (-0.45 * y, -0.15, 0.55 * y)
            cc = root + C(0, eh * 0.30 * y, eh * 0.45)
            e.ell(cc, (0.055 + ew * 0.12, ew, eh), rot)
            e.ell(cc + C(0.05 + ew * 0.16, 0.012 * y, 0.01), (0.055 + ew * 0.10, ew * 0.82, eh * 0.84), rot, 0.02, True)
        eo = e.mesh('ear', 0.016, skin)
        parts['head'].append(eo)
        v, _, nn = get_mesh(eo)
        inner = np.clip(nn[:, 0] * 1.6 - 0.2 + 0.4 * (kind == 'round'), 0, 1)[:, None] * (kind != 'flop')
        set_cols(eo.data, np.array(p.get('earout', base)) * (1 - inner) + np.array(p.get('earin', (0.34, 0.15, 0.13))) * inner)
        if p.get('earfur', True):
            P, N = scatter(eo, int(1100 * detail), rng, lambda P, N: (N[:, 0] < 0.35).astype(float))
            parts['head'].append(cards('earfur', P, N, np.tile(C(-0.1, 0.5 * y, 1) if kind != 'flop' else C(0.1, 0.5 * y, -1), (len(P), 1)), hf * 0.7 * (0.7 + 0.6 * rng.random(len(P))), 0.036 * big * np.ones(len(P)), colour(P, N, rng, 'ear'), fur, rng, lift=0.2, curl=0.2))

    # Legs.
    lr, paw = p['lr'], p['paw']
    claw = M.horn((0.22, 0.17, 0.12), (0.04, 0.03, 0.025), 0, -9, 9)
    for node, x, y0, z, y, fore in (('legFL', p['fx'], p['fy'], p['fz'], 1, 1), ('legFR', p['fx'], p['fy'], p['fz'], -1, 1), ('legBL', p['bx'], p['by'], p['bz'], 1, 0), ('legBR', p['bx'], p['by'], p['bz'], -1, 0)):
        a = C(x, y0 * y, z)
        if fore:
            j, k = C(x - z * 0.10, y0 * 1.03 * y, z * 0.55), C(x + z * 0.02, y0 * 1.05 * y, paw * 0.9)
        else:
            j, k = C(x + z * 0.20, y0 * 1.08 * y, z * 0.60), C(x - z * 0.22, y0 * 1.10 * y, z * 0.30)
        s = Sculpt().cap(a, j, lr * (1.25 if fore else 1.6), lr * 0.95, 0.06)
        s.cap(j, k, lr * 0.92, lr * 0.62, 0.05)
        f = C(k[0] + (0.02 if fore else z * 0.10), k[1], paw * 0.62)
        if not fore:
            s.cap(k, f, lr * 0.60, lr * 0.60, 0.04)
        s.ell(f + C(paw * 0.35, 0, 0), (paw * 1.05, paw * 0.85, paw * 0.62), k=0.05)
        for t in np.linspace(-0.62, 0.62, 4):
            q = f + C(paw * (1.15 - 0.35 * abs(t)), paw * t, -paw * 0.18)
            s.ell(q, (paw * 0.42, paw * 0.27, paw * 0.36), k=0.02)
            parts[node].append(tube('claw', [q + C(paw * 0.25, 0, 0.0), q + C(paw * 0.55, 0, 0.01), q + C(paw * 0.85, 0, -paw * 0.32)], paw * p.get('clawr', 0.13), claw, 7, taper=[1, 0.75, 0.08]))
        lo = s.mesh('leg', res * 0.75, skin)
        parts[node].append(lo)
        set_cols(lo.data, np.tile(p.get('pawskin', base), (len(lo.data.vertices), 1)))
        coat(lo, node, 1900, F * 0.5, lambda P: np.stack([-0.3 * np.ones(len(P)), 0 * P[:, 0], -np.ones(len(P))], 1), 0.05, lift=0.32, curl=0.3, mask=lambda P, N: (P[:, 2] > paw * p.get('bare', 0.9)).astype(float))

    # Tail.
    tp = [C(*q) for q in p['tail']]
    if p.get('tailfur'):
        s = Sculpt().path(tp, p['tailr'], 0.03)
        t = paint(s.mesh('tail', 0.022, skin))
        parts['tail'].append(t)
        ax = np.stack(tp)
        seg = np.diff(ax, axis=0)

        def flow(P):
            i = np.argmin(np.linalg.norm(P[:, None] - (ax[:-1] + ax[1:])[None] / 2, axis=2), axis=1)
            return seg[i]
        coat(t, 'tail', p.get('tn', 3600), p['tailfur'], flow, 0.06, lift=0.5, curl=0.3)
    else:
        t = tube('tail', tp, p['tailr'][0], M.vcol(0.6, 0.8, 55.0, 'tailskin'), 12, taper=[r / p['tailr'][0] for r in p['tailr']])
        parts['tail'].append(paint(t, p.get('tailskin', (0.30, 0.15, 0.13))))
    pivots = {'body': (0, 0, p['torso'][0][0][2]), 'head': tuple(hc - C(hr * 0.7, 0, 0)), 'tail': tuple(tp[0])}
    for k, x, yy, z, y in (('legFL', p['fx'], p['fy'], p['fz'], 1), ('legFR', p['fx'], p['fy'], p['fz'], -1), ('legBL', p['bx'], p['by'], p['bz'], 1), ('legBR', p['bx'], p['by'], p['bz'], -1)):
        pivots[k] = (x, yy * y, z)
    if p.get('extra'):
        p['extra'](parts, body, head, hc, hr, tip, rng, detail)
    return parts, pivots


def ramp3(m, a, b, c):
    m = np.clip(m, 0, 1)[:, None]
    a, b, c = map(np.array, (a, b, c))
    return np.where(m < 0.5, a + (b - a) * m * 2, b + (c - b) * (m - 0.5) * 2)


def coatcol(dark, mid, light, belly=None, bz=0.45, soft=0.10, scale=2.4, front=0.0):
    """Mottled coat with a paler underside."""
    def f(P, N, rng, node):
        c = ramp3(0.5 + 0.5 * fbm(P, scale, 3, 9) + 0.2 * rng.normal(size=len(P)), dark, mid, light)
        if belly is not None and node in ('body', 'head'):
            m = np.clip((bz + front * (P[:, 0] > 0.6) - P[:, 2]) / soft + 0.3 * rng.normal(size=len(P)), 0, 1)[:, None]
            c = c * (1 - m) + np.array(belly) * (0.7 + 0.5 * rng.random((len(P), 1))) * m
        return c
    return f


def rat(detail=1.0):
    return quad(dict(torso=[((0.35, 0, 0.62), (0.42, 0.40, 0.40)), ((-0.15, 0, 0.72), (0.55, 0.47, 0.50)), ((-0.60, 0, 0.62), (0.46, 0.48, 0.46))], ridge=0.85,
                     head=(0.98, 0, 0.72), hr=0.31, snout=(0.40, 0.20, 0.085, 0.13), eye=(0.42, 0.62, 0.30, 0.25), iris=(0.10, 0.015, 0.01), ear=('round', 0.17, 0.19, 0.62, 0.35), earfur=False, earout=(0.25, 0.14, 0.12), earin=(0.42, 0.20, 0.17),
                     fx=0.42, fy=0.27, fz=0.50, bx=-0.55, by=0.33, bz=0.50, lr=0.105, paw=0.12, pawskin=(0.36, 0.18, 0.15), bare=1.2, nose=(0.42, 0.16, 0.14), whisk=0.42, teeth=[(0.18, 0.05, 0.13, 0.022), (-0.18, 0.05, 0.13, 0.022)],
                     tail=[(-0.98, 0, 0.55), (-1.35, 0.10, 0.28), (-1.75, 0.02, 0.14), (-2.15, -0.22, 0.10), (-2.45, -0.10, 0.14)], tailr=[0.085, 0.066, 0.05, 0.034, 0.015],
                     fur=0.19, colour=coatcol((0.018, 0.015, 0.013), (0.066, 0.052, 0.043), (0.165, 0.128, 0.098), (0.22, 0.18, 0.15), 0.42)), detail, 2)


def cat(detail=1.0):
    plain = coatcol((0.10, 0.045, 0.015), (0.24, 0.115, 0.040), (0.38, 0.21, 0.085), (0.52, 0.41, 0.28), 0.62, 0.12, front=0.10)

    def tabby(P, N, rng, node):
        c = plain(P, N, rng, node)
        w = fbm(P, 1.6, 2, 4) * 1.1
        if node in ('body', 'tail'):
            s = np.sin((P[:, 0] + 0.22 * np.abs(P[:, 1]) + 0.10 * w) * 19)
        elif node == 'head':
            s = np.where(P[:, 2] > 1.35, np.sin(P[:, 1] * 52), np.sin((P[:, 2] * 1.0 + P[:, 0] * 0.4) * 34) * (P[:, 0] < 1.25))
        else:
            s = np.sin(P[:, 2] * 34)
        m = np.clip(s * 2.2 - 0.6 + 0.4 * rng.normal(size=len(P)), 0, 1)[:, None] * (0.25 + 0.75 * (P[:, 2:3] > 0.55))
        return c * (1 - 0.82 * m) + np.array((0.028, 0.013, 0.006)) * 0.82 * m
    return quad(dict(torso=[((0.45, 0, 0.92), (0.40, 0.33, 0.40)), ((-0.05, 0, 0.92), (0.55, 0.33, 0.36)), ((-0.62, 0, 0.92), (0.42, 0.35, 0.38))], ridge=1.05,
                     head=(1.05, 0, 1.24), hr=0.36, snout=(0.05, 0.20, 0.125, 0.12), ns=0.42, eye=(0.72, 0.46, 0.16, 0.27), eyaw=0.45, iris=(0.16, 0.24, 0.03), ear=('point', 0.22, 0.34, 0.55, 0.05), earout=(0.14, 0.07, 0.03),
                     fx=0.55, fy=0.21, fz=0.78, bx=-0.68, by=0.24, bz=0.82, lr=0.115, paw=0.135, pawskin=(0.34, 0.22, 0.13), nose=(0.42, 0.15, 0.13), whisk=0.46, teeth=[(0.42, 0.0, 0.085, 0.018), (-0.42, 0.0, 0.085, 0.018)], clawr=0.09,
                     tail=[(-0.98, 0, 0.98), (-1.32, 0.03, 0.88), (-1.62, 0.05, 1.10), (-1.72, 0.04, 1.50), (-1.58, 0.02, 1.78)], tailr=[0.10, 0.088, 0.08, 0.075, 0.055], tailfur=0.11,
                     fur=0.13, colour=tabby), detail, 3)


def possum(detail=1.0):
    base = coatcol((0.040, 0.036, 0.034), (0.125, 0.112, 0.102), (0.27, 0.245, 0.22), (0.44, 0.36, 0.27), 0.50)

    def col(P, N, rng, node):
        c = base(P, N, rng, node)
        if node == 'tail':
            m = np.clip((-1.25 - P[:, 0]) / 0.25, 0, 1)[:, None]
            c = c * (1 - m) + np.array((0.010, 0.008, 0.008)) * m
        if node == 'head':  # pale face with dark smudges round the eyes and down the muzzle
            m = np.clip(1 - np.abs(np.abs(P[:, 1]) - 0.17) / 0.10, 0, 1) * np.clip((P[:, 0] - 0.98) / 0.12, 0, 1)
            c = c * (1.35 - 1.05 * m[:, None])
        return c
    return quad(dict(torso=[((0.35, 0, 0.72), (0.42, 0.40, 0.42)), ((-0.15, 0, 0.80), (0.56, 0.48, 0.50)), ((-0.62, 0, 0.72), (0.48, 0.50, 0.48))], ridge=0.95,
                     head=(0.98, 0, 0.95), hr=0.35, snout=(0.20, 0.20, 0.10, 0.14), ns=0.75, eye=(0.58, 0.55, 0.20, 0.27), eyaw=0.6, iris=(0.12, 0.05, 0.02), ear=('round', 0.135, 0.25, 0.55, 0.25), earout=(0.08, 0.06, 0.055), earin=(0.40, 0.22, 0.19), earfur=False,
                     fx=0.45, fy=0.29, fz=0.56, bx=-0.58, by=0.36, bz=0.56, lr=0.125, paw=0.14, pawskin=(0.24, 0.13, 0.115), nose=(0.52, 0.22, 0.19), whisk=0.36, clawr=0.17, teeth=[(0.4, 0.1, 0.07, 0.016), (-0.4, 0.1, 0.07, 0.016)],
                     tail=[(-1.02, 0, 0.66), (-1.42, 0.05, 0.48), (-1.85, 0.0, 0.50), (-2.18, -0.05, 0.78), (-2.20, -0.05, 1.10)], tailr=[0.12, 0.14, 0.16, 0.15, 0.08], tailfur=0.21, tn=5200,
                     fur=0.22, colour=col), detail, 4)


def dog(detail=1.0):
    base = coatcol((0.030, 0.015, 0.008), (0.135, 0.068, 0.028), (0.29, 0.155, 0.066), (0.36, 0.25, 0.15), 0.70)

    def col(P, N, rng, node):
        c = base(P, N, rng, node)
        if node == 'head':  # dark muzzle
            m = np.clip((P[:, 0] - 1.42) / 0.12, 0, 1)[:, None]
            c = c * (1 - 0.8 * m)
        if node == 'body':  # dark saddle
            m = np.clip((P[:, 2] - 1.12 + 0.12 * fbm(P, 3, 2, 8)) / 0.14, 0, 1)[:, None]
            c = c * (1 - 0.75 * m)
        return c

    def extra(parts, body, head, hc, hr, tip, rng, detail):
        q, nn = wrap(bvh([body]), (0.80, 0, 1.19), (0.80, 0, 0.55), 40, 0.075)
        parts['body'].append(strap('collar', q, (0.80, 0, 0.55), 0.125, 0.035, M.leather((0.13, 0.014, 0.010))))
        for i in range(0, len(q), 3):
            d = q[i] - q.mean(0)
            d /= np.linalg.norm(d)
            parts['body'].append(lathe('spike', q[i] + d * 0.01, d, [(0, 0.036), (0.02, 0.036), (0.035, 0.028), (0.13, 0)], M.metal('steel'), 12))
    return quad(dict(torso=[((0.45, 0, 1.00), (0.44, 0.37, 0.46)), ((-0.05, 0, 1.02), (0.52, 0.31, 0.36)), ((-0.62, 0, 1.03), (0.38, 0.31, 0.36))], ridge=1.2, mane=0.6,
                     head=(1.15, 0, 1.38), hr=0.34, snout=(0.40, 0.215, 0.135, 0.13), eye=(0.68, 0.44, 0.26, 0.20), eyaw=0.45, iris=(0.34, 0.15, 0.03), ear=('flop', 0.26, 0.40, 0.55, 0.15), earout=(0.03, 0.016, 0.01),
                     fx=0.55, fy=0.24, fz=0.90, bx=-0.70, by=0.24, bz=0.92, lr=0.125, paw=0.155, pawskin=(0.10, 0.055, 0.03),
                     teeth=[(0.62, 0.02, 0.13, 0.028), (-0.62, 0.02, 0.13, 0.028), (0.60, 0.42, 0.07, 0.020), (-0.60, 0.42, 0.07, 0.020), (0.25, -0.08, 0.05, 0.016), (-0.25, -0.08, 0.05, 0.016)],
                     tail=[(-0.96, 0, 1.12), (-1.25, 0, 1.22), (-1.52, 0.02, 1.48), (-1.62, 0.03, 1.78)], tailr=[0.09, 0.07, 0.055, 0.03], tailfur=0.10, tn=2200,
                     fur=0.125, colour=col, extra=extra), detail, 5)


def stoat(detail=1.0, boss=False):
    chest = coatcol((0.045, 0.018, 0.007), (0.165, 0.070, 0.024), (0.30, 0.135, 0.048), (0.62, 0.52, 0.36), 0.52, 0.05) if not boss else coatcol((0.020, 0.011, 0.007), (0.085, 0.042, 0.022), (0.19, 0.10, 0.052), (0.66, 0.60, 0.50), 0.50, 0.08)

    def col(P, N, rng, node):
        c = chest(P, N, rng, node)
        if node in ('body', 'head') and True:
            m = np.clip((0.12 + 0.62 * np.clip((P[:, 0] - 0.75) / 0.4, 0, 1) - (P[:, 2] - 0.42)) / 0.06, 0, 1) * (P[:, 0] > 0.75)
            c = c * (1 - m[:, None]) + np.array((0.62, 0.52, 0.36)) * m[:, None]
        if node == 'tail':
            m = np.clip((-1.95 - P[:, 0]) / 0.08, 0, 1)[:, None]
            c = c * (1 - m) + np.array((0.008, 0.007, 0.007)) * m
        return c

    def ruff(parts, body, head, hc, hr, tip, rng, detail):
        # The Matriarch's winter ruff, and old scars.
        P, N = scatter(body, int(3400 * detail), rng, lambda P, N: ((P[:, 0] > 0.62) & (P[:, 0] < 1.02)).astype(float))
        big = 1 / math.sqrt(min(1, detail))
        parts['body'].append(cards('ruff', P, N, np.tile(C(-1, 0, -0.3), (len(P), 1)), 0.36 * (0.7 + 0.6 * rng.random(len(P))), 0.085 * big * np.ones(len(P)), C(0.66, 0.62, 0.56) * (0.65 + 0.5 * rng.random((len(P), 1))), M.feather('fur'), rng, lift=0.95, curl=0.7))
        th = bvh([head])
        for k in (-0.05, 0.0, 0.05):
            pts = []
            for t in np.linspace(0, 1, 6):
                q = Vector((hc[0] + hr * (0.95 - 0.8 * t), -hr * (0.42 + 0.30 * t) + k, hc[2] + 1.2))
                h = th.ray_cast(q, Vector((0, 0, -1)))
                if h[0] is not None:
                    pts.append(np.array(h[0]) + C(0, 0, 0.035))
            if len(pts) > 2:
                t = tube('scar', pts, 0.012, M.vcol(0.5, 0.2, 30.0, 'scar'), 6, taper=[0.2, 1, 0.2])
                set_cols(t.data, np.tile((0.42, 0.16, 0.13), (len(t.data.vertices), 1)))
                parts['head'].append(t)
    return quad(dict(torso=[((0.62, 0, 0.58), (0.40, 0.27, 0.29)), ((0.0, 0, 0.60), (0.62, 0.27, 0.28)), ((-0.72, 0, 0.58), (0.48, 0.31, 0.31))], ridge=0.72,
                     head=(1.25, 0, 0.88), hr=0.265, snout=(0.14, 0.165, 0.085, 0.08), ns=0.7, eye=(0.62, 0.56, 0.24, 0.24), eyaw=0.6, iris=(0.55, 0.06, 0.01) if boss else (0.05, 0.02, 0.01), ear=('round', 0.115, 0.125, 0.70, 0.25), earout=(0.10, 0.045, 0.02),
                     fx=0.70, fy=0.19, fz=0.46, bx=-0.78, by=0.23, bz=0.46, lr=0.088, paw=0.105, pawskin=(0.30, 0.20, 0.12), nose=(0.03, 0.015, 0.014), whisk=0.30, teeth=[(0.5, 0.0, 0.085, 0.017), (-0.5, 0.0, 0.085, 0.017)],
                     tail=[(-1.14, 0, 0.60), (-1.48, 0.03, 0.56), (-1.85, 0.02, 0.66), (-2.22, 0.0, 0.86)], tailr=[0.085, 0.075, 0.07, 0.055], tailfur=0.17 if boss else 0.14,
                     fur=0.15 if boss else 0.105, colour=col, extra=ruff if boss else None), detail, 6)


def boar(detail=1.0):
    def extra(parts, body, head, hc, hr, tip, rng, detail):
        big = 1 / math.sqrt(min(1, detail))
        # Mane: stiff bristles standing along the spine.
        P, N = scatter(body, int(5200 * detail), rng, lambda P, N: np.clip((N[:, 2] - 0.72) * 6, 0, 1) * (np.abs(P[:, 1]) < 0.20))
        parts['body'].append(cards('mane', P, N, np.tile(C(-1, 0, 0.25), (len(P), 1)), (0.30 + 0.16 * np.clip(P[:, 0], -0.5, 0.8)) * (0.7 + 0.6 * rng.random(len(P))), 0.07 * big * np.ones(len(P)), C(0.030, 0.018, 0.012) * (0.6 + 1.6 * rng.random((len(P), 1)) ** 2), M.feather('fur'), rng, lift=1.05, curl=0.45))
        for y in (1, -1):  # tusks: two a side
            a = tip + C(-0.17, 0.155 * y, -0.05)
            ivory = M.horn((0.72, 0.62, 0.44), (0.30, 0.20, 0.10), 2, 0.55, 1.0)
            parts['head'].append(tube('tusk', [a + C(0, 0, -0.05), a + C(0.05, 0.12 * y, 0.02), a + C(0.05, 0.20 * y, 0.19), a + C(-0.03, 0.18 * y, 0.38)], 0.052, ivory, 12, taper=[1, 1, 0.75, 0.06], up=(1, 0, 0)))
            a = tip + C(-0.34, 0.165 * y, 0.02)
            parts['head'].append(tube('tusk2', [a, a + C(0.02, 0.09 * y, 0.04), a + C(-0.02, 0.12 * y, 0.17)], 0.038, ivory, 10, taper=[1, 0.8, 0.1], up=(1, 0, 0)))
        # An old snapped arrow and a broken chain collar: it has survived hunters.
        q, nn = wrap(bvh([body]), (0.72, 0, 0.98), (0.93, 0, 0.20), 34, 0.13)
        for i, c in enumerate(q):
            t = q[(i + 1) % len(q)] - q[i - 1]
            t /= np.linalg.norm(t)
            o = (c - q.mean(0)) / np.linalg.norm(c - q.mean(0))
            s = np.cross(t, o) if i % 2 else o
            L, W2 = np.linalg.norm(q[(i + 1) % len(q)] - c) * 0.88, 0.052
            parts['body'].append(tube('link', [c + t * L * math.cos(a) * 0.95 + s * W2 * math.sin(a) for a in np.linspace(0, 2 * math.pi, 9)[:-1]], 0.017, M.metal('rust'), 7, cyclic=True, up=np.cross(t, s)))
    return quad(dict(torso=[((0.42, 0, 1.00), (0.56, 0.52, 0.60)), ((-0.15, 0, 0.98), (0.62, 0.50, 0.54)), ((-0.68, 0, 0.92), (0.46, 0.44, 0.46))], ridge=1.25,
                     head=(1.18, 0, 0.98), hr=0.42, snout=(0.52, 0.29, 0.175, 0.22), ns=1.02, eye=(0.50, 0.60, 0.32, 0.14), eyaw=0.8, iris=(0.55, 0.12, 0.01), ear=('point', 0.22, 0.32, 0.72, 0.30), earout=(0.045, 0.028, 0.02), earin=(0.17, 0.08, 0.065),
                     fx=0.52, fy=0.30, fz=0.72, bx=-0.72, by=0.28, bz=0.72, lr=0.145, paw=0.15, pawskin=(0.03, 0.022, 0.018), bare=1.6, nose=(0.17, 0.075, 0.062), clawr=0.22, teeth=None,
                     tail=[(-1.10, 0, 1.05), (-1.28, 0.03, 0.92), (-1.36, 0.06, 0.70), (-1.33, 0.05, 0.52)], tailr=[0.055, 0.04, 0.03, 0.03], tailfur=0.09, tn=900,
                     fur=0.18, fw=0.06, colour=coatcol((0.010, 0.007, 0.006), (0.050, 0.030, 0.020), (0.140, 0.085, 0.052), (0.05, 0.034, 0.026), 0.62), extra=extra), detail, 7)


def hog(detail=1.0, boss=False):
    """Hedgehog: a dome of real spines over a furry skirt and face; plus the curled ball."""
    rng = np.random.default_rng(8)
    parts = {k: [] for k in ('body', 'head', 'legFL', 'legFR', 'legBL', 'legBR', 'ball')}
    skin, fur = M.vcol(0.8, 0.3, 40.0, 'skin'), M.feather('fur')
    big = 1 / math.sqrt(min(1, detail))
    tint = C(0.050, 0.032, 0.022) if not boss else C(0.034, 0.022, 0.017)

    def spines(o, n, ln, r, mask, flow, node, lift=0.95):
        P, N = scatter(o, int(n * max(detail, 0.16)), rng, mask)
        k = 5
        D = flow(P)
        D = D - (D * N).sum(1, keepdims=True) * N
        D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
        d = N * math.sin(lift) + D * math.cos(lift) + rng.normal(0, 0.16, P.shape)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        u1 = np.cross(d, C(0.3, 0.5, 0.81))
        u1 /= np.linalg.norm(u1, axis=1, keepdims=True)
        u2 = np.cross(d, u1)
        L = ln * (0.75 + 0.5 * rng.random(len(P)))
        rr = r * (1 / math.sqrt(max(detail, 0.16))) ** 0.8
        prof = [(0, 1.0, 0.35), (0.35, 1.15, 0.55), (0.62, 0.95, 2.6), (0.82, 0.55, 6.0), (1.0, 0.03, 7.5)]
        V, K = [], []
        shade = (0.7 + 0.6 * rng.random(len(P)))[:, None]
        for t, w, b in prof:
            for j in range(k):
                a = 2 * math.pi * j / k
                V.append(P + d * (L * t)[:, None] + (u1 * math.cos(a) + u2 * math.sin(a)) * rr * w)
                K.append(np.minimum(np.array([1, 0.86, 0.68]) * tint * b * 1.3 * shade + 0, 0.75))
        m = len(prof) * k
        V, K = np.stack(V, 1).reshape(-1, 3), np.stack(K, 1).reshape(-1, 3)
        q = np.array([[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(len(prof) - 1) for j in range(k)])
        F = (q[None] + (np.arange(len(P)) * m)[:, None, None]).reshape(-1, 4)
        parts[node].append(mesh_obj('spines', V, F, M.vcol(0.45, 0.0, 30.0, 'spine'), cols=K))

    b = Sculpt().ell((-0.08, 0, 0.62), (0.86, 0.68, 0.58)).ell((-0.30, 0, 0.55), (0.66, 0.66, 0.50), k=0.2)
    body = b.mesh('body', 0.03, skin)
    set_cols(body.data, np.tile((0.035, 0.024, 0.018), (len(body.data.vertices), 1)))
    parts['body'].append(body)
    edge = lambda P: 0.40 + 0.42 * np.clip((P[:, 0] - 0.25) / 0.45, 0, 1)
    spines(body, 5200, 0.34, 0.0135, lambda P, N: (P[:, 2] > edge(P)).astype(float), lambda P: P - C(0.9, 0, 0.55), 'body')
    skirt = lambda P, N, r, node: ramp3(0.5 + 0.5 * fbm(P, 3, 3, 2) + 0.2 * r.normal(size=len(P)), (0.07, 0.045, 0.03), (0.21, 0.145, 0.095), (0.40, 0.30, 0.20))
    P, N = scatter(body, int(4200 * detail), rng, lambda P, N: (P[:, 2] < edge(P) + 0.05).astype(float))
    parts['body'].append(cards('skirt', P, N, np.tile(C(-0.8, 0, -0.7), (len(P), 1)), 0.17 * (0.7 + 0.6 * rng.random(len(P))), 0.055 * big * np.ones(len(P)), skirt(P, N, rng, 'body'), fur, rng))
    hc, hr = C(0.78, 0, 0.52), 0.30
    tip = hc + C(0.52, 0, -0.10)
    h = Sculpt().ell(hc, (0.32, 0.31, 0.30)).cap(hc + C(0.12, 0, -0.03), tip, 0.20, 0.062, 0.1)
    ec = hc + C(0.19, 0.155, 0.09)
    er = 0.062 if not boss else 0.068
    for y in (1, -1):
        h.ell((ec[0], ec[1] * y, ec[2]), (er,) * 3, k=0.02, cut=True)
        h.cap((ec[0] + 0.06, (ec[1] - 0.05) * y, ec[2] + 0.045), (ec[0] - 0.04, (ec[1] + 0.05) * y, ec[2] + 0.085), 0.035, 0.04, 0.03)
    head = h.mesh('head', 0.018, skin)
    set_cols(head.data, np.tile((0.09, 0.06, 0.04), (len(head.data.vertices), 1)))
    parts['head'] += [head] + eyes(ec, er, (0.55, 0.07, 0.01) if boss else (0.04, 0.02, 0.01), 0.7, er * 0.3)
    P, N = scatter(head, int(5200 * detail), rng, lambda P, N: ((np.linalg.norm(np.stack([P[:, 0] - ec[0], np.abs(P[:, 1]) - ec[1], P[:, 2] - ec[2]], 1), axis=1) > er * 1.15) & (P[:, 0] < tip[0] + 0.02)).astype(float))
    c = skirt(P, N, rng, 'head') * (1 - 0.75 * np.clip((P[:, 0] - 0.98) / 0.15, 0, 1) * (P[:, 2] > 0.45))[:, None]
    parts['head'].append(cards('facefur', P, N, P - (tip + C(0.2, 0, 0)), 0.085 * (0.6 + 0.6 * rng.random(len(P))), 0.034 * big * np.ones(len(P)), c, fur, rng, lift=0.4, curl=0.3))
    nose = Sculpt().ell(tip + C(0.055, 0, 0.012), (0.055, 0.062, 0.050)).mesh('nose', 0.010, M.vcol(0.25, 0.2, 60.0, 'nose'))
    set_cols(nose.data, np.tile((0.012, 0.009, 0.009), (len(nose.data.vertices), 1)))
    parts['head'].append(nose)
    for y in (1, -1):
        cc = hc + C(-0.02, 0.24 * y, 0.20)
        e = Sculpt().ell(cc, (0.05, 0.095, 0.105), (0, 0, 0.6 * y)).ell(cc + C(0.05, 0.02 * y, 0), (0.045, 0.075, 0.085), (0, 0, 0.6 * y), 0.015, True).mesh('ear', 0.013, skin)
        set_cols(e.data, np.tile((0.22, 0.12, 0.09), (len(e.data.vertices), 1)))
        parts['head'].append(e)
    if boss:
        # The Giant Hedgehog wears the coast: barnacles, a strand of kelp and driftwood between its spines.
        t = bvh([body])
        for i in range(26):
            a, z = rng.random() * 6.28, 0.62 + 0.45 * rng.random()
            d = C(math.cos(a), math.sin(a), (z - 0.4) * 1.4)
            d /= np.linalg.norm(d)
            hit = t.ray_cast(Vector(C(-0.08, 0, 0.6) + d * 3), Vector(-d))
            if hit[0] is not None:
                r = 0.055 + 0.05 * rng.random()
                o = lathe('barnacle', np.array(hit[0]) + d * 0.20, d, [(-0.12, r * 1.25), (0.02, r * 1.0), (r * 1.3, r * 0.52), (r * 1.25, r * 0.36), (r * 0.4, r * 0.25)], M.horn((0.55, 0.52, 0.46), (0.22, 0.21, 0.19), 2, -9, 0.4), 9)
                parts['body'].append(o)
        for k in range(3):
            pts = [np.array(t.ray_cast(Vector((-0.55 + 0.42 * k + 0.12 * math.sin(y * 4 + k), y, 3)), Vector((0, 0, -1)))[0]) + C(0, 0, 0.33 + 0.04 * math.sin(9 * y)) for y in np.linspace(-0.52, 0.52, 10)]
            parts['body'].append(strap('kelp', np.array(pts), (1, 0, 0.1), np.interp(np.linspace(0, 1, 10), [0, 0.5, 1], [0.05, 0.13, 0.04]), 0.012, M.leather((0.035, 0.045, 0.012)), cyclic=False, bevel=0))
    piv = {'body': (0, 0, 0.5), 'head': (0.55, 0, 0.5), 'ball': (0, 0, 0)}
    claw = M.horn((0.22, 0.17, 0.12), (0.04, 0.03, 0.025), 0, -9, 9)
    for node, x, y in (('legFL', 0.48, 1), ('legFR', 0.48, -1), ('legBL', -0.52, 1), ('legBR', -0.52, -1)):
        a = C(x, 0.38 * y, 0.34)
        f = C(x + 0.05, 0.43 * y, 0.07)
        s = Sculpt().cap(a, f, 0.10, 0.075, 0.05).ell(f + C(0.05, 0, 0), (0.13, 0.095, 0.065), k=0.04)
        for t in (-0.6, -0.2, 0.2, 0.6):
            q = f + C(0.15 - 0.03 * abs(t), 0.11 * t, -0.01)
            s.ell(q, (0.045, 0.026, 0.035), k=0.02)
            parts[node].append(tube('claw', [q + C(0.02, 0, 0), q + C(0.07, 0, 0.01), q + C(0.12, 0, -0.045)], 0.017, claw, 6, taper=[1, 0.7, 0.08]))
        o = s.mesh('leg', 0.018, skin)
        set_cols(o.data, np.tile((0.16, 0.095, 0.07), (len(o.data.vertices), 1)))
        parts[node].append(o)
        piv[node] = tuple(a)
    bl = Sculpt().ell((0, 0, 0), (0.62, 0.62, 0.62)).mesh('ballcore', 0.04, skin)
    set_cols(bl.data, np.tile((0.03, 0.02, 0.015), (len(bl.data.vertices), 1)))
    parts['ball'].append(bl)
    spines(bl, 5600, 0.32, 0.0135, None, lambda P: np.cross(P, C(0, 1, 0)), 'ball', 1.15)
    return parts, piv


ALL = {'rat': rat, 'cat': cat, 'possum': possum, 'dog': dog, 'stoat': stoat, 'matriarch': lambda d=1.0: stoat(d, True), 'hedgehog': hog, 'bighog': lambda d=1.0: hog(d, True), 'boar': boar}
