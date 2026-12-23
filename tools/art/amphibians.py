"""Wet skins: the toad and the dart frog, the salamander and the electric eel, built like the other animals (rigged.py).
python amphibians.py toad dartfrog:512"""
import math

import numpy as np

import mats as M
from beasts import mix, ramp
from coat import relief, smooth, unit
from crawlers import gem
from kit import *
from reptiles import IVORY, SIDES, SKIN, Animal, Scales, belly_up, reptile, serpent
from rigged import A, main, thin


# ---------------------------------------------------------------- frogs and toads

def frog(name, size, p, seed=5):
    """Sitting, as they do. Bones: hips, chest, head, jaw, throat, thigh/shin/foot and upper/lower/hand with L or R, lidL/R."""
    rng = np.random.default_rng(seed)
    w = p['wide']
    J = {k: A(*v) for k, v in dict(hips=(-0.42, 0, 0.44), chest=(0.16, 0, 0.60), head=(0.44, 0, 0.74), jaw=(0.42, 0, 0.60), throat=(0.72, 0, 0.50), eye=(0.72, 0.36 * w, 1.05),
                                    thigh=(-0.44, 0.34 * w, 0.42), shin=(0.10, 0.78 * w, 0.50), foot=(-0.50, 0.80 * w, 0.12), upper=(0.34, 0.38 * w, 0.52), lower=(0.28, 0.72 * w, 0.36), hand=(0.46, 0.70 * w, 0.07)).items()}
    bones = {'hips': (None, J['hips']), 'chest': ('hips', J['chest']), 'head': ('chest', J['head']), 'jaw': ('head', J['jaw']), 'throat': ('jaw', J['throat'])}
    for s, m in SIDES:
        bones['lid' + s] = ('head', J['eye'] * m)
        for par, chain in (('chest', ('upper', 'lower', 'hand')), ('hips', ('thigh', 'shin', 'foot'))):
            for k in chain:
                bones[k + s] = (par, J[k] * m)
                par = k + s
    b = Sculpt()
    b.ell((-0.30, 0, 0.47), (0.58, 0.52 * w, 0.38), rot=(0, -0.30, 0), k=0.14).ell((0.18, 0, 0.60), (0.52, 0.52 * w, 0.38), rot=(0, -0.22, 0), k=0.14)
    b.ell((0.66, 0, 0.80), (0.46, 0.50 * w, 0.245), k=0.12).ell((0.98, 0, 0.755), (0.28, 0.40 * w, 0.165), k=0.10)
    for y in (1, -1):
        b.ell((1.21, 0.075 * y, 0.845), (0.03, 0.026, 0.022), k=0.015, cut=True)
        if p.get('glands'):
            b.ell((0.26, 0.40 * w * y, 0.90), (0.26, 0.13, 0.12), rot=(0, -0.25, 0.35 * y), k=0.05)
    er = p['er']
    reach = {'hips': [(A(-0.60, 0, 0.42), A(-0.20, 0, 0.50), 0.46 * w)], 'chest': [(A(0.02, 0, 0.56), A(0.30, 0, 0.64), 0.46 * w)], 'head': [(A(0.62, 0, 0.80), A(1.05, 0, 0.76), 0.36 * w)]}
    lr, pad = p['lr'], p.get('pads', 0)
    webs = []
    for s, m in SIDES:
        h, k, a = J['thigh'] * m, J['shin'] * m, J['foot'] * m
        b.cap(h, k, lr * 1.75, lr * 1.15, 0.10).cap(k, a + A(0, 0, 0.02), lr * 1.25, lr * 0.72, 0.02)
        ball = A(0.02, 1.0 * w * m[1], 0.075)
        b.cap(a, ball, lr * 0.72, lr * 0.62, 0.03)
        reach['thigh' + s] = [(h * 0.8 + k * 0.2, k, lr * 1.4)]
        reach['shin' + s] = [(k, a, lr)]
        reach['foot' + s] = [(a, ball, lr * 0.65), (ball, ball + A(0.32, 0.05 * m[1], 0), 0.13)]
        tips = []
        for t in (-0.55, -0.15, 0.25, 0.70):
            d = unit(A(1, (t + 0.25) * m[1], 0))
            q = ball + d * (0.40 - 0.10 * abs(t))
            q[2] = 0.035
            b.cap(ball, q, lr * 0.42, 0.036, 0.03)
            if pad:
                b.ell(q, (pad, pad, 0.035), k=0.02)
            tips.append(q)
        for i in range(3) if p.get('web') else ():
            c = (tips[i] + tips[i + 1]) / 2 * 0.62 + ball * 0.38
            b.ell(A(c[0], c[1], 0.040), (0.125, 0.075, 0.020), k=0.03)
        h, k, a = J['upper'] * m, J['lower'] * m, J['hand'] * m
        b.cap(h, k, lr * 1.25, lr * 0.92, 0.09).cap(k, a + A(0, 0, 0.02), lr * 0.95, lr * 0.70, 0.03)
        for t in (-1.0, -0.3, 0.35, 1.0):
            d = unit(A(1, t * 0.8 - 0.15 * m[1], 0))
            q = a + d * 0.20
            q[2] = 0.035
            b.cap(a, q, lr * 0.45, 0.036, 0.03)
            if pad:
                b.ell(q, (pad, pad, 0.035), k=0.02)
        reach['upper' + s] = [(h * 0.8 + k * 0.2, k, lr)]
        reach['lower' + s] = [(k, a + A(0, 0, 0.08), lr * 0.85)]
        reach['hand' + s] = [(a, a + A(0.16, 0, 0), 0.10)]
        e = J['eye'] * m
        b.ell(e - A(0.02, 0.02 * m[1], 0.02), (er * 1.32, er * 1.22, er * 1.22), k=0.06).ell(e, (er * 1.03,) * 3, k=0.02, cut=True)
        b.cap(e + A(er * 0.85, -er * 0.8 * m[1], er * 0.80), e + A(-er * 0.7, er * 0.7 * m[1], er * 1.30), er * 0.30, er * 0.26, 0.05)
    mat = SKIN()
    body = b.mesh('coat', p.get('res', 0.021), mat)
    jb = Sculpt().ell((0.74, 0, 0.610), (0.46, 0.45 * w, 0.075), k=0.05).ell((0.98, 0, 0.620), (0.27, 0.36 * w, 0.065), k=0.05).ell((0.70, 0, 0.545), (0.36, 0.34 * w, 0.085), k=0.05)
    jaw = jb.mesh('jawbone', p.get('res', 0.021) * 0.9, mat)
    sac = Sculpt().ell((0.74, 0, 0.555), (0.235, 0.25 * w, 0.105)).mesh('throat', 0.024, mat)
    sc = Scales([body, jaw, sac], rng, lambda P: np.full(len(P), p['gap']), 60000)
    thin(body, p['budget'])
    thin(jaw, p['budget'] // 10)
    thin(sac, 360)
    an = Animal(bones, reach, 0.05)
    an.skin(body)
    an.skin(jaw, 'jaw', 'jaw')
    an.skin(sac, 'throat', 'sac')
    an.eyes(J['eye'], er, p.get('yaw', 0.75), -0.12, p['iris'], p.get('lidup', 18), p.get('slant', 0.5), True, 'head', 'lid')
    if 'extras' in p:
        p['extras'](an, bvh([body]))
    eye_d = lambda P: np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - J['eye'], axis=1) / er
    wart = lambda P: p['warts'](P) if 'warts' in p else np.zeros(len(P))

    def bumps(P):
        e, i = sc.at(P)
        return smooth(e, 0.12, 0.75) * (sc.tone[i] > 0.15), e, i

    def high(P, N):
        k, e, _ = bumps(P)
        return (p['deep'] * k * wart(P) + 0.004 * smooth(e, 0, 0.4)) * smooth(eye_d(P), 1.05, 1.5) + 0.002 * fbm(P, 18, 2, 5)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(A(*p['lids']), (len(P), 1)) * (0.85 + 0.35 * fbm(P, 26, 2, 3))[:, None], None, 0.4
        k, e, i = bumps(P)
        c = p['colour'](P, N, sc.tone[i], o['paint'], k * wart(P))
        inside = smooth(P[:, 0], 0.48, 0.60) * smooth(np.abs(P[:, 1]) / w, 0.40, 0.33)
        if o['paint'] == 'jaw':
            c = mix(c, (0.50, 0.12, 0.13), smooth(N[:, 2], 0.45, 0.8) * inside)
        elif o['paint'] == 'hide':
            c = mix(c, (0.42, 0.085, 0.095), smooth(N[:, 2], -0.45, -0.85) * inside * smooth(P[:, 2], 0.74, 0.70))
        c = c * (0.80 + 0.20 * smooth(e, 0.0, 0.3))[:, None]
        c = mix(c, (0.010, 0.007, 0.006), 0.9 * smooth(eye_d(P), 1.40, 1.08) * (o['paint'] == 'hide'))
        return np.clip(c, 0, 1), relief(high, tx, 0.004, 0.9), p['rough']
    finish_(name, an, painter, size)


