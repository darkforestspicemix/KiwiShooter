"""The introduced predators, each from its measurements, on the four-legged builder in rigged.py. python beasts.py rat dog:1024"""
import math

import numpy as np

import mats as M
from coat import smooth
from kit import *
from rigged import A, cat, four_legs, main, spines, spots

IVORY = ((0.92, 0.87, 0.72), (0.72, 0.62, 0.42), 2, -9, -8)


def ramp(m, *stops):
    m = np.clip(m, 0, 1)
    c = np.array(stops, float)
    x = np.linspace(0, 1, len(c))
    return np.stack([np.interp(m, x, c[:, k]) for k in range(3)], 1)


def mix(c, d, k):
    k = np.asarray(k, float)[:, None]
    return c * (1 - k) + (np.array(d, float) if np.ndim(d) == 1 else d) * k


def coatfn(dark, mid, light, belly, bz, soft=0.10, extra=None, scale=1.8):
    """Mottled coat with a paler underside; extra(P, c, tone, h, t, l) adds the animal's own markings."""
    def f(P, tone, N, h, t, l):
        c = ramp(0.52 + 0.40 * fbm(P, scale, 2, 9) + 0.13 * tone, dark, mid, light)
        c = mix(c, belly, smooth(P[:, 2] - 0.03 * tone, bz + soft, bz - soft) * (1 - l) * (1 - h) * (1 - t))
        return extra(P, c, tone, h, t, l) if extra else c
    return f


