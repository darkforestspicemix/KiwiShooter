"""The introduced predators, each from its measurements, on the four-legged builder in rigged.py. python beasts.py rat dog:1024"""
import math

import numpy as np

import kit
import mats as M
from coat import smooth, unit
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
          teeth=(), whisk=0.0, ear=None, tufts=(), marks=None, extra=None, neck=(0.3, 0.3), neckat=None, lids=(0.05, 0.03, 0.02), hoof=False, joints=None, **kw):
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
    pos.update(joints or {})
    if hoof:
        kw.update(toes=(-0.42, 0.42), claws=0)
    four_legs(name, dict(torso=torso, girth=float(np.mean([q[1] for _, q in torso])), head=tuple(hc), hr=r, neck=neck, er=er, eyaw=yaw, face=face, marks=paint, mouth=mouth,
                         tufts=lambda c, r, J, tl: tufts(c, r, J, tl) if callable(tufts) else tufts, colour=colour, eye=lambda: M.cateye(iris) if slit else M.eye(iris), nose=tuple(nz), nosesize=0.02 if disc else nosesize,
                         ear=ear['dims'], earkind=ear['kind'], pink=ear.get('pink', (0.45, 0.20, 0.16)), **({'earcol': ear['col']} if 'col' in ear else {}), lidcol=lids, lr=lr, paw=paw, tail=tail, tailr=tailr,
                         joints=pos, extra=extra, jawline=(jaw0 + ab_mid(jaw0, jaw1), jaw1, jr) if jaw else None, snoutline=(hc + A(r * 0.4, 0, 0), tip + A(0, 0, s1 * 0.25), s1 * 0.95), **kw), size)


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


def curve3(pts, n):
    """n points along a smooth line through pts."""
    from scipy.interpolate import CubicSpline
    pts = np.array(pts, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    return CubicSpline(d / d[-1], pts)(np.linspace(0, 1, n))


def goat(size=2048):
    """The volcano's boss: a shaggy black billy, ash on its back, embers in the cracks of its horns."""
    ember = A(1.0, 0.20, 0.012)

    def own(P, c, tone, h, t, l):
        c = mix(c, (0.30, 0.27, 0.25), 0.55 * smooth(P[:, 2] + 0.10 * fbm(P, 3, 2, 8), 1.32, 1.48) * (1 - h) * (N_up(P) > 0))  # ash
        c = mix(c, (0.26, 0.095, 0.030), 0.75 * smooth(P[:, 2] - 0.04 * tone, 0.72, 0.60) * (1 - l) * (1 - h))  # singed belly hair
        c = mix(c, (0.36, 0.30, 0.25), 0.85 * h * smooth(np.abs(np.abs(P[:, 1]) - 0.12), 0.055, 0.02) * smooth(P[:, 0], 1.22, 1.34) * (P[:, 2] > 1.22))  # pale stripes down the face
        return mix(c, (0.012, 0.010, 0.010), l * smooth(P[:, 2], 0.40, 0.18))

    def gear(body, rig, rng):
        out = []
        horn = M.horn((0.17, 0.145, 0.13), (0.030, 0.024, 0.022), 2, 1.5, 2.3)
        hot = M.glowing()
        for y in (1, -1):
            pts = curve3([(1.12, 0.13 * y, 1.62), (1.02, 0.22 * y, 1.98), (0.72, 0.42 * y, 2.24), (0.32, 0.66 * y, 2.16), (0.08, 0.86 * y, 1.84), (0.10, 0.98 * y, 1.52)], 46)
            t = np.linspace(0, 1, 46)
            r = 0.150 * (1 - t) ** 0.72 + 0.018
            r = r * (1 + 0.13 * np.abs(np.sin(t * 34)) ** 3)  # ridges
            out.append((tube('horn', pts, 1.0, horn, 14, taper=list(r), up=(0, y, 0.3)), 'head'))
            for k in range(5, 34, 4):  # glowing rings between the ridges
                d = pts[k + 1] - pts[k - 1]
                d /= np.linalg.norm(d)
                q = r[k] * 1.03
                out.append((lathe('ember', pts[k], d, [(-0.013, q * 0.9), (-0.009, q), (0.009, q), (0.013, q * 0.9)], hot, 16), 'head'))
        # An old rope with a cracked bell: someone's, once.
        q, _ = wrap(bvh([body]), (0.86, 0, 1.24), (0.86, 0, 0.50), 36, 0.02)
        out.append((strap('rope', q, (0.86, 0, 0.50), 0.085, 0.05, M.leather((0.13, 0.075, 0.035))), 'neck'))
        for i in range(15):  # the beard
            x, y = 1.36 + 0.15 * rng.random(), rng.uniform(-0.085, 0.085)
            ln = 0.50 - 2.2 * abs(y) + 0.08 * rng.random()
            top = A(x, y, 1.27)
            out.append((tube('beard', [top, top + A(-0.02, y * 0.5, -ln * 0.5), top + A(-0.10 - 0.04 * rng.random(), y * 0.3, -ln)], 0.050, M.leather((0.030, 0.023, 0.021) if i % 3 else (0.075, 0.058, 0.050)), 6, taper=[1, 0.85, 0.05], flat=0.5, up=(1, 0, 0)), 'jaw'))
        low = q[np.argmin(q[:, 2] - 0.4 * q[:, 0])]
        out.append((lathe('bell', low + A(0.03, 0, -0.30), (0, 0, 1), [(0.0, 0.125), (0.02, 0.135), (0.10, 0.100), (0.20, 0.075), (0.26, 0.045), (0.28, 0.0)], M.metal('rust'), 20), 'neck'))
        return out
    N_up = lambda P: np.abs(P[:, 1]) < 0.34
    beast('goat', size, torso=[((0.42, 0, 1.06), (0.48, 0.42, 0.52)), ((-0.08, 0, 1.04), (0.56, 0.43, 0.48)), ((-0.62, 0, 1.06), (0.42, 0.40, 0.45))], ridge=1.25,
          head=(1.14, 0, 1.44), hr=0.345, snout=(0.36, 0.235, 0.150, 0.20), eye=(0.62, 0.66, 0.26, 0.078, 0.95), iris=(1.0, 0.33, 0.015), slit=True, brow=1.1, neck=(0.36, 0.30), jaw=0.05,
          legs=(0.52, 0.27, 0.86, -0.66, 0.27, 0.88, 0.120, 0.140), nose=(0.060, 0.040, 0.036), nosesize=0.075, hoof=True, teeth=[(0.10, 0.45, 0.075, 0.030, 1)],
          ear=dict(at=(-0.05, 0.80, 0.42), kind='flop', dims=(0.18, 0.42, 0.46, 0.0), col=(0.026, 0.020, 0.018), pink=(0.22, 0.10, 0.08)), slant=0.60, lidup=14, lids=(0.030, 0.022, 0.018),
          tail=[(-1.02, 0, 1.24), (-1.16, 0, 1.36), (-1.26, 0, 1.48), (-1.32, 0, 1.58), (-1.36, 0, 1.66)], tailr=[0.075, 0.075, 0.070, 0.060, 0.035], taillen=1.0,
          fur=0.27, aspect=0.32, relief=0.100, budget=12000, colour=coatfn((0.008, 0.006, 0.006), (0.034, 0.026, 0.024), (0.105, 0.082, 0.072), (0.045, 0.030, 0.024), 0.66, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] > -0.85) * (P[:, 0] < 0.80) * (N[:, 2] > 0.80) * (np.abs(P[:, 1]) < 0.12), 120, 0.050, 0.32, 0.10, A(-1, 0, 0.35), 0.62, 0.36),
              (lambda P, N: (P[:, 0] > -0.70) * (P[:, 0] < 0.90) * (P[:, 2] < 0.86) * (P[:, 2] > 0.55) * (np.abs(P[:, 1]) > 0.12), 90, 0.085, 0.38, 0.12, A(-0.35, 0, -1), 0.12, 0.14),
              (lambda P, N: (P[:, 0] > 0.66) * (P[:, 0] < 1.0) * (P[:, 2] > 0.70) * (P[:, 2] < 1.25), 60, 0.070, 0.34, 0.11, A(-0.4, 0, -1), 0.24, 0.18)])