def finish_(name, an, painter, size):
    from rigged import finish
    finish(name, an.items, an.rig, painter, size)


def toad(size=1024):
    """The Mud Toad: as wide as it is long, warts all over, still wet from the last pool."""
    dark, brown, ochre, rust = A(0.030, 0.020, 0.010), A(0.115, 0.066, 0.024), A(0.40, 0.235, 0.070), A(0.50, 0.120, 0.025)

    def colour(P, N, tone, part, wart):
        if part == 'sac':
            return mix(np.tile(A(0.78, 0.50, 0.16), (len(P), 1)), rust, smooth(fbm(P, 7, 2, 4), 0.1, 0.3) * 0.7)
        n = fbm(P, 2.1, 3, 6)
        c = ramp(0.48 + 0.55 * n, tuple(dark * 1.6), tuple(brown), tuple(brown * 1.9))
        c = mix(c, dark, smooth(fbm(P * A(1, 1.3, 1), 2.7, 2, 12), 0.10, 0.17) * smooth(N[:, 2], -0.1, 0.3) * 0.85)
        c = mix(c, ochre * 1.1, smooth(np.abs(P[:, 1]), 0.055, 0.030) * smooth(N[:, 2], 0.3, 0.6) * (P[:, 0] < 0.9) * 0.9)  # a stripe down its back
        bar = np.sin(P[:, 0] * 17 + np.abs(P[:, 1]) * 5) > 0.45
        c = mix(c, dark, bar * (np.abs(P[:, 1]) > 0.62) * 0.75)
        c = mix(c, rust * (1.0 + 0.3 * tone)[:, None], wart * 0.95)
        c = mix(c, ochre, smooth(N[:, 2], -0.05, -0.55) * smooth(P[:, 2], 0.75, 0.6) * 0.9)
        if part == 'jaw':
            c = mix(c, ochre, np.full(len(P), 0.75))
            c = mix(c, dark, smooth(fbm(P, 6, 2, 2), 0.16, 0.24) * 0.7)
        mud = smooth(P[:, 2] + 0.10 * fbm(P, 5, 2, 8), 0.22, 0.12)
        return mix(c, (0.040, 0.026, 0.016), mud * 0.8)
    frog('toad', size, dict(wide=1.12, er=0.165, lr=0.115, glands=True, web=True, gap=0.085, deep=0.034, warts=lambda P: smooth(P[:, 2], 0.42, 0.60) * smooth(np.abs(P[:, 0] - 0.95), 0.12, 0.25), iris=(1.0, 0.50, 0.03),
                            lids=(0.15, 0.085, 0.030), colour=colour, budget=8600, rough=0.30, lidup=14, slant=0.65))