def beast(name, size, *, torso, head, hr, snout, eye, legs, tail, tailr, colour, nose=(0.03, 0.016, 0.015), nosesize=0.05, iris=(0.2, 0.08, 0.02), slit=False, jaw=0.0, cheeks=1.0, brow=1.0, disc=0.0,
          teeth=(), whisk=0.0, ear=None, tufts=(), marks=None, extra=None, neck=(0.3, 0.3), neckat=None, lids=(0.05, 0.03, 0.02), hoof=False, **kw):
    hc, r = A(*head), hr
    sl, s0, s1, drop = snout
    tip = hc + A(r * 0.72 + sl, 0, -drop)
    ex, ey, ez, er, yaw = eye
    fx, fy, fz, bx, by, bz, lr, paw = legs
    jaw0, jaw1 = hc + A(r * 0.22, 0, -r * 0.44), tip + A(-sl * 0.28 - s1 * 0.2, 0, -s1 * 0.95 - jaw)
    jr = s1 * (0.62 if jaw else 0.55)
    nz = tip + A(s1 * 0.82, 0, s1 * 0.30 * (not disc))

    def face(b, c, r):
        b.cap(c + A(r * 0.42, 0, -drop * 0.35), tip, s0, s1, 0.09)
        b.cap(jaw0, jaw1, s0 * 0.62, jr, 0.02 if jaw else 0.04)
        for y in (1, -1):
            b.ell(c + A(r * 0.30, r * 0.56 * y, -r * 0.26), (r * 0.50 * cheeks, r * 0.46 * cheeks, r * 0.46 * cheeks), k=0.10)
            e = c + A(ex * r, ey * r * y, ez * r)
            b.cap(e + A(er * 0.95, -er * 0.95 * y, er * 0.70), e + A(-er * 0.45, er * 0.95 * y, er * 1.45), r * 0.13 * brow, r * 0.12 * brow, 0.06)
        if disc:
            b.ell(tip + A(s1 * 0.75, 0, 0), (s1 * 0.30, disc, disc * 0.86), k=0.03)
            for y in (1, -1):
                b.ell(tip + A(s1 * 1.05, disc * 0.42 * y, 0.01), (0.035, disc * 0.20, disc * 0.28), k=0.01, cut=True)
        else:
            b.ell(nz, (nosesize * 0.95, nosesize * 1.12, nosesize * 0.85), k=0.015)

    def paint(P, N, col, c, r, J):
        # Nose, nostrils, what shows of the mouth, and dark rims round the eyes.
        if disc:
            col = mix(col, A(*nose) * (0.8 + 0.4 * fbm(P, 16, 2, 5))[:, None], smooth(P[:, 0], tip[0] + s1 * 0.50, tip[0] + s1 * 0.62))
            for y in (1, -1):
                col = mix(col, (0.012, 0.006, 0.006), smooth(np.linalg.norm((P - (tip + A(s1 * 1.0, disc * 0.42 * y, 0.01))) / A(1, disc * 0.24, disc * 0.32), axis=1), 1.05, 0.85) * (P[:, 0] > tip[0] + s1 * 0.6))
        else:
            col = mix(col, nose, smooth(np.linalg.norm((P - nz) / A(1.0, 1.18, 0.95), axis=1), nosesize * 1.22, nosesize * 1.02))
            for y in (1, -1):
                col = mix(col, (0.006, 0.003, 0.003), smooth(np.linalg.norm(P - (nz + A(nosesize * 0.80, nosesize * 0.52 * y, -nosesize * 0.05)), axis=1), nosesize * 0.34, nosesize * 0.22))
        ab = jaw1 - jaw0
        t = np.clip(((P - jaw0) @ ab) / (ab @ ab), 0, 1)
        below = np.linalg.norm(P - (jaw0 + t[:, None] * ab), axis=1)
        rad = s0 * 0.62 + (jr - s0 * 0.62) * t
        inside = (np.abs(P[:, 1]) < (rad + 0.02) * 0.80) * (P[:, 0] > jaw0[0] + 0.12)
        if jaw:
            col = mix(col, (0.20, 0.035, 0.035), inside * smooth(N[:, 2], 0.25, 0.60) * (below < rad * 1.35))
            col = mix(col, (0.07, 0.014, 0.016), inside * smooth(N[:, 2], -0.35, -0.70) * (P[:, 2] > jaw0[2] + t * ab[2] + rad * 0.5))
        d = np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - J['eye'], axis=1)
        col = mix(col, (0.020, 0.011, 0.009), 0.9 * smooth(d, er * 1.45, er * 1.12))
        return marks(P, N, col) if marks else col

    def mouth(c, r, J, rng):
        out = []
        for x, y, ln, w, up in teeth:  # along the snout from its tip, across, length, thickness; up: from the lower jaw
            for s in (1, -1):
                if up:
                    a = jaw1 + A(-sl * x, jr * y * s, jr * 0.45)
                    pts = [a, a + A(0.01, 0, ln * 0.6), a + A(-0.01, 0, ln)]
                else:
                    a = tip + A(-sl * x, s1 * y * s, -s1 * 0.52)
                    pts = [a, a + A(0.012, 0, -ln * 0.6), a + A(-0.01, 0, -ln)]
                out.append((tube('tooth', pts, w, M.horn(*IVORY), 7, taper=[1, 0.82, 0.12], up=(1, 0, 0)), 'jaw' if up else 'head'))
        for y in (1, -1) if whisk else ():
            for i in range(4):
                q = tip + A(-sl * 0.10 - s1 * 0.1, s1 * 0.85 * y, -s1 * (0.05 + 0.18 * i))
                d = A(-0.35 + 0.1 * i, 1.0 * y, 0.30 - 0.22 * i)
                o = tube('whisker', [q, q + d * whisk * 0.5, q + d * whisk + A(0, 0, -0.04)], 0.0062, M.vcol(0.5, 0.0, 10.0, 'whisker'), 4, taper=[1, 0.7, 0.15])
                set_cols(o.data, np.tile((0.72, 0.68, 0.62), (len(o.data.vertices), 1)))
                out.append((o, 'head'))
        return out

    fz2, bz2 = fz * 0.57, bz * 0.63
    back = np.mean([c[2] for c, _ in torso])
    pos = dict(hips=(bx + 0.04, 0, torso[-1][0][2] + 0.05), spine=(bx * 0.25, 0, back + 0.05), chest=(fx * 0.55, 0, torso[0][0][2] + 0.04), neck=neckat or ((torso[0][0][0] + hc[0]) / 2 - 0.06, 0, (torso[0][0][2] + hc[2]) / 2),
               skull=(hc[0] - r * 0.45, 0, hc[2] - r * 0.15), jaw=tuple(jaw0), ear=tuple(hc + A(*ear['at']) * r), eye=tuple(hc + A(ex, ey, ez) * r),
               upper=(fx, fy, fz), lower=(fx - fz * 0.12, fy * 1.08, fz2), paw=(fx - fz * 0.02, fy * 1.08, paw * 0.78),
               thigh=(bx - 0.02, by, bz), shin=(bx + bz * 0.17, by * 1.14, bz2), hock=(bx - bz * 0.23, by * 1.14, bz * 0.36), toes=(bx - bz * 0.11, by * 1.14, paw * 0.68))
    if hoof:
        kw.update(toes=(-0.42, 0.42), claws=0)
    four_legs(name, dict(torso=torso, girth=float(np.mean([q[1] for _, q in torso])), head=tuple(hc), hr=r, neck=neck, er=er, eyaw=yaw, face=face, marks=paint, mouth=mouth,
                         tufts=lambda c, r, J, tl: tufts(c, r, J, tl) if callable(tufts) else tufts, colour=colour, eye=lambda: M.cateye(iris) if slit else M.eye(iris), nose=tuple(nz), nosesize=0.02 if disc else nosesize,
                         ear=ear['dims'], earkind=ear['kind'], pink=ear.get('pink', (0.45, 0.20, 0.16)), **({'earcol': ear['col']} if 'col' in ear else {}), lidcol=lids, lr=lr, paw=paw, tail=tail, tailr=tailr,
                         joints=pos, extra=extra, jawline=(jaw0 + ab_mid(jaw0, jaw1), jaw1, jr) if jaw else None, **kw), size)