def stag(size=2048):
    """The autumn forest's boss: a red stag in full rut, leaves caught in its antlers."""
    def own(P, c, tone, h, t, l):
        c = mix(c, (0.10, 0.045, 0.020), 0.80 * smooth(P[:, 0] + 0.05 * tone, 0.52, 0.74) * smooth(P[:, 2], 0.90, 1.10) * (1 - h))  # dark mane
        c = mix(c, (0.60, 0.44, 0.25), 0.90 * smooth(np.linalg.norm((P - A(-1.0, 0, 1.34)) / A(0.34, 0.34, 0.36), axis=1), 1.05, 0.80) * (1 - l))  # pale rump
        c = mix(c, (0.44, 0.27, 0.145), 0.8 * h * smooth(P[:, 2], 1.88, 1.76))
        return mix(c, (0.070, 0.036, 0.020), l * smooth(P[:, 2], 0.75, 0.40))

    def gear(body, rig, rng):
        out = []
        bone = M.horn((0.62, 0.50, 0.34), (0.17, 0.095, 0.050), 2, 1.9, 3.1)
        pal = [(0.62, 0.17, 0.015), (0.72, 0.36, 0.02), (0.42, 0.045, 0.012)]
        for y in (1, -1):
            beam = curve3([(1.10, 0.13 * y, 2.20), (0.98, 0.34 * y, 2.46), (0.72, 0.66 * y, 2.74), (0.66, 0.84 * y, 3.10), (0.82, 0.80 * y, 3.44)], 30)
            t = np.linspace(0, 1, 30)
            out.append((tube('antler', beam, 1.0, bone, 11, taper=list(0.088 * (1 - 0.72 * t) + 0.012 * np.abs(np.sin(t * 21)) * (1 - t)), up=(1, 0, 0)), 'head'))
            for at, d, ln in ((3, (0.80, 0.30, 0.42), 0.50), (8, (0.75, 0.42, 0.52), 0.42), (15, (0.85, 0.10, 0.60), 0.52), (22, (-0.10, 0.75, 0.70), 0.42), (25, (0.80, -0.35, 0.55), 0.36), (28, (-0.55, 0.30, 0.80), 0.30)):
                d = A(d[0], d[1] * y, d[2])
                d /= np.linalg.norm(d)
                a = beam[at]
                out.append((tube('tine', [a, a + d * ln * 0.55 + A(0, 0, -0.03), a + d * ln + A(0, 0, 0.07)], 0.052 * (1 - 0.35 * at / 30), bone, 8, taper=[1.05, 0.8, 0.08], up=(0, 1, 0.2)), 'head'))
            for at in (6, 11, 13, 18, 21, 26):  # snagged leaves, each a folded blade
                a = beam[at] + A(0.02, 0.02 * y, 0.03)
                d = rng.normal(size=3) * A(1, 1, 0.6) - A(0, 0, 0.5)
                d /= np.linalg.norm(d)
                o = tube('leaf', [a, a + d * 0.13, a + d * 0.27], 0.085, M.leather(pal[rng.integers(3)]), 6, taper=[0.25, 1, 0.05], flat=0.10, up=rng.normal(size=3))
                out.append((o, 'head'))
        return out
    beast('stag', size, torso=[((0.42, 0, 1.36), (0.46, 0.37, 0.48)), ((-0.08, 0, 1.34), (0.56, 0.35, 0.41)), ((-0.66, 0, 1.36), (0.40, 0.35, 0.41))], ridge=1.55,
          head=(1.18, 0, 2.00), hr=0.300, snout=(0.37, 0.200, 0.120, 0.17), eye=(0.62, 0.66, 0.26, 0.070, 0.80), iris=(0.55, 0.20, 0.02), brow=1.05, neck=(0.36, 0.25), neckat=(0.70, 0, 1.66), jaw=0.03,
          legs=(0.48, 0.23, 1.18, -0.72, 0.23, 1.20, 0.098, 0.115), nose=(0.022, 0.014, 0.012), nosesize=0.070, hoof=True,
          ear=dict(at=(-0.20, 0.72, 0.52), kind='point', dims=(0.20, 0.42, 0.70, 0.10), col=(0.20, 0.085, 0.035), pink=(0.44, 0.27, 0.19)), slant=0.55, lidup=16, lids=(0.085, 0.040, 0.020),
          tail=[(-1.02, 0, 1.50), (-1.12, 0, 1.44), (-1.19, 0, 1.34), (-1.23, 0, 1.24), (-1.25, 0, 1.16)], tailr=[0.070, 0.070, 0.064, 0.055, 0.035], taillen=0.9,
          fur=0.17, aspect=0.38, relief=0.075, budget=12000, colour=coatfn((0.105, 0.034, 0.010), (0.27, 0.095, 0.026), (0.43, 0.185, 0.058), (0.36, 0.21, 0.11), 1.06, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] > 0.52) * (P[:, 0] < 1.08) * (P[:, 2] > 1.12) * (P[:, 2] < 1.84), 170, 0.055, 0.36, 0.105, A(-0.35, 0, -1), 0.30, 0.22),
              (lambda P, N: (P[:, 0] > 0.10) * (P[:, 0] < 1.0) * (N[:, 2] > 0.6) * (np.abs(P[:, 1]) < 0.14), 50, 0.06, 0.24, 0.10, A(-1, 0, 0.2), 0.45, 0.28)])