def dartfrog(size=512):
    """A dart frog: no predator dares to eat one, and it knows. Yellow and black above, legs as blue as a lighter flame."""
    sun, black, blue = A(0.95, 0.52, 0.012), A(0.008, 0.008, 0.012), A(0.012, 0.13, 0.78)

    def colour(P, N, tone, part, wart):
        x, y, z = P.T
        if part == 'sac':
            return np.tile(blue * 1.1, (len(P), 1))
        c = np.tile(sun, (len(P), 1)) * (0.9 + 0.2 * fbm(P, 3, 2, 3))[:, None]
        c = mix(c, black, smooth(fbm(P * A(0.8, 1.2, 1), 2.3, 2, 7) + 0.18 * smooth(np.abs(y), 0.30, 0.05), 0.10, 0.13))
        limb = np.maximum(smooth(np.abs(y), 0.50, 0.56), smooth(z, 0.36, 0.30))
        spots_ = smooth(fbm(P, 7.5, 2, 21), 0.17, 0.21)
        c = mix(c, mix(np.tile(blue, (len(P), 1)), black, spots_), limb)
        c = mix(c, blue * 0.7, smooth(N[:, 2], -0.2, -0.6))
        c = mix(c, black, smooth(np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - A(0.72, 0.33, 1.05), axis=1), 0.34, 0.29))  # black round the eyes, so they burn
        return c
    frog('dartfrog', size, dict(wide=0.92, er=0.170, lr=0.090, pads=0.062, gap=0.06, deep=0.004, iris=(1.0, 0.20, 0.015), lids=(0.015, 0.015, 0.02), colour=colour, budget=3400, rough=0.16, lidup=24, slant=0.30, res=0.023))