ab_mid = lambda a, b: (b - a) * 0.35
near = lambda P, c, r: np.linalg.norm(P - np.array(c, float), axis=1) < r


def rat(size=1024):
    pink = A(0.42, 0.19, 0.155)

    def own(P, c, tone, h, t, l):
        c = mix(c, pink * 0.80, np.maximum(t * smooth(P[:, 0], -1.00, -1.12), P[:, 0] < -1.3))  # a bare, ringed tail and bare feet
        return mix(c, pink, l * smooth(P[:, 2], 0.22, 0.15))
    beast('rat', size, torso=[((0.36, 0, 0.63), (0.42, 0.38, 0.39)), ((-0.12, 0, 0.74), (0.54, 0.45, 0.48)), ((-0.58, 0, 0.64), (0.46, 0.46, 0.45))], ridge=0.86,
          head=(0.92, 0, 0.76), hr=0.375, snout=(0.32, 0.225, 0.105, 0.13), eye=(0.68, 0.52, 0.30, 0.082, 0.62), iris=(0.62, 0.05, 0.015), brow=0.9, neck=(0.33, 0.31),
          legs=(0.44, 0.26, 0.50, -0.52, 0.32, 0.50, 0.105, 0.135), nose=(0.50, 0.17, 0.15), nosesize=0.058, whisk=0.36, teeth=[(-0.10, 0.22, 0.13, 0.030, 0)], jaw=0.03,
          ear=dict(at=(-0.12, 0.62, 0.66), kind='round', dims=(0.34, 0.36, 0.50, 0.03), col=(0.22, 0.12, 0.10), pink=(0.60, 0.26, 0.21)), slant=0.55, lidup=24, lids=(0.045, 0.032, 0.028),
          tail=[(-0.98, 0, 0.56), (-1.36, 0.08, 0.30), (-1.76, 0.02, 0.15), (-2.12, -0.16, 0.12), (-2.42, -0.06, 0.20)], tailr=[0.095, 0.078, 0.062, 0.050, 0.034], taillen=0.42,
          fur=0.20, aspect=0.40, relief=0.085, budget=8500, colour=coatfn((0.020, 0.016, 0.014), (0.085, 0.062, 0.048), (0.20, 0.150, 0.110), (0.33, 0.26, 0.21), 0.44, extra=own),
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] > -0.55) * (P[:, 0] < 0.55) * (N[:, 2] > 0.88) * (np.abs(P[:, 1]) < 0.13), 26, 0.07, 0.22, 0.10, A(-1, 0, 0.1), 0.38, 0.22),
              (lambda P, N: (np.abs(P[:, 1]) > 0.22) * (P[:, 0] < -0.45) * (P[:, 2] < 0.60) * (P[:, 2] > 0.32) * (N[:, 0] < 0.1), 14, 0.10, 0.19, 0.11, A(-0.7, 0, -0.8), 0.24, 0.15)])