def whitepossum(size=2048):
    """The caves' boss: a pale old possum that has never seen the sun, glow-worm light caught in its fur."""
    def own(P, c, tone, h, t, l):
        c = mix(c, (0.46, 0.33, 0.33), 0.7 * t * smooth(P[:, 0], -1.35, -1.60))
        c = mix(c, (0.20, 0.22, 0.27), 0.55 * smooth(np.abs(P[:, 1]) + 0.06 * fbm(P, 4, 2, 4), 0.13, 0.05) * smooth(P[:, 2], 0.95, 1.08) * (1 - h) * (1 - t))  # grey stripe along the back
        c = mix(c, (0.13, 0.070, 0.085), 0.70 * h * smooth(np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - A(1.21, 0.235, 1.07), axis=1), 0.200, 0.110))
        return mix(c, (0.50, 0.25, 0.24), l * smooth(P[:, 2], 0.24, 0.13))

    def gear(body, rig, rng):
        out, hot, cap = [], M.glowing(), M.leather((0.10, 0.16, 0.18))
        P, N = scatter(body, 900, rng, lambda P, N: ((P[:, 0] > -0.95) & (P[:, 0] < 0.55) & (P[:, 2] > 0.80) & (N[:, 2] > 0.25)).astype(float))
        done = []
        for q, n in zip(P, N):  # little lantern mushrooms
            if len(done) >= 17 or any(np.linalg.norm(q - d) < 0.20 for d in done):
                continue
            done.append(q)
            k = 0.055 + 0.05 * rng.random()
            n = n + rng.normal(0, 0.25, 3)
            n /= np.linalg.norm(n)
            w = np.tile(rig.weights(q[None]), 1)
            for o in (lathe('stem', q, n, [(-0.04, k * 0.35), (0.16 + k, k * 0.28)], cap, 7), lathe('cap', q + n * (0.15 + k), n, [(0.0, k * 0.4), (-0.01, k * 1.25), (k * 0.5, k * 1.0), (k * 0.95, k * 0.45), (k * 1.1, 0.0)], hot, 12)):
                out.append((o, np.tile(w, (len(o.data.vertices), 1))))
        return out

    def scar(P, N, col):
        for k in (-0.05, 0.03):
            d = np.abs(P[:, 1] - 0.16 + 0.30 * (P[:, 0] - 1.30) + k)
            col = mix(col, (0.48, 0.20, 0.20), 0.85 * smooth(d, 0.015, 0.006) * (P[:, 0] > 1.10) * (P[:, 0] < 1.42) * (N[:, 2] > 0.45))
        return col
    beast('whitepossum', size, torso=[((0.34, 0, 0.78), (0.48, 0.44, 0.47)), ((-0.14, 0, 0.88), (0.60, 0.50, 0.54)), ((-0.62, 0, 0.80), (0.50, 0.51, 0.51))], ridge=1.0,
          head=(0.94, 0, 0.98), hr=0.43, snout=(0.17, 0.235, 0.120, 0.14), eye=(0.70, 0.50, 0.20, 0.122, 0.50), iris=(0.95, 0.04, 0.09), brow=1.2, neck=(0.36, 0.34), jaw=0.05,
          legs=(0.47, 0.31, 0.60, -0.58, 0.38, 0.60, 0.130, 0.170), nose=(0.66, 0.24, 0.24), nosesize=0.072, whisk=0.34, claws=0.24, teeth=[(0.10, 0.50, 0.15, 0.030, 0), (0.05, 0.62, 0.10, 0.026, 1), (0.42, 0.66, 0.07, 0.022, 0)],
          ear=dict(at=(-0.10, 0.56, 0.72), kind='round', dims=(0.30, 0.54, 0.42, 0.05), col=(0.42, 0.26, 0.27), pink=(0.62, 0.28, 0.29)), slant=0.60, lidup=20, lids=(0.34, 0.25, 0.25),
          tail=[(-1.02, 0, 0.74), (-1.42, 0.03, 0.56), (-1.84, 0.0, 0.58), (-2.18, -0.03, 0.88), (-2.20, -0.03, 1.28)], tailr=[0.13, 0.15, 0.15, 0.12, 0.06], taillen=0.55,
          fur=0.26, aspect=0.40, relief=0.100, budget=12000, colour=coatfn((0.27, 0.28, 0.32), (0.56, 0.56, 0.58), (0.82, 0.81, 0.79), (0.74, 0.70, 0.66), 0.55, extra=own), marks=scar, extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] > 0.50) * (P[:, 0] < 0.88) * (P[:, 2] > 0.55), 120, 0.060, 0.34, 0.12, lambda P: np.stack([-1 + 0 * P[:, 0], P[:, 1] * 0.9, (P[:, 2] - 0.85) * 1.1], 1), 0.42, 0.28),
              (lambda P, N: (P[:, 0] > -0.75) * (P[:, 0] < 0.45) * (N[:, 2] > 0.86) * (np.abs(P[:, 1]) < 0.16), 50, 0.075, 0.28, 0.13, A(-1, 0, 0.15), 0.42, 0.26)])