# ---------------------------------------------------------------- the salamander

def salamander(size=1024):
    """The Fire Salamander: fat, black and shiny, splashed with orange, with embers for warts."""
    black, fire, gold = A(0.012, 0.011, 0.014), A(0.92, 0.13, 0.006), A(1.0, 0.34, 0.012)

    def face(b):
        b.ell((1.10, 0, 0.60), (0.42, 0.40, 0.235), k=0.12).ell((1.42, 0, 0.565), (0.27, 0.31, 0.160), k=0.10)
        for y in (1, -1):
            b.ell((1.665, 0.095 * y, 0.62), (0.03, 0.026, 0.024), k=0.02, cut=True).ell((0.92, 0.32 * y, 0.60), (0.22, 0.13, 0.15), k=0.08)

    def jaw(b):
        b.ell((1.24, 0, 0.415), (0.44, 0.29, 0.075), k=0.05)
        for y in (1, -1):
            b.cap((0.94, 0.25 * y, 0.43), (1.46, 0.17 * y, 0.435), 0.095, 0.080, 0.05)
        b.cap((1.46, 0.17, 0.435), (1.46, -0.17, 0.435), 0.080, 0.080, 0.04)

    def colour(P, N, tone, q):
        c = np.tile(black, (len(P), 1))
        x, y = P[:, 0], np.abs(P[:, 1])
        rows = np.sin(x * 5.4 + 0.8) * 0.16 + fbm(P, 2.4, 3, 14) - 1.6 * np.abs(y - 0.21) * (x > -0.75) + 0.02 - 0.30 * smooth(x, 0.62, 0.80) * smooth(x, 1.9, 1.5)
        spot = smooth(rows, 0.02, 0.055) * smooth(P[:, 2], 0.22, 0.32)
        hot = np.clip(fbm(P, 3.5, 2, 4) + 0.5, 0, 1)
        c = mix(c, mix(np.tile(fire, (len(P), 1)), gold, hot), spot)
        c = mix(c, mix(np.tile(fire, (len(P), 1)), gold, 0.6 * np.ones(len(P))), smooth(np.hypot((x - 1.12) / 1.5, (y - 0.33) / 0.8), 0.195, 0.175) * (P[:, 2] > 0.52))  # a patch over each eye
        c = mix(c, fire * 0.9, smooth(np.sin(P[:, 1] * 0 + x * 13), 0.35, 0.5) * (y > 0.52) * 0.95)  # rings round its legs
        return mix(c, (0.10, 0.030, 0.020), belly_up(P, 0.20) * smooth(N[:, 2], 0.0, -0.5) * 0.8)

    def extras(an, tree):
        for i, x in enumerate((0.55, 0.30, 0.04, -0.23, -0.50, -0.78, -1.08, -1.38)):
            bone = 'chest' if x > 0.12 else 'spine' if x > -0.3 else 'hips' if x > -0.7 else 'tail1' if x > -1.0 else 'tail2'
            k = 1.0 - 0.07 * max(0, i - 3)
            for y in (1, -1):
                an.solid(gem(tree, (x, 0.115 * y * k, 1.6), (x, 0.09 * y * k, 0.4), 0.062 * k, 1.45), bone)
    reptile('salamander', size, dict(
        joints=dict(hips=(-0.52, 0, 0.42), spine=(-0.20, 0, 0.44), chest=(0.18, 0, 0.45), neck=(0.52, 0, 0.47), skull=(0.86, 0, 0.55), jaw=(0.92, 0, 0.47), eye=(1.20, 0.285, 0.755),
                    upper=(0.36, 0.30, 0.38), lower=(0.40, 0.66, 0.42), hand=(0.52, 0.80, 0.08), thigh=(-0.54, 0.28, 0.38), shin=(-0.38, 0.68, 0.42), foot=(-0.48, 0.84, 0.08)),
        tail=[(-0.76, 0, 0.42), (-1.06, 0, 0.37), (-1.38, 0, 0.32), (-1.70, 0, 0.27), (-2.02, 0, 0.21), (-2.34, 0, 0.16), (-2.64, 0, 0.12)], tailr=[0.255, 0.235, 0.21, 0.18, 0.145, 0.105, 0.055],
        torso=[((-0.44, 0, 0.42), (0.42, 0.36, 0.28)), ((-0.02, 0, 0.42), (0.52, 0.42, 0.31)), ((0.36, 0, 0.45), (0.36, 0.37, 0.27))], neck=(0.27, 0.27), girth=0.34, lr=0.125, foot=0.18, toe=1.3, er=0.125, yaw=0.70,
        skull=[((0.96, 0, 0.60), (1.42, 0, 0.57), 0.29)], face=face, jaw=jaw, mouth=lambda P: smooth(P[:, 0], 0.96, 1.06) * smooth(np.abs(P[:, 1]), 0.26, 0.20) * smooth(P[:, 2], 0.62, 0.56), gap=lambda P: np.full(len(P), 0.036), deep=0.004, grout=0.12,
        iris=(1.0, 0.60, 0.04), lids=(0.030, 0.022, 0.022), lidup=16, slant=0.65, colour=colour, budget=8200, extras=extras, pale=False))