def possum(size=1024):
    def own(P, c, tone, h, t, l):
        c = mix(c, (0.012, 0.010, 0.010), t * smooth(P[:, 0], -1.30, -1.55))
        c = mix(c, (0.50, 0.41, 0.30), h * smooth(P[:, 2], 0.98, 0.84) * 0.9)
        side = np.abs(P[:, 1])
        a, b = A(1.22, 0.235, 1.09), A(1.42, 0.085, 0.93)  # a bandit's mask: from the eyes down to the nose
        q = P * A(1, 0, 1) + side[:, None] * A(0, 1, 0)
        s = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        smudge = smooth(np.linalg.norm(q - (a + s[:, None] * (b - a)), axis=1) / (0.185 - 0.11 * s), 1.1, 0.8)
        c = mix(c, (0.030, 0.024, 0.022), 0.88 * h * smudge)
        c = mix(c, (0.44, 0.39, 0.33), h * smooth(side, 0.10, 0.04) * smooth(P[:, 0], 1.10, 1.22) * 0.75)
        return mix(c, (0.34, 0.17, 0.14), l * smooth(P[:, 2], 0.20, 0.13))
    beast('possum', size, torso=[((0.34, 0, 0.74), (0.44, 0.40, 0.42)), ((-0.14, 0, 0.82), (0.56, 0.47, 0.50)), ((-0.60, 0, 0.74), (0.48, 0.49, 0.47))], ridge=0.95,
          head=(0.94, 0, 0.98), hr=0.43, snout=(0.13, 0.235, 0.125, 0.14), eye=(0.72, 0.50, 0.20, 0.110, 0.50), iris=(0.42, 0.16, 0.02), brow=0.85, neck=(0.34, 0.33),
          legs=(0.45, 0.28, 0.58, -0.56, 0.35, 0.58, 0.125, 0.155), nose=(0.56, 0.22, 0.19), nosesize=0.075, whisk=0.30, teeth=[(0.10, 0.42, 0.11, 0.024, 0)], claws=0.16, jaw=0.02,
          ear=dict(at=(-0.10, 0.56, 0.72), kind='round', dims=(0.27, 0.46, 0.42, 0.05), col=(0.12, 0.09, 0.08), pink=(0.56, 0.30, 0.25)), slant=0.35, lidup=30, lids=(0.09, 0.075, 0.065),
          tail=[(-1.00, 0, 0.70), (-1.40, 0.03, 0.54), (-1.80, 0.0, 0.58), (-2.10, -0.03, 0.86), (-2.12, -0.03, 1.22)], tailr=[0.13, 0.17, 0.20, 0.19, 0.09], taillen=1.0,
          fur=0.23, aspect=0.42, relief=0.095, budget=9000, colour=coatfn((0.050, 0.045, 0.043), (0.150, 0.135, 0.125), (0.31, 0.285, 0.26), (0.55, 0.45, 0.33), 0.52, extra=own),
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] < -1.30), 34, 0.10, 0.26, 0.15, lambda P: np.stack([-0.2 - 0.6 * (P[:, 2] < 0.8), 0 * P[:, 0], 0.2 + 1.0 * (P[:, 0] < -1.9)], 1), 0.40, 0.20),
              (lambda P, N: (P[:, 0] > 0.55) * (P[:, 0] < 0.90) * (np.abs(P[:, 1]) < 0.30) * (P[:, 2] < 0.80) * (N[:, 0] > 0.2), 12, 0.10, 0.22, 0.14, A(-0.25, 0, -1), 0.22, 0.15),
              (lambda P, N: (P[:, 0] > -0.55) * (P[:, 0] < 0.45) * (N[:, 2] > 0.90) * (np.abs(P[:, 1]) < 0.12), 18, 0.09, 0.22, 0.13, A(-1, 0, 0.1), 0.34, 0.22)])