def ferret(size=2048):
    """The geyser fields' boss: a big cream-and-black ferret in a miner's goggles, its back crusted white by the hot springs."""
    def own(P, c, tone, h, t, l):
        dark = A(0.026, 0.016, 0.012)
        c = mix(c, dark, 0.93 * np.maximum(l * smooth(P[:, 2] - 0.02 * tone, 0.60, 0.44), t * smooth(P[:, 0], -1.10, -1.36)))
        c = mix(c, dark, 0.75 * smooth(P[:, 0] + 0.05 * tone, 0.50, 0.66) * smooth(P[:, 2], 0.62, 0.46) * (1 - h))  # dark chest
        c = mix(c, dark, 0.45 * smooth(P[:, 2] + 0.03 * tone, 0.80, 0.92) * (1 - h) * (1 - t))  # dark-tipped hair along the back
        # A bandit's mask over the eyes, and a white muzzle.
        c = mix(c, (0.70, 0.60, 0.46), h * smooth(P[:, 0], 1.10, 1.36))
        y = np.abs(P[:, 1])
        band = smooth(np.hypot(np.maximum(np.abs(P[:, 0] - 1.47) - 0.10, 0), P[:, 2] - 1.06 + 0.45 * np.maximum(y - 0.16, 0)) + 0.012 * tone, 0.145, 0.110)
        c = mix(c, dark, 0.93 * h * band * (0.35 + 0.65 * smooth(y, 0.02, 0.07)))
        sinter = smooth(fbm(P, 3.0, 3, 31) + 0.10 * tone, 0.16, 0.30) * smooth(P[:, 2], 0.74, 0.86) * (1 - h) * (1 - t)
        return mix(c, (0.74, 0.60, 0.40), 0.85 * sinter)

    def gear(body, rig, rng):
        out, strapm, brass = [], M.leather((0.20, 0.075, 0.022)), M.metal('rust')
        lens = M.N('lens')
        lens.to((0.02, 0.30, 0.36, 1), 'Base Color').to(0.06, 'Roughness').to(0.4, 'Metallic')
        t = bvh([body])
        q, _ = wrap(t, (1.15, 0, 1.12), (-0.45, 0, 0.89), 34, 0.012, a0=-1.95, a1=1.95)  # round the head, high in front; its ends vanish in the ruff behind the ears
        out.append((strap('strap', q, (-0.45, 0, 0.89), 0.075, 0.03, strapm, cyclic=False), 'head'))
        for y in (1, -1):
            hit = t.ray_cast(Vector((1.42, 0.125 * y, 2.0)), Vector((0, 0, -1)))
            c, d = np.array(hit[0]), A(0.62, 0.10 * y, 0.80)
            d /= np.linalg.norm(d)
            out.append((lathe('rim', c - d * 0.03, d, [(0, 0.112), (0.03, 0.128), (0.095, 0.122), (0.105, 0.105), (0.080, 0.098)], brass, 22), 'head'))
            out.append((lathe('lens', c + d * 0.045, d, [(0, 0.10), (0.022, 0.075), (0.032, 0.0)], lens.m, 20), 'head'))
        a = [np.array(t.ray_cast(Vector((1.44, y, 2.0)), Vector((0, 0, -1)))[0]) + A(0.02, 0, 0.035) for y in (-0.05, 0.0, 0.05)]
        out.append((tube('bridge', a, 0.026, brass, 8, up=(1, 0, 0)), 'head'))
        return out
    beast('ferret', size, torso=[((0.58, 0, 0.66), (0.44, 0.31, 0.33)), ((0.0, 0, 0.69), (0.66, 0.31, 0.33)), ((-0.72, 0, 0.66), (0.50, 0.36, 0.36))], ridge=0.82,
          head=(1.20, 0, 0.98), hr=0.365, snout=(0.11, 0.215, 0.122, 0.085), eye=(0.76, 0.50, 0.20, 0.084, 0.50), iris=(0.85, 0.05, 0.02), brow=1.25, neck=(0.27, 0.27), jaw=0.05,
          legs=(0.66, 0.21, 0.52, -0.76, 0.26, 0.52, 0.112, 0.145), nose=(0.42, 0.16, 0.14), nosesize=0.062, whisk=0.28, claws=0.18, teeth=[(0.22, 0.50, 0.14, 0.028, 0), (0.05, 0.60, 0.09, 0.022, 1)],
          ear=dict(at=(-0.22, 0.76, 0.54), kind='round', dims=(0.26, 0.23, 0.55, 0.0), col=(0.45, 0.36, 0.25), pink=(0.52, 0.27, 0.21)), slant=0.62, lidup=18, lids=(0.030, 0.018, 0.014),
          tail=[(-1.16, 0, 0.68), (-1.50, 0.02, 0.62), (-1.84, 0.02, 0.70), (-2.12, 0.0, 0.88), (-2.32, 0.0, 1.10)], tailr=[0.12, 0.13, 0.14, 0.14, 0.07], taillen=1.0,
          fur=0.21, aspect=0.40, relief=0.090, budget=12000, colour=coatfn((0.24, 0.155, 0.080), (0.50, 0.36, 0.20), (0.76, 0.62, 0.42), (0.80, 0.68, 0.48), 0.52, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] < -1.55), 34, 0.08, 0.28, 0.13, lambda P: np.stack([-1 + 0 * P[:, 0], 0 * P[:, 0], 0.7 + 0 * P[:, 0]], 1), 0.36, 0.20),
              (lambda P, N: (P[:, 0] > 0.62) * (P[:, 0] < 0.98) * (P[:, 2] > 0.44), 120, 0.055, 0.28, 0.10, lambda P: np.stack([-1 + 0 * P[:, 0], P[:, 1] * 0.8, (P[:, 2] - 0.76) * 0.9], 1), 0.40, 0.28),
              (lambda P, N: (P[:, 0] > -0.90) * (P[:, 0] < 0.60) * (N[:, 2] > 0.88) * (np.abs(P[:, 1]) < 0.09), 34, 0.06, 0.22, 0.11, A(-1, 0, 0.1), 0.42, 0.28)])