# ---------------------------------------------------------------- the eel

def eel(size=1024):
    """The Electric Eel: a broad flat head, a fin that runs all the way, and lamps down both sides."""
    slate, deep, orange = A(0.040, 0.105, 0.130), A(0.008, 0.020, 0.030), A(0.95, 0.27, 0.030)

    def head(b, z):
        b.ell((0.24, 0, z + 0.03), (0.38, 0.265, 0.180), k=0.09).ell((0.56, 0, z + 0.015), (0.24, 0.225, 0.125), k=0.09)
        for y in (1, -1):
            b.ell((0.785, 0.085 * y, z + 0.05), (0.03, 0.024, 0.022), k=0.015, cut=True).ell((-0.02, 0.225 * y, z - 0.01), (0.10, 0.13, 0.045), rot=(0, 0.25, -0.5 * y), k=0.03)  # and a little fin behind each cheek

    def colour(P, N, tone, q, th):
        c = ramp(0.5 + 0.8 * fbm(P, 2.4, 3, 5), tuple(deep * 1.5), tuple(slate), tuple(slate * 1.8))
        fin = smooth(np.abs(P[:, 1]), 0.05, 0.03) * smooth(P[:, 2], 0.17, 0.23)
        c = mix(c, mix(np.tile(A(0.10, 0.50, 0.62), (len(P), 1)), deep, 0.7 * (np.sin(P[:, 0] * 44) > 0.2)), fin * 0.95)
        c = mix(c, deep, smooth(fbm(P, 4.2, 2, 17), 0.14, 0.20) * 0.7 * (1 - fin))
        side = P[:, 2] + 0.02 * np.sin(P[:, 0] * 11)
        return mix(c, orange, smooth(side, -0.015, -0.075) * (0.55 + 0.45 * smooth(P[:, 0], -1.6, 0.0)))

    def extras(an, tree, z0):
        for i in range(12):
            x = -0.42 - 0.30 * i
            r = 0.050 * (1 - 0.035 * i)
            for y in (1, -1):
                an.solid(gem(tree, (x, 1.2 * y, z0 + 0.30), (x, 0, z0 + 0.03), r, 1.9), f's{min(13, int(-x / 0.30))}')
    fin = [((-0.75 - 0.27 * i, 0, 0.22 + 0.21 - 0.004 * i), (0.20, 0.030, 0.15 - 0.004 * i)) for i in range(13)]
    fin += [((-4.18, 0, 0.24), (0.24, 0.032, 0.19))]
    serpent('eel', size, n=14, seg=0.30, z0=0.22, radius=lambda f: 0.165 + 0.085 * math.sin(math.pi * min(1, f * 1.0 + 0.22)) ** 0.9 - 0.13 * max(0, f - 0.55) / 0.45, head=head, jaw=lambda b, z: b.ell((0.40, 0, z - 0.110), (0.42, 0.215, 0.070), k=0.05).ell((0.62, 0, z - 0.105), (0.20, 0.185, 0.055), k=0.05),
            colour=colour, iris=(0.75, 0.95, 0.25), lids=(0.025, 0.060, 0.075), er=0.078, eyeat=(0.42, 0.190, 0.110), yaw=0.80, budget=7200, hood=fin, extras=extras, gap=0.030, fang=0.07, lidup=20, slant=0.6, tongue=False, deep=0.15, plates=False, rough=0.14, blend=0.035)


if __name__ == '__main__':
    main(globals())