def dog(size=1024):
    black = A(0.022, 0.014, 0.010)

    def own(P, c, tone, h, t, l):
        saddle = smooth(P[:, 2] + 0.10 * fbm(P, 3, 2, 8) + 0.03 * tone, 1.03, 1.13) * (1 - h) * (1 - l)
        c = mix(c, black, 0.95 * np.maximum(saddle, t * smooth(P[:, 0], -1.05, -1.3)))
        c = mix(c, (0.62, 0.50, 0.36), smooth(P[:, 0], 0.62, 0.74) * smooth(np.abs(P[:, 1]), 0.20, 0.13) * (P[:, 2] < 1.02) * (1 - h))
        c = mix(c, black, 0.92 * h * smooth(P[:, 0] + 0.02 * tone, 1.36, 1.46))
        return mix(c, (0.55, 0.42, 0.28), 0.8 * h * smooth(np.linalg.norm(np.abs(P) * A(0, 1, 0) + P * A(1, 0, 1) - A(1.40, 0.13, 1.60), axis=1), 0.060, 0.040))

    def gear(body, rig, rng):
        c0, ax = (0.80, 0, 1.16), (0.80, 0, 0.62)
        q, _ = wrap(bvh([body]), c0, ax, 40, 0.035)
        red, steel = M.leather((0.30, 0.018, 0.012)), M.metal('steel')
        out = [(strap('collar', q, ax, 0.135, 0.040, red), 'neck')]
        for i in range(0, len(q), 3):
            d = (q[i] - q.mean(0)) / np.linalg.norm(q[i] - q.mean(0))
            out.append((lathe('spike', q[i] + d * 0.012, d, [(0, 0.040), (0.02, 0.040), (0.035, 0.030), (0.15, 0)], steel, 10), 'neck'))
        return out
    beast('dog', size, torso=[((0.42, 0, 1.00), (0.46, 0.40, 0.47)), ((-0.06, 0, 1.02), (0.52, 0.32, 0.36)), ((-0.62, 0, 1.03), (0.38, 0.33, 0.36))], ridge=1.15,
          head=(1.12, 0, 1.38), hr=0.40, snout=(0.32, 0.255, 0.180, 0.13), eye=(0.80, 0.42, 0.24, 0.088, 0.40), iris=(0.85, 0.42, 0.03), brow=1.1, neck=(0.33, 0.29), jaw=0.085,
          legs=(0.52, 0.25, 0.90, -0.68, 0.24, 0.92, 0.130, 0.175), nosesize=0.082, teeth=[(0.12, 0.62, 0.15, 0.034, 0), (0.42, 0.72, 0.085, 0.026, 0), (0.62, 0.76, 0.07, 0.024, 0), (0.02, 0.62, 0.11, 0.028, 1), (0.28, 0.78, 0.07, 0.022, 1)],
          ear=dict(at=(-0.05, 0.60, 0.74), kind='flop', dims=(0.29, 0.58, 0.46, 0.0), col=(0.035, 0.020, 0.014), pink=(0.40, 0.18, 0.14)), slant=0.60, lidup=18, lids=(0.10, 0.050, 0.022),
          tail=[(-0.96, 0, 1.14), (-1.24, 0, 1.24), (-1.50, 0.02, 1.48), (-1.62, 0.03, 1.76), (-1.62, 0.03, 1.96)], tailr=[0.095, 0.080, 0.065, 0.052, 0.036], taillen=0.9,
          fur=0.145, aspect=0.40, relief=0.070, budget=8500, colour=coatfn((0.095, 0.042, 0.014), (0.26, 0.125, 0.042), (0.42, 0.225, 0.085), (0.50, 0.37, 0.23), 0.74, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [(lambda P, N: (P[:, 0] > -0.75) * (P[:, 0] < 0.62) * (N[:, 2] > 0.90) * (np.abs(P[:, 1]) < 0.09), 30, 0.055, 0.17, 0.09, A(-1, 0, 0.15), 0.52, 0.30)])


def stoat(size=1024, boss=False):
    white = A(0.74, 0.64, 0.48) if not boss else A(0.78, 0.76, 0.72)

    def own(P, c, tone, h, t, l):
        # A clean white bib from chin to belly.
        line = 0.42 + 0.44 * smooth(P[:, 0], 0.55, 1.10) + 0.02 * tone
        c = mix(c, white, smooth(P[:, 2], line + 0.035, line - 0.035) * (P[:, 0] > 0.3) * (1 - l) * (1 - t))
        if boss:  # the winter coat coming through in patches
            c = mix(c, white * 0.94, smooth(fbm(P, 2.6, 2, 21) + 0.10 * tone, 0.10, 0.26) * (1 - h) * (1 - t) * smooth(P[:, 0], 0.75, 0.35))
        c = mix(c, white, 0.85 * l * smooth(P[:, 2], 0.20, 0.13))
        return mix(c, (0.008, 0.007, 0.007), t * smooth(P[:, 0], -1.72, -1.84))

    def scars(P, N, col):
        for k in (-0.055, 0.0, 0.055):  # three claw marks across the face
            d = np.abs(P[:, 1] + 0.10 + 0.42 * (P[:, 0] - 1.36) * -0.5 + k)
            col = mix(col, (0.42, 0.13, 0.11), 0.9 * smooth(d, 0.017, 0.007) * (P[:, 0] > 1.20 - k) * (P[:, 0] < 1.50 + k) * (N[:, 2] > 0.45))
        return col
    pal = ((0.085, 0.032, 0.011), (0.24, 0.100, 0.032), (0.42, 0.20, 0.070)) if not boss else ((0.035, 0.018, 0.011), (0.115, 0.058, 0.032), (0.22, 0.125, 0.070))
    tufts = [(lambda P, N: (P[:, 0] < -1.62), 24, 0.07, 0.22 if not boss else 0.28, 0.12, lambda P: np.stack([-1 + 0 * P[:, 0], 0 * P[:, 0], 0.7 + 0 * P[:, 0]], 1), 0.32, 0.18)]
    if boss:
        tufts += [(lambda P, N: (P[:, 0] > 0.66) * (P[:, 0] < 1.02) * (P[:, 2] > 0.42), 190, 0.046, 0.34, 0.095, lambda P: np.stack([-1 + 0 * P[:, 0], P[:, 1] * 0.8, (P[:, 2] - 0.72) * 0.9], 1), 0.50, 0.34),
                  (lambda P, N: (P[:, 0] > -0.85) * (P[:, 0] < 0.60) * (N[:, 2] > 0.88) * (np.abs(P[:, 1]) < 0.09), 30, 0.06, 0.22, 0.11, A(-1, 0, 0.1), 0.45, 0.28)]
    beast('matriarch' if boss else 'stoat', size, torso=[((0.58, 0, 0.60), (0.42, 0.28, 0.30)), ((0.0, 0, 0.62), (0.62, 0.28, 0.29)), ((-0.70, 0, 0.60), (0.48, 0.32, 0.32))], ridge=0.74,
          head=(1.18, 0, 0.90), hr=0.335, snout=(0.09, 0.200, 0.110, 0.075), eye=(0.74, 0.52, 0.22, 0.082, 0.52), iris=(0.95, 0.10, 0.015) if boss else (0.30, 0.10, 0.02), slit=False, brow=1.0 if not boss else 1.25, neck=(0.245, 0.245), jaw=0.045,
          legs=(0.66, 0.19, 0.48, -0.74, 0.23, 0.48, 0.098, 0.125), nose=(0.035, 0.016, 0.015) if not boss else (0.20, 0.07, 0.06), nosesize=0.056, whisk=0.24, teeth=[(0.25, 0.50, 0.115, 0.024, 0), (0.05, 0.60, 0.08, 0.020, 1)], claws=0.12 if not boss else 0.17,
          ear=dict(at=(-0.18, 0.74, 0.58), kind='round', dims=(0.25, 0.22, 0.55, 0.0), pink=(0.50, 0.25, 0.19)), slant=0.60, lidup=20, lids=(0.09, 0.036, 0.013) if not boss else (0.05, 0.026, 0.016),
          tail=[(-1.12, 0, 0.62), (-1.46, 0.02, 0.58), (-1.80, 0.02, 0.68), (-2.06, 0.0, 0.86), (-2.24, 0.0, 1.06)], tailr=[0.10, 0.095, 0.10, 0.105, 0.06] if not boss else [0.11, 0.12, 0.13, 0.13, 0.07], taillen=1.0,
          fur=0.15 if not boss else 0.19, aspect=0.40, relief=0.070 if not boss else 0.085, budget=8000 if not boss else 12000, colour=coatfn(*pal, tuple(white), 0.48, 0.05, extra=own), marks=scars if boss else None, tufts=tufts)


def matriarch(size=2048):
    stoat(size, True)


def boar(size=2048):
    def own(P, c, tone, h, t, l):
        c = mix(c, (0.13, 0.072, 0.040), 0.5 * h * smooth(P[:, 2], 1.02, 0.86))
        return mix(c, (0.018, 0.013, 0.012), l * smooth(P[:, 2], 0.42, 0.20))

    def gear(body, rig, rng):
        out = []
        tip = A(1.16 + 0.50 * 0.72 + 0.42, 0, 1.00 - 0.22)
        ivory = M.horn((0.60, 0.50, 0.32), (0.24, 0.15, 0.075), 2, 0.55, 1.0)
        for y in (1, -1):  # tusks: two a side
            a = tip + A(-0.16, 0.17 * y, -0.07)
            out.append((tube('tusk', [a + A(0, 0, -0.05), a + A(0.06, 0.14 * y, 0.01), a + A(0.07, 0.24 * y, 0.21), a + A(-0.03, 0.22 * y, 0.46)], 0.066, ivory, 12, taper=[1, 1, 0.78, 0.06], up=(1, 0, 0)), 'head'))
            a = tip + A(-0.36, 0.20 * y, 0.02)
            out.append((tube('tusk2', [a, a + A(0.02, 0.11 * y, 0.04), a + A(-0.02, 0.14 * y, 0.20)], 0.046, ivory, 10, taper=[1, 0.8, 0.1], up=(1, 0, 0)), 'head'))
        q, _ = wrap(bvh([body]), (0.70, 0, 0.98), (0.93, 0, 0.20), 34, 0.10)  # a broken chain: it has survived hunters
        rust = M.metal('rust')
        for i, c in enumerate(q):
            t = q[(i + 1) % len(q)] - q[i - 1]
            t /= np.linalg.norm(t)
            o = (c - q.mean(0)) / np.linalg.norm(c - q.mean(0))
            s = np.cross(t, o) if i % 2 else o
            L, W = np.linalg.norm(q[(i + 1) % len(q)] - c) * 0.88, 0.058
            k = tube('link', [c + t * L * math.cos(a) * 0.95 + s * W * math.sin(a) for a in np.linspace(0, 2 * math.pi, 9)[:-1]], 0.021, rust, 6, cyclic=True, up=np.cross(t, s))
            out.append((k, np.tile(rig.weights(c[None] - o[None] * 0.12), (len(k.data.vertices), 1))))
        return out
    beast('boar', size, torso=[((0.40, 0, 1.02), (0.56, 0.52, 0.60)), ((-0.15, 0, 0.99), (0.62, 0.49, 0.53)), ((-0.68, 0, 0.93), (0.46, 0.44, 0.46))], ridge=1.25,
          head=(1.16, 0, 1.00), hr=0.50, snout=(0.42, 0.34, 0.200, 0.22), eye=(0.66, 0.54, 0.34, 0.072, 0.62), iris=(1.0, 0.22, 0.015), brow=1.15, disc=0.215, neck=(0.44, 0.42), jaw=0.05,
          legs=(0.50, 0.30, 0.74, -0.70, 0.28, 0.74, 0.150, 0.165), nose=(0.36, 0.15, 0.12), hoof=True,
          ear=dict(at=(-0.22, 0.62, 0.70), kind='point', dims=(0.34, 0.42, 0.62, 0.10), col=(0.060, 0.036, 0.025), pink=(0.26, 0.12, 0.09)), slant=0.60, lidup=14, lids=(0.035, 0.022, 0.016),
          tail=[(-1.10, 0, 1.05), (-1.27, 0.02, 0.95), (-1.36, 0.04, 0.76), (-1.36, 0.04, 0.60), (-1.33, 0.03, 0.46)], tailr=[0.065, 0.050, 0.042, 0.050, 0.070], taillen=0.6,
          fur=0.23, aspect=0.32, relief=0.095, budget=13000, colour=coatfn((0.010, 0.007, 0.006), (0.042, 0.025, 0.017), (0.115, 0.068, 0.041), (0.032, 0.022, 0.017), 0.62, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] > -0.70) * (P[:, 0] < 0.98) * (N[:, 2] > 0.74) * (np.abs(P[:, 1]) < 0.15), 190, 0.045, 0.36, 0.105, A(-1, 0, 0.3), 0.72, 0.40),
              (lambda P, N: (P[:, 0] > 0.55) * (P[:, 0] < 0.95) * (np.abs(P[:, 1]) > 0.25) * (P[:, 2] < 1.0) * (P[:, 2] > 0.50), 34, 0.10, 0.28, 0.12, A(-0.7, 0, -0.9), 0.26, 0.16)])