def otter(size=1024):
    """The Giant Otter: long, sleek and wet, with a cream bib no two of them share, and a tail like a paddle."""
    cream = A(0.86, 0.66, 0.36)

    def own(P, c, tone, h, t, l):
        line = 0.60 + 0.24 * smooth(P[:, 0], 0.60, 1.20) + 0.05 * np.sin(P[:, 1] * 19 + P[:, 0] * 9) + 0.015 * tone
        c = mix(c, cream, smooth(P[:, 2], line + 0.02, line - 0.02) * smooth(P[:, 0], 0.62, 0.72) * (1 - l) * (1 - t))
        blot = smooth(fbm(P, 5.5, 2, 13), 0.15, 0.20) * smooth(P[:, 2], line, line - 0.03) * smooth(P[:, 0], 0.62, 0.75) * smooth(P[:, 0], 1.40, 1.25)
        c = mix(c, (0.075, 0.034, 0.016), blot * 0.9 * (1 - l))
        c = mix(c, (0.30, 0.17, 0.085), 0.5 * h * smooth(P[:, 0], 1.35, 1.60))
        return mix(c, (0.045, 0.022, 0.012), l * smooth(P[:, 2], 0.24, 0.12))
    beast('otter', size, torso=[((0.62, 0, 0.56), (0.42, 0.30, 0.29)), ((0.0, 0, 0.57), (0.68, 0.32, 0.31)), ((-0.76, 0, 0.55), (0.52, 0.36, 0.32))], ridge=0.70,
          head=(1.24, 0, 0.84), hr=0.345, snout=(0.02, 0.255, 0.165, 0.085), eye=(0.80, 0.50, 0.26, 0.080, 0.48), iris=(0.24, 0.10, 0.03), brow=0.9, neck=(0.285, 0.285), jaw=0.045, cheeks=1.12,
          legs=(0.66, 0.22, 0.40, -0.78, 0.27, 0.40, 0.108, 0.160), nose=(0.030, 0.016, 0.014), nosesize=0.078, whisk=0.32, claws=0.10, teeth=[(0.30, 0.42, 0.105, 0.026, 0), (0.05, 0.50, 0.085, 0.022, 1)],
          ear=dict(at=(-0.24, 0.80, 0.42), kind='round', dims=(0.17, 0.15, 0.55, 0.0), pink=(0.34, 0.17, 0.12)), slant=0.45, lidup=22, lids=(0.075, 0.036, 0.018),
          tail=[(-1.24, 0, 0.56), (-1.62, 0.02, 0.44), (-2.00, 0.02, 0.34), (-2.36, 0.0, 0.28), (-2.70, 0.0, 0.26)], tailr=[0.20, 0.185, 0.165, 0.130, 0.050], taillen=0.7,
          fur=0.095, aspect=0.42, relief=0.050, budget=8000, colour=coatfn((0.050, 0.020, 0.009), (0.135, 0.056, 0.024), (0.26, 0.120, 0.052), (0.17, 0.080, 0.036), 0.36, extra=own))