def hedgehog(size=1024, boss=False):
    """A dome of real spines over a furry skirt and face; plus the curled ball, a mesh and bone of its own."""
    edge = lambda P: 0.40 + 0.40 * np.clip((P[:, 0] - 0.20) / 0.42, 0, 1)

    def own(P, c, tone, h, t, l):
        up = smooth(P[:, 2] - edge(P), -0.04, 0.06) * (1 - h)
        c = mix(c, (0.030, 0.019, 0.013), up)
        c = mix(c, (0.050, 0.030, 0.021), 0.85 * h * smooth(np.abs(np.abs(P[:, 1]) - 0.13), 0.09, 0.03) * smooth(P[:, 0], 0.92, 1.02) * (P[:, 2] > 0.46))
        return mix(c, (0.17, 0.095, 0.070), l * smooth(P[:, 2], 0.17, 0.11))

    def quills(body, rig, rng):
        n, ln, r = (1050, 0.35, 0.0270) if not boss else (1700, 0.33, 0.0200)
        P, N = scatter(body, int(n * 2.6), rng, lambda P, N: ((P[:, 2] > edge(P)) & (P[:, 0] < 0.66 + 0.1 * (P[:, 2] > 0.85)) & (np.linalg.norm(P - A(0.82, 0, 0.50), axis=1) > 0.40)).astype(float))
        pick = rng.permutation(len(P))[:n]
        P, N = P[pick], N[pick]
        out = [(o, np.repeat(rig.weights(P[a:b] - N[a:b] * 0.03), len(o.data.vertices) // (b - a), 0)) for o, (a, b) in zip(spines(P, N, P - A(0.50, 0, 0.30), ln * rng.uniform(0.75, 1.2, len(P)), r, rng, 1.0, waist=boss), ((0, 12), (12, len(P))))]
        # The ball, parked out of the way while the shadows are baked.
        C = A(0, 0, -6)
        core = Sculpt().ell(tuple(C), (0.62, 0.62, 0.62)).mesh('ballcore', 0.07, M.vcol(0.8, 0.3, 40.0, 'skin2'))
        set_cols(core.data, np.tile((0.035, 0.022, 0.015), (len(core.data.vertices), 1)))
        P, N = scatter(core, int(n * 1.15), rng)
        ball = [core, *spines(P, N, np.cross(P - C, A(0, 1, 0)), 0.31 * rng.uniform(0.8, 1.2, len(P)), r * 1.05, rng, 1.12, waist=boss)]
        for o in ball:
            o['mesh'] = 'curled'
        out += [(o, 'ball') for o in ball]
        if boss:  # it wears the coast: barnacles, and kelp between its spines
            t = bvh([body])
            shell = M.horn((0.66, 0.63, 0.56), (0.30, 0.28, 0.25), 2, -9, 0.4)
            for _ in range(24):
                a, z = rng.random() * 6.28, 0.62 + 0.45 * rng.random()
                d = A(math.cos(a), math.sin(a), (z - 0.4) * 1.4)
                d /= np.linalg.norm(d)
                hit = t.ray_cast(Vector(A(-0.08, 0, 0.6) + d * 3), Vector(-d))
                if hit[0] is not None and hit[0][0] < 0.5:
                    q = np.array(hit[0])
                    k = 0.065 + 0.055 * rng.random()
                    o = lathe('barnacle', q + d * 0.20, d, [(-0.14, k * 1.25), (0.02, k * 1.0), (k * 1.3, k * 0.52), (k * 1.25, k * 0.36), (k * 0.4, k * 0.25)], shell, 9)
                    out.append((o, np.tile(rig.weights(q[None]), (len(o.data.vertices), 1))))
            for k in range(3):
                pts = np.array([np.array(t.ray_cast(Vector((-0.55 + 0.42 * k + 0.12 * math.sin(y * 4 + k), y, 3)), Vector((0, 0, -1)))[0]) + A(0, 0, 0.30 + 0.04 * math.sin(9 * y)) for y in np.linspace(-0.52, 0.52, 10)])
                o = strap('kelp', pts, (1, 0, 0.1), np.interp(np.linspace(0, 1, 10), [0, 0.5, 1], [0.06, 0.16, 0.05]), 0.014, M.leather((0.060, 0.085, 0.020)), cyclic=False, bevel=0)
                out.append((o, rig.weights(np.array([v.co for v in o.data.vertices]) - A(0, 0, 0.3))))
        return out
    beast('bighog' if boss else 'hedgehog', size, torso=[((0.18, 0, 0.58), (0.52, 0.56, 0.48)), ((-0.12, 0, 0.64), (0.80, 0.66, 0.56)), ((-0.36, 0, 0.56), (0.62, 0.64, 0.50))], ridge=0.8,
          head=(0.80, 0, 0.53), hr=0.345, snout=(0.25, 0.205, 0.078, 0.10), eye=(0.72, 0.52, 0.28, 0.074, 0.60), iris=(1.0, 0.14, 0.02) if boss else (0.26, 0.10, 0.03), brow=0.95 if not boss else 1.25, neck=(0.34, 0.30), neckat=(0.46, 0, 0.55),
          legs=(0.46, 0.36, 0.34, -0.48, 0.38, 0.36, 0.090, 0.125), nosesize=0.062, whisk=0.16, teeth=[(0.30, 0.55, 0.08, 0.020, 0)] if boss else (), claws=0.14,
          ear=dict(at=(-0.05, 0.72, 0.60), kind='round', dims=(0.24, 0.23, 0.50, 0.0), col=(0.19, 0.11, 0.08), pink=(0.42, 0.21, 0.16)), slant=0.45 if not boss else 0.65, lidup=24 if not boss else 14, lids=(0.10, 0.062, 0.042),
          tail=[(-0.92, 0, 0.42), (-0.98, 0, 0.40), (-1.03, 0, 0.38), (-1.07, 0, 0.36), (-1.10, 0, 0.35)], tailr=[0.06, 0.055, 0.05, 0.045, 0.035],
          fur=0.155, aspect=0.42, relief=0.080, budget=6500 if not boss else 8500, colour=coatfn((0.10, 0.062, 0.040), (0.28, 0.190, 0.120), (0.48, 0.36, 0.24), (0.40, 0.30, 0.20), 0.30, extra=own), extra=quills, spinetint=(1, 1, 1) if not boss else (0.80, 0.78, 0.76),
          bones={'ball': (None, A(0, 0, -6))}, tufts=())


def bighog(size=2048):
    hedgehog(size, True)


if __name__ == '__main__':
    main(globals())