def wallaby(size=2048):
    """The stormy fiord's boss: a rain-soaked wallaby on its hind legs, fists wrapped like a boxer's."""
    def own(P, c, tone, h, t, l):
        c = mix(c, (0.34, 0.120, 0.040), 0.75 * smooth(np.linalg.norm((P - A(0.36, 0, 1.62)) / A(0.34, 0.40, 0.30), axis=1), 1.15, 0.65) * (1 - h))  # rusty shoulders
        front = smooth(P[:, 0] - 0.62 * (P[:, 2] - 1.0), 0.16, 0.30) * (1 - h) * (1 - l)
        c = mix(c, (0.52, 0.44, 0.34), 0.90 * front * (np.abs(P[:, 1]) < 0.36))  # pale belly
        c = mix(c, (0.62, 0.54, 0.43), 0.85 * h * smooth(np.abs(P[:, 2] - 1.93 + 0.32 * (P[:, 0] - 1.0)), 0.050, 0.020) * (np.abs(P[:, 1]) > 0.10) * (P[:, 0] > 0.86))  # a stripe along the cheek
        c = mix(c, (0.030, 0.022, 0.019), 0.90 * h * smooth(P[:, 0] + 0.02 * tone, 1.22, 1.34))
        return mix(c, (0.030, 0.022, 0.019), 0.92 * np.maximum(l * smooth(P[:, 2], 0.26, 0.14), t * smooth(P[:, 0], -1.55, -1.95)))

    def scar(P, N, col):
        d = np.abs(P[:, 1] - 0.13 + 0.45 * (P[:, 0] - 1.06))
        return mix(col, (0.46, 0.17, 0.13), 0.9 * smooth(d, 0.016, 0.007) * (P[:, 0] > 0.96) * (P[:, 0] < 1.20) * (N[:, 2] > 0.45))

    def gear(body, rig, rng):
        out, cloth, red = [], M.leather((0.62, 0.55, 0.42)), M.leather((0.42, 0.030, 0.018))
        for y in (1, -1):  # hand wraps, one end come loose
            a, b = A(0.56, 0.39 * y, 1.16), A(0.86, 0.31 * y, 1.10)
            ax = (b - a) / np.linalg.norm(b - a)
            u = np.cross(ax, A(0, 0, 1))
            u /= np.linalg.norm(u)
            v = np.cross(ax, u)
            for i in range(7):
                c = a + (b - a) * (0.22 + 0.13 * i)
                r = 0.112 - 0.004 * i
                tilt = 0.035 * math.sin(i * 2.1)
                pts = [c + (u * math.cos(k) + v * math.sin(k)) * r + ax * tilt * math.cos(k) for k in np.linspace(0, 2 * math.pi, 15)[:-1]]
                out.append((tube('wrap', pts, 0.030, red if i == 5 else cloth, 6, cyclic=True, flat=0.55, up=tuple(ax)), 'lower' + ('L' if y > 0 else 'R')))
            e = a + (b - a) * 0.30 - A(0, 0, 0.10)
            out.append((tube('end', [e, e + A(-0.05, 0.02 * y, -0.14), e + A(0.02, 0.05 * y, -0.27), e + A(-0.05, 0.03 * y, -0.40)], 0.040, cloth, 6, taper=[1, 1, 0.9, 0.6], flat=0.22, up=(0, 1, 0)), 'lower' + ('L' if y > 0 else 'R')))
        return out
    beast('wallaby', size, torso=[((0.30, 0, 1.46), (0.32, 0.31, 0.40)), ((-0.02, 0, 1.14), (0.44, 0.42, 0.52)), ((-0.40, 0, 0.88), (0.48, 0.49, 0.46))], ridge=1.10,
          head=(0.80, 0, 2.02), hr=0.300, snout=(0.30, 0.195, 0.118, 0.14), eye=(0.64, 0.66, 0.24, 0.080, 0.80), iris=(1.0, 0.30, 0.02), brow=1.25, neck=(0.28, 0.24), neckat=(0.46, 0, 1.74), jaw=0.05,
          legs=(0.44, 0.27, 1.44, -0.42, 0.32, 0.84, 0.135, 0.165), nose=(0.040, 0.026, 0.024), nosesize=0.072, whisk=0.16, claws=0.19, teeth=[(0.02, 0.42, 0.085, 0.030, 0), (0.0, 0.40, 0.07, 0.028, 1)],
          joints=dict(hips=(-0.36, 0, 0.94), spine=(-0.08, 0, 1.18), chest=(0.20, 0, 1.42), lower=(0.52, 0.40, 1.16), paw=(0.88, 0.31, 1.10), shin=(0.12, 0.42, 0.64), hock=(-0.54, 0.42, 0.20), toes=(0.10, 0.42, 0.10)),
          hands=0.72, arm=0.78, legz=0.38, toes=(-0.45, 0.45),
          ear=dict(at=(-0.20, 0.62, 0.66), kind='point', dims=(0.25, 0.60, 0.42, 0.06), col=(0.12, 0.080, 0.058), pink=(0.50, 0.28, 0.22)), slant=0.62, lidup=16, lids=(0.070, 0.045, 0.034),
          tail=[(-0.82, 0, 0.72), (-1.20, 0.02, 0.40), (-1.62, 0.04, 0.20), (-2.06, 0.0, 0.14), (-2.48, -0.05, 0.16)], tailr=[0.24, 0.19, 0.145, 0.11, 0.06], taillen=0.55,
          fur=0.20, aspect=0.36, relief=0.095, budget=12000, colour=coatfn((0.050, 0.036, 0.028), (0.130, 0.092, 0.068), (0.250, 0.185, 0.135), (0.46, 0.38, 0.29), 0.50, extra=own), marks=scar, extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] > 0.12) * (P[:, 0] < 0.62) * (P[:, 2] > 1.40) * (P[:, 2] < 1.95), 110, 0.055, 0.26, 0.10, A(-0.45, 0, -1), 0.26, 0.20),
              (lambda P, N: (N[:, 0] < -0.35) * (P[:, 2] > 0.95) * (P[:, 0] > -0.75) * (np.abs(P[:, 1]) < 0.16), 40, 0.07, 0.24, 0.11, A(-0.7, 0, -0.7), 0.36, 0.24)])


def hare(size=1024):
    """The Alps' trickster: a mountain hare halfway into its winter coat, in somebody's red scarf."""
    white = A(0.86, 0.86, 0.88)

    def own(P, c, tone, h, t, l):
        coat_ = smooth(P[:, 2] + 0.10 * fbm(P, 3, 2, 8), 0.62, 0.50) * (1 - h)
        c = mix(c, white, np.maximum(coat_, l) * 0.95)
        c = mix(c, white, h * smooth(np.linalg.norm((P - A(1.18, 0, 0.93)) / A(0.20, 0.24, 0.13), axis=1), 1.15, 0.80) * 0.9)
        c = mix(c, white * 0.95, 0.9 * h * smooth(np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - A(1.10, 0.20, 1.12), axis=1), 0.20, 0.13))
        return mix(c, white, t * 0.96)

    def gear(body, rig, rng):
        red, stripe = M.cloth((0.55, 0.030, 0.022)), M.cloth((0.78, 0.70, 0.55))
        tree, out = bvh([body]), []
        q, _ = wrap(tree, (0.66, 0, 0.88), (0.80, 0, 0.60), 36, 0.030)
        out.append((strap('scarf', q, (0.80, 0, 0.60), 0.150, 0.060, red), 'neck'))
        q, _ = wrap(tree, (0.70, 0, 0.82), (0.80, 0, 0.45), 36, 0.050)
        out.append((strap('scarf', q, (0.80, 0, 0.45), 0.110, 0.055, red), 'neck'))
        a = A(0.62, 0.30, 0.90)
        for k, (d1, d2) in enumerate(((A(-0.26, 0.10, 0.03), A(-0.58, 0.16, -0.06)), (A(-0.20, 0.17, -0.10), A(-0.42, 0.26, -0.28)))):
            pts = [a, a + d1, a + d2]
            out.append((tube('end', pts, 0.085, red, 8, taper=[0.7, 1.0, 1.05], flat=0.32, up=(0.1, 1, 0.3)), 'chest'))
            for f in (0.70, 0.86):
                c = a + d1 + (d2 - d1) * f
                out.append((tube('stripe', [c - (d2 - d1) * 0.045, c, c + (d2 - d1) * 0.045], 0.091, stripe, 8, taper=[1.03, 1.04, 1.05], flat=0.34, up=(0.1, 1, 0.3)), 'chest'))
        return out
    beast('hare', size, torso=[((0.40, 0, 0.66), (0.33, 0.265, 0.31)), ((0.02, 0, 0.72), (0.46, 0.31, 0.34)), ((-0.42, 0, 0.72), (0.42, 0.36, 0.40))], ridge=0.86,
          head=(0.94, 0, 1.06), hr=0.310, snout=(0.090, 0.215, 0.140, 0.105), eye=(0.52, 0.72, 0.22, 0.096, 0.92), iris=(0.62, 0.26, 0.03), brow=1.15, neck=(0.23, 0.22), jaw=0.03, cheeks=1.08,
          legs=(0.46, 0.17, 0.50, -0.44, 0.28, 0.62, 0.088, 0.142), nose=(0.24, 0.085, 0.080), nosesize=0.050, whisk=0.26, claws=0.10, teeth=[(0.02, 0.17, 0.13, 0.036, 0)],
          ear=dict(at=(-0.30, 0.36, 0.72), kind='round', dims=(0.24, 0.88, 0.24, 0.20), col=(0.20, 0.195, 0.22), pink=(0.62, 0.36, 0.31)), slant=0.55, lidup=20, lids=(0.20, 0.185, 0.19),
          tail=[(-0.78, 0, 0.88), (-0.88, 0, 0.96), (-0.96, 0, 1.03), (-1.02, 0, 1.09), (-1.06, 0, 1.13)], tailr=[0.10, 0.135, 0.145, 0.125, 0.06], taillen=1.1,
          fur=0.17, aspect=0.42, relief=0.080, budget=8000, colour=coatfn((0.080, 0.085, 0.115), (0.165, 0.170, 0.215), (0.34, 0.34, 0.40), tuple(white), 0.46, 0.08, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [
              (lambda P, N: (P[:, 0] < -0.84), 26, 0.07, 0.17, 0.11, lambda P: np.stack([-1 + 0 * P[:, 0], P[:, 1] * 3, 0.8 + 0 * P[:, 0]], 1), 0.55, 0.15),
              (lambda P, N: (P[:, 0] > 0.62) * (P[:, 0] < 0.78) * (P[:, 2] < 0.66), 26, 0.06, 0.17, 0.09, A(-0.2, 0, -1), 0.35, 0.2),
              (lambda P, N: near(P, c + A(-0.10 * r, 0, 0.95 * r), 0.10), 7, 0.045, 0.17, 0.08, A(-0.8, 0, 0.8), 0.8, 0.3)])


def tahr(size=1024):
    """The Alps' ram: a Himalayan tahr, short curved horns and a straw mane down to its knees."""
    straw = A(0.62, 0.42, 0.19)

    def own(P, c, tone, h, t, l):
        front = smooth(P[:, 0], -0.10, 0.25) * (1 - h) * (1 - l)
        c = mix(c, straw * (0.85 + 0.14 * tone)[:, None], front * 0.94)
        c = mix(c, (0.040, 0.024, 0.016), 0.92 * smooth(P[:, 0], 1.12, 1.26) * (P[:, 2] > 1.0))
        c = mix(c, (0.045, 0.028, 0.018), 0.85 * (1 - h) * (np.abs(P[:, 1]) < 0.07) * (P[:, 0] < -0.1) * (P[:, 2] > 1.1))
        return mix(c, (0.030, 0.020, 0.015), l * smooth(P[:, 2], 0.50, 0.24))

    def gear(body, rig, rng):
        out = []
        horn = M.horn((0.30, 0.215, 0.140), (0.055, 0.036, 0.024), 2, 1.5, 2.05)
        for y in (1, -1):
            pts = curve3([(1.02, 0.10 * y, 1.60), (1.00, 0.14 * y, 1.86), (0.84, 0.21 * y, 2.02), (0.62, 0.27 * y, 1.99), (0.50, 0.29 * y, 1.84)], 34)
            t = np.linspace(0, 1, 34)
            r = (0.155 * (1 - t) ** 0.60 + 0.012) * (1 + 0.12 * np.abs(np.sin(t * 22)) ** 3)
            out.append((tube('horn', pts, 1.0, horn, 14, taper=list(r), up=(0, y, 0.2)), 'head'))
        # A climber's rope round its middle.
        q, _ = wrap(bvh([body]), (-0.20, 0, 1.02), (1, 0, 0.10), 40, 0.035)
        out.append((strap('rope', q, (1, 0, 0.10), 0.085, 0.060, M.leather((0.42, 0.075, 0.020))), 'spine'))
        return out
    long = lambda a, w, n: (a, n, 0.068, 0.52, 0.125, w, 0.20, 0.16)
    beast('tahr', size, torso=[((0.42, 0, 1.06), (0.50, 0.44, 0.52)), ((-0.08, 0, 1.03), (0.54, 0.41, 0.46)), ((-0.58, 0, 1.02), (0.40, 0.37, 0.42))], ridge=1.25,
          head=(1.08, 0, 1.40), hr=0.325, snout=(0.27, 0.225, 0.155, 0.175), eye=(0.60, 0.68, 0.24, 0.080, 0.92), iris=(0.95, 0.52, 0.04), slit=True, brow=1.15, neck=(0.38, 0.31), jaw=0.03,
          legs=(0.50, 0.25, 0.80, -0.62, 0.25, 0.84, 0.112, 0.130), nose=(0.050, 0.034, 0.030), nosesize=0.075, hoof=True, teeth=[(0.10, 0.45, 0.07, 0.030, 1)],
          ear=dict(at=(-0.12, 0.86, 0.40), kind='point', dims=(0.17, 0.33, 1.20, 0.0), col=(0.115, 0.062, 0.030), pink=(0.34, 0.20, 0.15)), slant=0.60, lidup=14, lids=(0.055, 0.032, 0.020),
          tail=[(-0.94, 0, 1.18), (-1.06, 0, 1.24), (-1.15, 0, 1.28), (-1.22, 0, 1.30), (-1.28, 0, 1.30)], tailr=[0.075, 0.075, 0.070, 0.060, 0.035], taillen=1.0,
          fur=0.25, aspect=0.32, relief=0.100, budget=9000, colour=coatfn((0.060, 0.030, 0.014), (0.165, 0.085, 0.036), (0.33, 0.185, 0.080), (0.20, 0.110, 0.050), 0.66, extra=own), extra=gear,
          tufts=lambda c, r, J, tl: [
              long(lambda P, N: (P[:, 0] > 0.10) * (P[:, 0] < 0.98) * (np.abs(P[:, 1]) > 0.16) * (P[:, 2] > 0.66) * (P[:, 2] < 1.42) * (P[:, 0] < 0.95 - 0.1), A(-0.30, 0, -1), 210),
              (lambda P, N: (P[:, 0] > 0.55) * (P[:, 0] < 1.02) * (P[:, 2] > 0.60) * (P[:, 2] < 1.16) * (N[:, 0] > 0.2), 60, 0.070, 0.46, 0.12, A(-0.25, 0, -1), 0.26, 0.18),
              (lambda P, N: (P[:, 0] > 0.0) * (P[:, 0] < 0.86) * (N[:, 2] > 0.75) * (np.abs(P[:, 1]) < 0.16), 80, 0.055, 0.34, 0.11, A(-1, 0, 0.30), 0.55, 0.32)])


def weasel(size=1024):
    """The autumn woods' dancer: half a stoat, twice the cheek. Leaves stuck all over it."""
    white = A(0.88, 0.78, 0.60)

    def own(P, c, tone, h, t, l):
        line = 0.44 + 0.42 * smooth(P[:, 0], 0.50, 1.02) + 0.015 * tone
        c = mix(c, white, smooth(P[:, 2], line + 0.03, line - 0.03) * (P[:, 0] > -0.55) * (1 - l) * (1 - t))
        c = mix(c, white, 0.9 * l * smooth(P[:, 2], 0.17, 0.10))
        c = mix(c, (0.075, 0.026, 0.010), 0.75 * h * smooth(np.abs(P[:, 2] - 0.98), 0.075, 0.045) * smooth(P[:, 0], 1.12, 1.20))  # a bandit's stripe across the eyes
        return c

    def gear(body, rig, rng):
        out, tree = [], bvh([body])
        cols = [(0.46, 0.030, 0.010), (0.50, 0.120, 0.010), (0.42, 0.200, 0.014), (0.26, 0.022, 0.010)]
        for i, (x, y, bone) in enumerate(((0.52, 0.10, 'chest'), (0.20, -0.13, 'spine'), (-0.12, 0.12, 'spine'), (-0.52, -0.08, 'hips'), (-0.78, 0.13, 'hips'), (0.74, -0.10, 'chest'))):
            h = tree.ray_cast(Vector((x, y, 2)), Vector((0, 0, -1)))
            p, n = np.array(h[0]), np.array(h[1])
            a = i * 2.3
            d = unit(A(math.cos(a), math.sin(a), 0) - (A(math.cos(a), math.sin(a), 0) @ n) * n)
            s = np.cross(n, d)
            V, F = [p + n * 0.028], []
            m = 30
            for j in range(m):  # a maple leaf: five points
                q = j / m * 2 * math.pi
                r = 0.205 * (0.52 + 0.48 * abs(math.cos(2.5 * q)) ** 1.5) * (0.75 + 0.35 * math.cos(q))
                V.append(p + d * math.cos(q) * r + s * math.sin(q) * r + n * (0.030 + 0.10 * r + 0.025 * math.sin(3 * q)))
                F.append([0, 1 + j, 1 + (j + 1) % m])
            o = mesh_obj('leaf', np.array(V), F, M.leather(cols[i % 4]))
            md = o.modifiers.new('t', 'SOLIDIFY')
            md.thickness, md.offset = 0.014, 1
            kit._apply(o)
            out.append((o, bone))
        return out
    beast('weasel', size, torso=[((0.52, 0, 0.56), (0.36, 0.225, 0.25)), ((0.0, 0, 0.57), (0.60, 0.230, 0.245)), ((-0.62, 0, 0.55), (0.42, 0.26, 0.27))], ridge=0.68,
          head=(1.06, 0, 0.90), hr=0.335, snout=(0.07, 0.200, 0.108, 0.080), eye=(0.70, 0.54, 0.24, 0.096, 0.55), iris=(0.10, 0.62, 0.22), brow=0.95, neck=(0.205, 0.215), jaw=0.045,
          legs=(0.58, 0.16, 0.44, -0.66, 0.19, 0.44, 0.086, 0.112), nose=(0.24, 0.080, 0.065), nosesize=0.052, whisk=0.24, claws=0.11, teeth=[(0.25, 0.50, 0.105, 0.022, 0), (0.05, 0.60, 0.07, 0.018, 1)],
          ear=dict(at=(-0.16, 0.76, 0.58), kind='round', dims=(0.27, 0.24, 0.55, 0.0), pink=(0.58, 0.30, 0.22)), slant=0.52, lidup=24, lids=(0.22, 0.075, 0.018),
          tail=[(-0.98, 0, 0.58), (-1.22, 0.02, 0.60), (-1.44, 0.02, 0.70), (-1.62, 0.0, 0.84), (-1.74, 0.0, 0.98)], tailr=[0.080, 0.078, 0.076, 0.070, 0.035], taillen=0.9,
          fur=0.12, aspect=0.40, relief=0.060, budget=7000, colour=coatfn((0.20, 0.062, 0.014), (0.48, 0.165, 0.032), (0.74, 0.32, 0.075), tuple(white), 0.44, 0.05, extra=own), extra=gear,
          tufts=[(lambda P, N: (P[:, 0] > 0.70) * (P[:, 0] < 0.92) * (P[:, 2] > 0.50) * (np.abs(P[:, 1]) > 0.08), 40, 0.05, 0.14, 0.075, lambda P: np.stack([-1 + 0 * P[:, 0], P[:, 1] * 0.8, (P[:, 2] - 0.72) * 0.9], 1), 0.35, 0.2)])



if __name__ == '__main__':
    main(globals())
