"""Scales instead of fur: lizards, snakes, the crocodile, the scorpion and the leech. One mesh, a skeleton, one texture, like the
other animals (rigged.py). python reptiles.py lizard croc:2048"""
import math

import numpy as np
from scipy.spatial import cKDTree

import mats as M
from beasts import mix, ramp
from coat import relief, smooth, unit
from crawlers import eye, gem, set_co
from kit import *
from rigged import A, Rig, finish, lid, main, thin

SIDES = (('L', A(1, 1, 1)), ('R', A(1, -1, 1)))
SKIN = lambda: M.vcol(0.8, 0.0, 40.0, 'skin')
IVORY = lambda lo=0.0, hi=1.0: M.horn((0.72, 0.62, 0.44), (0.30, 0.21, 0.12), 0, lo, hi)


class Scales:
    """An even spread of scales over a body. at(P): how far from the nearest groove (0 in it, about 1 in the middle), and which scale."""

    def __init__(self, objs, rng, gap, n=60000, stretch=(1, 1, 1)):
        P = np.concatenate([scatter(o, n // len(objs), rng)[0] for o in objs])
        self.k = A(*stretch)
        q = P * self.k
        g = gap(P)
        t = cKDTree(q)
        alive = np.ones(len(q), bool)
        keep = []
        for i in range(len(q)):
            if alive[i]:
                keep.append(i)
                alive[t.query_ball_point(q[i], g[i])] = False
        self.P, self.g = P[keep], g[keep]
        self.tree = cKDTree(q[keep])
        self.tone = rng.normal(0, 1, len(keep))
        print('  ', len(keep), 'scales', flush=True)

    def at(self, P):
        d, i = self.tree.query(P * self.k, k=2)
        return (d[:, 1] - d[:, 0]) / self.g[i[:, 0]], i[:, 0]


class Animal:
    """Collects the parts of one animal and hands them to finish()."""

    def __init__(self, bones, reach, soft=0.045):
        self.rig, self.items = Rig(bones, reach, soft), []

    def skin(self, o, w=None, paint='hide', detail=1.0):
        o['paint'], o['detail'] = paint, detail
        n = get_mesh(o)[0]
        self.items.append((o, self.rig.weights(n) if w is None else self.rig.rigid(len(n), w) if isinstance(w, str) else w))
        return o

    def solid(self, o, bone):
        self.items.append((o, self.rig.rigid(len(get_mesh(o)[0]), bone)))
        return o

    def eyes(self, c, r, yaw, pitch, iris, lidup, slant, slit=True, bone='head', lids=None):
        for s, m in SIDES:
            self.solid(eye(A(*c) * m, r, yaw * m[1], pitch, (M.cateye if slit else M.eye)(iris)), bone)
            l = lid(A(*c) * m, r * 1.12, yaw, lidup, slant, m[1])
            l.data.materials.append(SKIN())
            self.skin(l, lids and lids + s or bone, 'lid')


def tooth(p, d, ln, r, mat):
    d = unit(A(*d))
    return lathe('tooth', p, d, [(-ln * 0.2, r), (ln * 0.35, r * 0.8), (ln, r * 0.08), (ln, 0)], mat, 6)


# ---------------------------------------------------------------- on four legs

def reptile(name, size, p, seed=3):
    """Bones: hips, spine, chest, neck, head, jaw, tail1-6, thigh/shin/foot and upper/lower/hand with L or R, lidL/R."""
    rng = np.random.default_rng(seed)
    J = {k: A(*v) for k, v in p['joints'].items()}
    tail = [A(*q) for q in p['tail']]
    bones = {'hips': (None, J['hips']), 'spine': ('hips', J['spine']), 'chest': ('spine', J['chest']), 'neck': ('chest', J['neck']), 'head': ('neck', J['skull']), 'jaw': ('head', J['jaw'])}
    for i in range(6):
        bones[f'tail{i + 1}'] = (f'tail{i}' if i else 'hips', tail[i])
    for s, m in SIDES:
        bones['lid' + s] = ('head', J['eye'] * m)
        for par, chain in (('chest', ('upper', 'lower', 'hand')), ('hips', ('thigh', 'shin', 'foot'))):
            for k in chain:
                bones[k + s] = (par, J[k] * m)
                par = k + s
    bones.update(p.get('bones', {}))
    lr, fw = p['lr'], p['foot']
    b = Sculpt()
    for c, r in p['torso']:
        b.ell(c, r, k=0.16)
    b.cap(J['neck'], J['skull'], p['neck'][0], p['neck'][1], 0.12)
    p['face'](b)
    er = p['er']
    for y in (1, -1):
        e = J['eye'] * A(1, y, 1)
        b.ell(e, (er * 1.02,) * 3, k=0.02, cut=True)
        b.cap(e + A(er * 0.9, -er * 0.85 * y, er * 0.78), e + A(-er * 0.7, er * 0.8 * y, er * 1.25), er * 0.34, er * 0.28, 0.05)  # a stern brow
    claws = IVORY(0, 0.3) if p.get('pale') else M.horn((0.16, 0.12, 0.09), (0.03, 0.022, 0.018), 0, 0, 0.3)
    nails = []
    reach = {'hips': [(J['hips'] + A(-0.12, 0, 0), J['hips'] + A(0.08, 0, 0), p['girth'])], 'spine': [(J['spine'], (J['spine'] + J['chest']) / 2, p['girth'])],
             'chest': [(J['chest'], J['neck'] + A(-0.10, 0, 0), p['girth'])], 'neck': [(J['neck'], J['skull'] - A(0.08, 0, 0), p['neck'][1] * 0.95)], 'head': p['skull']}
    for s, m in SIDES:
        for names, k in ((('upper', 'lower', 'hand'), 1.0), (('thigh', 'shin', 'foot'), 1.15)):
            h, e, f = (J[n] * m for n in names)
            r = lr * k
            b.cap(h, e, r * 1.45, r * 1.0, 0.12).cap(e, f + A(0, 0, r * 0.6), r * 0.98, r * 0.72, 0.03)
            c = A(f[0], f[1], fw * 0.42)
            b.ell(c + A(fw * 0.3, 0, 0), (fw * 0.85, fw * 0.75, fw * 0.42), k=0.05)
            for t in (-0.75, -0.25, 0.3, 0.85):
                d = unit(A(1.0, t * 0.9 + 0.35 * m[1], 0))
                q = c + d * fw * p.get('toe', 1.35)
                q[2] = fw * 0.20
                b.cap(c + d * fw * 0.5, q, fw * 0.24, fw * 0.19, 0.03)
                nails.append((tube('claw', [q + d * fw * 0.05 + A(0, 0, fw * 0.05), q + d * fw * 0.32 + A(0, 0, fw * 0.10), q + d * fw * 0.55 - A(0, 0, fw * 0.12)], fw * 0.13, claws, 6, taper=[1, 0.8, 0.1]), names[2] + s))
            reach[names[0] + s] = [(h * 0.85 + e * 0.15, e, r * 1.1)]
            reach[names[1] + s] = [(e, f + A(0, 0, r * 0.5), r * 0.85)]
            reach[names[2] + s] = [(c, c + A(fw * 0.9, 0, 0), fw * 0.7)]
    b.path(tail, p['tailr'], 0.10)
    for i in range(6):
        reach[f'tail{i + 1}'] = [(tail[i] - (A(0.10, 0, 0) if i == 0 else 0), tail[i + 1], p['tailr'][i])]
    for op in p.get('more', []):
        op(b)
    reach.update(p.get('reach', {}))
    an = Animal(bones, reach)
    skinmat = SKIN()
    body = b.mesh('coat', p.get('res', 0.021), skinmat)
    jb = Sculpt()
    p['jaw'](jb)
    jaw = jb.mesh('jawbone', p.get('res', 0.021) * 0.85, skinmat)
    studs = p['studs'](bvh([body]), skinmat) if 'studs' in p else []
    sc = Scales([body, jaw], rng, p['gap'], p.get('spread', 60000))
    thin(body, p['budget'])
    thin(jaw, p['budget'] // 9)
    an.skin(body, None, 'hide')
    an.skin(jaw, 'jaw', 'jaw')
    for o in studs:
        an.skin(o, None, 'stud')
    an.eyes(J['eye'], er, p['yaw'], p.get('pitch', -0.1), p['iris'], p.get('lidup', 22), p.get('slant', 0.55), True, 'head', 'lid')
    for o, bone in nails:
        an.solid(o, bone)
    for q, d, ln, r, bone in p.get('teeth', []):
        an.solid(tooth(q, d, ln, r, IVORY()), bone)
    if 'extras' in p:
        p['extras'](an, bvh([body]))
    eye_d = lambda P: np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - J['eye'], axis=1) / er

    def high(P, N):
        e, _ = sc.at(P)
        return p.get('deep', 0.013) * smooth(e, 0.0, 0.42) * smooth(eye_d(P), 1.05, 1.5) + 0.0025 * fbm(P, 20, 2, 5)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(A(*p['lids']), (len(P), 1)) * (0.85 + 0.35 * fbm(P, 26, 2, 3))[:, None], None, 0.5
        e, i = sc.at(P)
        col = p['colour'](P, N, sc.tone[i], sc.P[i])
        if o['paint'] == 'jaw':
            inside = smooth(N[:, 2], 0.25, 0.7) * p['mouth'](P)
            col = mix(col, (0.34, 0.075, 0.065), inside)
        else:
            col = mix(col, (0.30, 0.060, 0.055), smooth(N[:, 2], -0.45, -0.85) * p['mouth'](P))
        if o['paint'] == 'stud':
            return np.clip(col * p.get('studtone', 1.2), 0, 1), None, 0.6
        g = p.get('grout', 0.58)
        col = col * (1 - g + g * smooth(e, 0.02, 0.34))[:, None] * (1 + 0.10 * sc.tone[i])[:, None]
        col = mix(col, (0.008, 0.006, 0.005), 0.9 * smooth(eye_d(P), 1.42, 1.08))
        return np.clip(col, 0, 1), relief(high, tx, 0.004, 0.9), 0.48 + 0.12 * np.clip(fbm(P, 3, 2, 8), -1, 1)
    finish(name, an.items, an.rig, painter, size)


def belly_up(P, z0, soft=0.10):
    return smooth(P[:, 2], z0 + soft, z0 - soft)


def lizard(size=1024):
    """The Monitor Lizard: long neck, long tail, heavy shoulders; blue-black, with rows of yellow rosettes, so it stands out in the green."""
    dark, mid, cream = A(0.010, 0.016, 0.024), A(0.030, 0.050, 0.066), A(0.80, 0.52, 0.05)

    def face(b):
        b.ell((1.30, 0, 0.72), (0.36, 0.27, 0.215), k=0.12).ell((1.62, 0, 0.665), (0.30, 0.185, 0.135), k=0.10).ell((1.12, 0, 0.62), (0.22, 0.30, 0.20), k=0.10)
        for y in (1, -1):
            b.ell((1.83, 0.075 * y, 0.735), (0.045, 0.035, 0.03), k=0.02, cut=True)

    def jaw(b):
        b.cap((1.14, 0.12, 0.505), (1.70, 0.075, 0.525), 0.085, 0.062, 0.05).cap((1.14, -0.12, 0.505), (1.70, -0.075, 0.525), 0.085, 0.062, 0.05).ell((1.40, 0, 0.50), (0.42, 0.15, 0.07), k=0.05).cap((1.70, 0.07, 0.525), (1.70, -0.07, 0.525), 0.062, 0.062, 0.03)

    def colour(P, N, tone, q):
        x, y, z = q.T
        along = np.where(x < -0.62, x * 1.0, x)
        # Rosettes in rings round the body: whole scales take one colour, so the edges are crisp.
        row = np.round(along / 0.27)
        a = np.arctan2(y, z - 0.42) * 2.6 + (row % 2) * 1.57
        ring = np.hypot((along / 0.27 - row) * 1.9, np.sin(a) * 1.15)
        c = mix(np.tile(mid, (len(P), 1)), dark, smooth(0.5 * tone + 0.3 + z, 0.2, 1.4))
        body = (x < 0.75).astype(float)
        c = mix(c, cream, body * ((ring > 0.38) & (ring < 0.78)).astype(float) * smooth(z, 0.22, 0.34) * 0.9)
        c = mix(c, dark * 0.7, body * (ring <= 0.38).astype(float) * 0.8)
        band = (np.sin(x * 8.5) > 0.35).astype(float) * (x < -1.2)
        c = mix(c, cream * 0.85, band * 0.75)
        c = mix(c, (0.50, 0.40, 0.19), belly_up(P, 0.24) * smooth(N[:, 2], 0.1, -0.4))
        throat = smooth(x, 0.85, 1.05) * smooth(z, 0.66, 0.52)
        c = mix(c, (0.55, 0.42, 0.13), throat * 0.8)
        stripe = np.abs(z - 0.70 + 0.10 * (x - 1.3)) < 0.035
        return mix(c, dark * 0.5, (stripe & (x > 1.0) & (np.abs(y) > 0.15)).astype(float) * 0.8)
    reptile('lizard', size, dict(
        joints=dict(hips=(-0.50, 0, 0.46), spine=(-0.20, 0, 0.48), chest=(0.18, 0, 0.48), neck=(0.58, 0, 0.52), skull=(1.05, 0, 0.66), jaw=(1.12, 0, 0.56), eye=(1.40, 0.185, 0.80),
                    upper=(0.40, 0.26, 0.42), lower=(0.44, 0.62, 0.46), hand=(0.52, 0.74, 0.07), thigh=(-0.52, 0.24, 0.42), shin=(-0.36, 0.64, 0.46), foot=(-0.48, 0.78, 0.07)),
        tail=[(-0.70, 0, 0.44), (-1.08, 0, 0.37), (-1.48, 0, 0.29), (-1.90, 0, 0.22), (-2.34, 0, 0.16), (-2.78, 0, 0.11), (-3.20, 0, 0.08)], tailr=[0.235, 0.20, 0.165, 0.135, 0.105, 0.075, 0.035],
        torso=[((-0.42, 0, 0.45), (0.42, 0.31, 0.27)), ((-0.02, 0, 0.44), (0.50, 0.37, 0.29)), ((0.38, 0, 0.47), (0.34, 0.29, 0.25))], neck=(0.215, 0.185), girth=0.30, lr=0.105, foot=0.165, er=0.098, yaw=0.62,
        skull=[((1.14, 0, 0.68), (1.62, 0, 0.67), 0.23)], face=face, jaw=jaw, mouth=lambda P: smooth(P[:, 0], 1.12, 1.22) * smooth(np.abs(P[:, 1]), 0.16, 0.12), gap=lambda P: 0.052 + 0.016 * (P[:, 0] < 0.8), iris=(0.95, 0.52, 0.04),
        lids=(0.10, 0.10, 0.045), colour=colour, budget=8200, teeth=[((x, y * w, 0.585), (0, 0, -1), 0.075, 0.022, 'head') for y in (1, -1) for x, w in ((1.78, 0.085), (1.62, 0.13), (1.46, 0.155))]))


def basilisk(size=1024):
    """Runs on water: bright green, long-legged, with a sail on its head, its back and its tail."""
    deep, leaf, lime, spot = A(0.010, 0.095, 0.045), A(0.025, 0.260, 0.085), A(0.30, 0.52, 0.06), A(0.20, 0.62, 0.70)

    def face(b):
        b.ell((1.02, 0, 0.92), (0.30, 0.235, 0.22), k=0.10).ell((1.28, 0, 0.855), (0.24, 0.15, 0.125), k=0.09)
        b.ell((0.78, 0, 1.22), (0.34, 0.045, 0.30), rot=(0, 0.55, 0), k=0.06)  # the crest
        for y in (1, -1):
            b.ell((1.46, 0.06 * y, 0.905), (0.04, 0.03, 0.027), k=0.02, cut=True)

    def jaw(b):
        b.ell((1.12, 0, 0.735), (0.33, 0.135, 0.060), k=0.05).cap((0.92, 0.11, 0.75), (1.36, 0.05, 0.755), 0.058, 0.048, 0.04).cap((0.92, -0.11, 0.75), (1.36, -0.05, 0.755), 0.058, 0.048, 0.04)

    def sail(b):
        for i in range(7):  # on the back
            x = 0.30 - i * 0.135
            b.ell((x, 0, 0.90 - 0.05 * abs(i - 3)), (0.085, 0.036, 0.25 - 0.022 * abs(i - 3)), rot=(0, -0.22, 0), k=0.05)
        for i in range(7):  # on the tail
            x = -0.92 - i * 0.16
            b.ell((x, 0, 0.66 - 0.045 * i), (0.10, 0.034, 0.20 - 0.017 * i), rot=(0, -0.30, 0), k=0.05)

    def colour(P, N, tone, q):
        x, y, z = q.T
        c = ramp(0.35 + 0.35 * z + 0.12 * tone, tuple(deep), tuple(leaf), (0.055, 0.36, 0.085))
        side = (np.sin(x * 11 + 1.0) > 0.55) & (np.abs(y) > 0.12)
        c = mix(c, spot * 0.9, side.astype(float) * smooth(z, 0.45, 0.55) * smooth(z, 0.78, 0.70) * 0.8)
        fin = smooth(np.abs(P[:, 1]), 0.075, 0.045) * smooth(P[:, 2], *((0.74, 0.82))) * (P[:, 0] < 0.5) + smooth(np.abs(P[:, 1]), 0.075, 0.045) * (P[:, 2] > 1.10) + smooth(np.abs(P[:, 1]), 0.07, 0.04) * (P[:, 0] < -0.8) * smooth(P[:, 2], 0.52 + 0.28 * (P[:, 0] + 0.8), 0.60 + 0.28 * (P[:, 0] + 0.8))
        rays = 0.5 + 0.5 * np.sin(P[:, 0] * 46 + P[:, 2] * 10)
        c = mix(c, lime * (0.75 + 0.45 * rays)[:, None], np.clip(fin, 0, 1) * 0.92)
        c = mix(c, (0.52, 0.58, 0.20), belly_up(P, 0.44) * smooth(N[:, 2], 0.0, -0.5) * (z > 0.3))
        c = mix(c, lime, smooth(x, 0.85, 1.0) * smooth(z, 0.86, 0.76) * 0.9)
        return mix(c, deep * 0.6, (x < -1.6) * (np.sin(x * 14) > 0.2) * 0.8)
    reptile('basilisk', size, dict(
        joints=dict(hips=(-0.45, 0, 0.62), spine=(-0.20, 0, 0.65), chest=(0.10, 0, 0.67), neck=(0.42, 0, 0.72), skull=(0.80, 0, 0.88), jaw=(0.90, 0, 0.78), eye=(1.10, 0.165, 0.99),
                    upper=(0.26, 0.17, 0.62), lower=(0.22, 0.44, 0.56), hand=(0.36, 0.50, 0.06), thigh=(-0.46, 0.18, 0.58), shin=(-0.18, 0.52, 0.66), foot=(-0.40, 0.60, 0.06)),
        tail=[(-0.62, 0, 0.60), (-0.98, 0, 0.52), (-1.36, 0, 0.42), (-1.78, 0, 0.32), (-2.22, 0, 0.23), (-2.68, 0, 0.15), (-3.10, 0, 0.10)], tailr=[0.155, 0.115, 0.088, 0.070, 0.055, 0.042, 0.022],
        torso=[((-0.38, 0, 0.62), (0.30, 0.20, 0.19)), ((-0.06, 0, 0.64), (0.40, 0.225, 0.215)), ((0.24, 0, 0.67), (0.26, 0.19, 0.18))], neck=(0.145, 0.135), girth=0.21, lr=0.070, foot=0.150, toe=1.75, er=0.098, yaw=0.72,
        skull=[((0.86, 0, 0.90), (1.28, 0, 0.86), 0.19), ((0.80, 0, 1.0), (0.62, 0, 1.42), 0.10)], face=face, jaw=jaw, more=[sail], mouth=lambda P: smooth(P[:, 0], 0.88, 0.96) * smooth(np.abs(P[:, 1]), 0.13, 0.10) * smooth(P[:, 2], 0.86, 0.80),
        gap=lambda P: np.full(len(P), 0.050), iris=(1.0, 0.75, 0.05), lids=(0.035, 0.22, 0.06), colour=colour, budget=8200, deep=0.011))


def croc(size=2048):
    """The Old Crocodile: as long as a boat, moss on its back, a scar over its snout, and one tooth short."""
    dark, olive, mossy, cream = A(0.020, 0.026, 0.012), A(0.085, 0.092, 0.036), A(0.080, 0.135, 0.020), A(0.46, 0.38, 0.19)

    def face(b):
        b.ell((1.36, 0, 0.74), (0.46, 0.44, 0.27), k=0.14).ell((1.86, 0, 0.68), (0.50, 0.29, 0.155), k=0.12).ell((2.42, 0, 0.67), (0.42, 0.235, 0.125), k=0.10).ell((2.72, 0, 0.70), (0.20, 0.235, 0.15), k=0.08)
        b.ell((1.14, 0.30, 0.62), (0.26, 0.20, 0.22), k=0.12).ell((1.14, -0.30, 0.62), (0.26, 0.20, 0.22), k=0.12)
        for y in (1, -1):
            b.ell((2.74, 0.105 * y, 0.83), (0.085, 0.075, 0.06), k=0.05).ell((2.77, 0.105 * y, 0.885), (0.04, 0.035, 0.05), k=0.015, cut=True)
            b.ell((1.46, 0.225 * y, 0.955), (0.20, 0.155, 0.155), k=0.08)  # the eyes sit up high
        b.cap((1.70, 0.20, 0.86), (2.16, -0.10, 0.815), 0.016, 0.014, 0.02, cut=True)  # the scar

    def jaw(b):
        for y in (1, -1):
            b.cap((1.16, 0.30 * y, 0.475), (1.95, 0.20 * y, 0.485), 0.115, 0.088, 0.06).cap((1.95, 0.20 * y, 0.485), (2.70, 0.135 * y, 0.50), 0.088, 0.085, 0.05)
        b.ell((1.60, 0, 0.45), (0.58, 0.27, 0.105), k=0.08).ell((2.25, 0, 0.465), (0.55, 0.165, 0.085), k=0.08)

    def studs(tree, mat):
        out = []
        for row, y0 in ((0, 0.10), (1, 0.27), (2, 0.42)):
            for i in range(13):
                x = 0.72 - i * 0.155 - 0.07 * (row % 2)
                for m in (1, -1):
                    k = (1.0 - 0.18 * row) * (0.8 + 0.4 * ((i * 7 + row * 3) % 5) / 5)
                    out.append((x, y0 * m * (1.0 if x > -0.75 else 0.7), k))
        for i in range(11):  # down the tail: two rows that run into one
            x = -1.32 - i * 0.215
            for m in ((1, -1) if i < 5 else (0,)):
                out.append((x, 0.12 * m * (1 - i * 0.12), 1.15 - 0.055 * i))
        objs = []
        for x, y, k in out:
            hit = tree.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))
            if not hit[0]:
                continue
            q, n = A(*hit[0]), A(*hit[1])
            o = lathe('stud', (0, 0, 0), (0, 0, 1), [(-0.03, 0.085 * k), (0.03 * k, 0.074 * k), (0.115 * k, 0.012), (0.12 * k, 0)], mat, 7)
            t = unit(A(1, 0, 0) - n[0] * n)
            v = get_mesh(o)[0]
            v[:, 0] -= 0.5 * np.maximum(0, v[:, 2])  # swept back
            set_co(o, v @ np.stack([t * 1.35, np.cross(n, t) * 0.62, n * 1.15], 0) + q)
            objs.append(o)
        return [join(objs, 'studs')]

    def colour(P, N, tone, q):
        x, y, z = q.T
        c = ramp(0.45 + 0.22 * tone + 0.35 * fbm(q, 1.7, 3, 2), tuple(dark), tuple(olive * 0.75), tuple(olive * 1.35))
        band = smooth(np.sin(x * 5.2 + 0.5 * np.sin(y * 5)), 0.35, 0.7) * smooth(z, 0.35, 0.5)
        c = mix(c, dark, band * 0.65)
        c = mix(c, cream, belly_up(P, 0.33, 0.13) * smooth(N[:, 2], 0.35, -0.35))
        c = mix(c, cream * 0.9, smooth(x, 1.0, 1.3) * smooth(P[:, 2], 0.60, 0.52) * 0.85)
        c = mix(c, mossy * (0.8 + 0.4 * tone)[:, None], smooth(fbm(q, 2.6, 3, 9), 0.05, 0.42) * smooth(N[:, 2], 0.35, 0.8) * smooth(z, 0.5, 0.62) * 0.8)
        scar = np.abs(P[:, 1] + (P[:, 0] - 1.70) * 0.652 - 0.20) < 0.030
        return mix(c, (0.42, 0.20, 0.13), (scar & (P[:, 0] > 1.66) & (P[:, 0] < 2.2) & (N[:, 2] > 0.3)).astype(float))
    teeth = []
    for y in (1, -1):
        for i in range(10):
            f = i / 9
            x = 1.50 + 1.25 * f
            w = 0.275 - 0.10 * f + 0.05 * (i >= 8)
            if not (y > 0 and i == 6):  # that one stayed in a tree
                teeth.append(((x, w * y, 0.600), (0.05, 0.25 * y, -1), 0.150 if i % 3 else 0.205, 0.040, 'head'))
            if i < 9:
                teeth.append(((x + 0.07, (w - 0.045) * y, 0.545), (0.05, 0.32 * y, 1), 0.120 if i % 3 != 1 else 0.17, 0.036, 'jaw'))
    reptile('croc', size, dict(
        joints=dict(hips=(-0.80, 0, 0.56), spine=(-0.35, 0, 0.58), chest=(0.20, 0, 0.58), neck=(0.72, 0, 0.60), skull=(1.05, 0, 0.66), jaw=(1.08, 0, 0.54), eye=(1.53, 0.265, 1.00),
                    upper=(0.48, 0.40, 0.50), lower=(0.50, 0.84, 0.52), hand=(0.62, 0.98, 0.09), thigh=(-0.82, 0.36, 0.50), shin=(-0.60, 0.88, 0.54), foot=(-0.74, 1.04, 0.09)),
        tail=[(-1.10, 0, 0.54), (-1.55, 0, 0.47), (-2.02, 0, 0.40), (-2.50, 0, 0.32), (-2.98, 0, 0.25), (-3.44, 0, 0.18), (-3.88, 0, 0.13)], tailr=[0.36, 0.305, 0.25, 0.20, 0.155, 0.11, 0.05],
        torso=[((-0.70, 0, 0.53), (0.55, 0.44, 0.35)), ((-0.10, 0, 0.52), (0.70, 0.56, 0.39)), ((0.45, 0, 0.55), (0.45, 0.46, 0.34))], neck=(0.36, 0.34), girth=0.45, lr=0.155, foot=0.225, er=0.115, yaw=0.62, pitch=-0.05,
        skull=[((1.15, 0, 0.72), (2.75, 0, 0.68), 0.27)], face=face, jaw=jaw, studs=studs, studtone=1.25, mouth=lambda P: smooth(P[:, 0], 1.18, 1.35) * smooth(np.abs(P[:, 1]), 0.30, 0.22) * smooth(P[:, 2], 0.72, 0.64), res=0.026,
        gap=lambda P: 0.066 + 0.034 * ((np.abs(P[:, 1]) < 0.5) & (P[:, 0] < 0.9) & (P[:, 2] > 0.5)), deep=0.020, iris=(1.0, 0.62, 0.02), lids=(0.075, 0.080, 0.032), lidup=14, slant=0.75, colour=colour, budget=11500, teeth=teeth, pale=True))


# ---------------------------------------------------------------- snakes

def serpent(name, size, *, n, seg, radius, head, z0, colour, iris, lids, er, eyeat, yaw, jaw, budget, hood=(), extras=None, gap=0.055, seed=3, fang=0.17, slant=0.7, lidup=16, res=0.019, tongue=True, deep=1.0, plates=True, rough=0.42, blend=0.12):
    """A snake stretched out along X, its neck at the origin. Bones: b0..bn-1 down the body (each with a leaf of the same place that
    carries the skin: s0.., so the hood can open without moving what follows), head, jaw, tongue."""
    rng = np.random.default_rng(seed)
    at = lambda i: A(-seg * i, 0, z0)
    bones, reach = {}, {}
    for i in range(n):
        bones[f'b{i}'] = (f'b{i - 1}' if i else None, at(i))
        bones[f's{i}'] = (f'b{i}', at(i))
        reach[f's{i}'] = [(at(i) + A(-0.02, 0, 0), at(i + 1) + A(0.02, 0, 0), radius(i / n))]
    bones['head'], bones['jaw'], bones['tongue'] = ('b0', at(0)), ('head', A(0.06, 0, z0 - 0.06)), ('head', A(0.30, 0, z0 - 0.07))
    reach['head'] = [(at(0) + A(0.10, 0, 0.02), at(0) + A(0.5, 0, 0.02), 0.20)]
    b = Sculpt().path([at(i * 0.5) for i in range(2 * n + 1)], [radius(i / (2 * n)) for i in range(2 * n + 1)], 0.05)
    for c, r in hood:
        b.ell(c, r, k=blend)
    head(b, z0)
    for y in (1, -1):
        e = A(*eyeat) * A(1, y, 1) + A(0, 0, z0)
        b.ell(e, (er * 1.02,) * 3, k=0.02, cut=True)
        b.cap(e + A(er * 0.95, -er * 0.7 * y, er * 0.70), e + A(-er * 0.8, er * 0.6 * y, er * 1.28), er * 0.36, er * 0.30, 0.045)
    mat = SKIN()
    body = b.mesh('coat', res, mat)
    jb = Sculpt()
    jaw(jb, z0)
    under = jb.mesh('jawbone', res * 0.85, mat)
    an = Animal(bones, reach, 0.05)
    sc = Scales([body, under], rng, lambda P: np.full(len(P), gap) * (0.75 + 0.25 * (P[:, 0] < 0)), 70000, (0.72, 1, 1))
    thin(body, budget)
    thin(under, 700)
    an.skin(body)
    an.skin(under, 'jaw', 'jaw')
    an.eyes(A(*eyeat) + A(0, 0, z0), er, yaw, -0.12, iris, lidup, slant)
    for s, m in SIDES:
        an.solid(tube('fang', [A(*q) * m + A(0, 0, z0) for q in ((0.50, 0.095, -0.03), (0.52, 0.10, -0.03 - fang * 0.6), (0.48, 0.10, -0.03 - fang))], 0.026, IVORY(), 7, taper=[1, 0.75, 0.08], up=(1, 0, 0)), 'head')
    red = M.vcol(0.35, 0.0, 30.0, 'tongue')
    t = tube('tongue', [A(0.30, 0, z0 - 0.07), A(0.62, 0, z0 - 0.07), A(0.86, 0, z0 - 0.05)], 0.022, red, 5, flat=0.5)
    fork = [tube('tongue', [A(0.85, 0, z0 - 0.05), A(0.96, 0.03 * y, z0 - 0.03), A(1.06, 0.085 * y, z0 - 0.02)], 0.016, red, 4, taper=[1, 0.8, 0.2]) for y in (1, -1)]
    for o in (t, *fork) if tongue else ():
        set_cols(o.data, np.tile(A(0.42, 0.015, 0.03), (len(o.data.vertices), 1)))
        an.solid(o, 'tongue')
    if extras:
        extras(an, bvh([body]), z0)
    eye_d = lambda P: np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - A(*eyeat) - A(0, 0, z0), axis=1) / er
    under_ = lambda P, N: smooth(N[:, 2], -0.35, -0.62) * (P[:, 0] < 0.05)

    def high(P, N):
        e, _ = sc.at(P)
        u = under_(P, N)
        ribs = 0.012 * plates * smooth(np.abs(np.sin(P[:, 0] / 0.115 * np.pi)), 0.02, 0.35)
        return (0.013 * deep * smooth(e, 0.0, 0.45) * (1 - u) + ribs * u) * smooth(eye_d(P), 1.05, 1.5)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(A(*lids), (len(P), 1)) * (0.85 + 0.35 * fbm(P, 26, 2, 3))[:, None], None, 0.5
        e, i = sc.at(P)
        q = sc.P[i] - A(0, 0, z0)
        col = colour(P - A(0, 0, z0), N, sc.tone[i], q, np.arctan2(q[:, 1], q[:, 2]))
        inside = smooth(P[:, 0], 0.08, 0.16) * smooth(np.abs(P[:, 1]), 0.17, 0.12)
        col = mix(col, (0.42, 0.085, 0.090), inside * smooth(N[:, 2] * (1 if o['paint'] == 'jaw' else -1), 0.35, 0.75) * (P[:, 2] < z0 + 0.05))
        u = under_(P, N)
        groove = 1 - (1 - smooth(e, 0.02, 0.34)) * 0.55 * min(1, deep * 2) * (1 - u) - (1 - smooth(np.abs(np.sin(P[:, 0] / 0.115 * np.pi)), 0.02, 0.35)) * 0.45 * u * plates
        col = col * groove[:, None] * (1 + 0.08 * sc.tone[i])[:, None]
        col = mix(col, (0.008, 0.006, 0.005), 0.9 * smooth(eye_d(P), 1.42, 1.08))
        return np.clip(col, 0, 1), relief(high, tx, 0.004, 0.9), rough
    finish(name, an.items, an.rig, painter, size)


def arrowhead(w=0.255, ln=0.62, h=0.150):
    """A viper's head: wide behind the eyes, blunt in front."""
    def fn(b, z):
        b.ell((0.20, 0, z + 0.03), (0.26, w * 0.72, h), k=0.08).ell((0.13, 0.11, z), (0.17, w * 0.62, h * 0.85), k=0.07).ell((0.13, -0.11, z), (0.17, w * 0.62, h * 0.85), k=0.07)
        b.ell((ln * 0.80, 0, z + 0.02), (0.22, w * 0.62, h * 0.72), k=0.08)
        for y in (1, -1):
            b.ell((ln * 1.12, 0.055 * y, z + 0.05), (0.03, 0.024, 0.022), k=0.015, cut=True)
    return fn


def underjaw(w=0.20, ln=0.60):
    def fn(b, z):
        b.ell((ln * 0.52, 0, z - 0.125), (ln * 0.55, w * 0.72, 0.052), k=0.04)
        for y in (1, -1):
            b.cap((0.06, w * 0.75 * y, z - 0.10), (ln * 0.95, w * 0.34 * y, z - 0.105), 0.052, 0.045, 0.04)
    return fn


def rattler(size=1024):
    """The Rattlesnake: diamonds down its back, a stack of dry rings at the end."""
    sand, brown, cream = A(0.185, 0.060, 0.032), A(0.022, 0.008, 0.007), A(0.78, 0.60, 0.33)

    def colour(P, N, tone, q, th):
        s = -q[:, 0]
        c = ramp(0.45 + 0.20 * tone, tuple(sand * 0.7), tuple(sand), tuple(sand * 1.25))
        u = (s / 0.46) % 1 - 0.5
        d = np.abs(u) * 2 + np.abs(th) / 1.35  # diamonds, whole scales at a time
        body = (s > 0.10).astype(float)
        c = mix(c, cream, body * (d < 1.05))
        c = mix(c, brown, body * (d < 0.84))
        c = mix(c, sand * 0.95, body * (d < 0.40))
        blot = (np.hypot((((s / 0.46) + 0.5) % 1 - 0.5) * 2.4, (np.abs(th) - 1.65) / 0.36) < 0.8).astype(float)
        c = mix(c, brown * 1.3, body * blot * 0.85)
        rings = (s > 3.55) & (np.sin((s - 3.55) * 17) > 0)
        c = mix(mix(c, cream, (s > 3.55).astype(float)), brown * 0.6, rings.astype(float))
        c = mix(c, brown, (1 - body) * ((np.abs(q[:, 2] - 0.02 + 0.32 * (q[:, 0] - 0.35)) < 0.040) & (np.abs(q[:, 1]) > 0.10)))  # the mask
        return mix(c, cream * 0.92, smooth(N[:, 2], -0.15, -0.5))

    def extras(an, tree, z0):
        dry = M.horn((0.62, 0.46, 0.24), (0.32, 0.20, 0.09), 0, 0, 0.6)
        x = -3.98
        for i in range(8):
            r = (0.088 - 0.0045 * i) * (0.8 if i == 0 else 1)
            an.solid(lathe('ring', (x, 0, z0), (-1, 0, 0), [(-0.01, r * 0.55), (0.012, r), (0.040, r * 1.02), (0.062, r * 0.6), (0.068, 0)], dry, 10), 's13')
            x -= 0.058
    serpent('rattler', size, n=14, seg=0.29, z0=0.20, radius=lambda f: 0.125 + 0.105 * math.sin(math.pi * min(1, f * 1.02 + 0.10)) ** 0.9 - 0.075 * max(0, f - 0.7) / 0.3, head=arrowhead(), jaw=underjaw(), colour=colour, iris=(1.0, 0.70, 0.08), lids=(0.20, 0.11, 0.05),
            er=0.080, eyeat=(0.36, 0.150, 0.085), yaw=0.75, budget=6200, extras=extras)


def viper(size=1024):
    """The Sand Viper: short, thick, terracotta and black, with a horn over each eye."""
    sand, dusk, cream = A(0.52, 0.115, 0.035), A(0.045, 0.014, 0.012), A(0.80, 0.58, 0.32)

    def colour(P, N, tone, q, th):
        s = -q[:, 0]
        c = ramp(0.5 + 0.22 * tone, tuple(sand * 0.8), tuple(sand), tuple(sand * 1.18))
        body = (s > 0.08).astype(float)
        zig = np.abs(th - 0.62 * np.sign(np.sin(s * 8.2)) * np.abs(np.sin(s * 8.2)) ** 0.5)
        c = mix(c, dusk, body * (zig < 0.42) * 0.9)
        c = mix(c, dusk * 1.4, body * (np.abs(np.abs(th) - 1.75) < 0.16) * (np.sin(s * 16) > 0.1) * 0.8)
        c = mix(c, dusk * 0.6, (s > 2.95).astype(float))
        c = mix(c, dusk, (1 - body) * ((np.abs(q[:, 2] - 0.03 + 0.34 * (q[:, 0] - 0.35)) < 0.038) & (np.abs(q[:, 1]) > 0.10)))
        return mix(c, cream, smooth(N[:, 2], -0.15, -0.5))

    def extras(an, tree, z0):
        for s, m in SIDES:
            an.solid(tube('horn', [A(*q) * m + A(0, 0, z0) for q in ((0.34, 0.145, 0.165), (0.30, 0.175, 0.30), (0.20, 0.205, 0.41))], 0.045, M.horn((0.62, 0.42, 0.20), (0.20, 0.09, 0.04), 2, 0.3, 0.6), 7, taper=[1.15, 0.75, 0.08], up=(1, 0, 0)), 'head')
    serpent('viper', size, n=12, seg=0.27, z0=0.21, radius=lambda f: 0.125 + 0.125 * math.sin(math.pi * min(1, f * 1.0 + 0.12)) ** 0.8 - 0.09 * max(0, f - 0.72) / 0.28, head=arrowhead(0.285, 0.58, 0.155), jaw=underjaw(0.22, 0.56), colour=colour,
            iris=(1.0, 0.45, 0.04), lids=(0.38, 0.22, 0.10), er=0.082, eyeat=(0.34, 0.158, 0.085), yaw=0.75, budget=5600, extras=extras)


def cobra(size=2048):
    """The King Cobra: gold and black, a hood as wide as a door, with two eyes that aren't eyes on the back of it."""
    gold, black, cream = A(0.50, 0.285, 0.050), A(0.022, 0.014, 0.014), A(0.76, 0.60, 0.30)

    def head(b, z):
        b.ell((0.26, 0, z + 0.04), (0.34, 0.215, 0.165), k=0.08).ell((0.56, 0, z + 0.025), (0.24, 0.165, 0.120), k=0.08)
        for y in (1, -1):
            b.ell((0.77, 0.06 * y, z + 0.06), (0.032, 0.026, 0.024), k=0.015, cut=True)

    def colour(P, N, tone, q, th):
        s = -q[:, 0]
        x, y = P[:, 0], P[:, 1]
        c = ramp(0.5 + 0.20 * tone, tuple(gold * 0.65), tuple(gold), tuple(gold * 1.3))
        neck = (s > 0.05).astype(float)
        band = np.sin(s * 9.5) > 0.42
        c = mix(c, black, neck * band * (s > 1.65) * 0.92)
        back, front = smooth(N[:, 2], 0.1, 0.45), smooth(N[:, 2], -0.1, -0.45)
        # The false eyes on the hood, and the line that joins them.
        for m in (1, -1):
            r = np.hypot((x + 0.70) / 0.95, y - 0.27 * m)
            c = mix(c, cream, back * (r < 0.185))
            c = mix(c, black, back * (r < 0.145))
            c = mix(c, (0.75, 0.13, 0.03), back * (r < 0.070))
        bow = np.abs(np.hypot((x + 0.74) / 1.0, y) - 0.33)
        c = mix(c, cream, back * (bow < 0.035) * (x < -0.74) * (np.abs(y) < 0.30))
        rim = smooth(np.abs(y), 0.50, 0.58)
        c = mix(c, black, rim * 0.85)
        bars = np.sin(s * 15) > 0.45
        c = mix(c, cream, front)
        c = mix(c, black * 1.8, front * bars * (s > 0.30) * (s < 1.7) * (np.abs(y) < 0.40) * 0.85)
        crown = (1 - neck) * smooth(np.abs(q[:, 1]) + 0.35 * np.abs(q[:, 0] - 0.18), 0.13, 0.09) * (q[:, 2] > 0.08)
        c = mix(c, (0.80, 0.52, 0.07), crown)  # lighter plates on top, like a crown
        return mix(c, black, (1 - neck) * ((np.abs(q[:, 2] - 0.035 + 0.25 * (q[:, 0] - 0.4)) < 0.035) & (np.abs(q[:, 1]) > 0.12)))
    hood = [((-0.30, 0, 0.27), (0.42, 0.40, 0.125)), ((-0.74, 0, 0.27), (0.52, 0.615, 0.115)), ((-1.22, 0, 0.27), (0.42, 0.40, 0.125))]
    serpent('cobra', size, n=17, seg=0.34, z0=0.27, radius=lambda f: 0.15 + 0.125 * math.sin(math.pi * min(1, f * 0.95 + 0.10)) ** 0.9 - 0.12 * max(0, f - 0.66) / 0.34, head=head, jaw=underjaw(0.205, 0.72), colour=colour,
            iris=(1.0, 0.30, 0.02), lids=(0.30, 0.16, 0.03), er=0.092, eyeat=(0.44, 0.165, 0.100), yaw=0.70, budget=9800, hood=hood, gap=0.062, fang=0.22, lidup=12, slant=0.8, res=0.023)


# ---------------------------------------------------------------- the leech

def leech(size=512):
    """Bones: mid, then fore1, fore2 (with the mouth) and hind1, hind2. A round mouth full of little teeth, and two eyes on top."""
    P0 = {'mid': (0, 0, 0.27), 'fore1': (0.28, 0, 0.27), 'fore2': (0.58, 0, 0.27), 'hind1': (-0.28, 0, 0.27), 'hind2': (-0.60, 0, 0.25)}
    par = {'mid': None, 'fore1': 'mid', 'fore2': 'fore1', 'hind1': 'mid', 'hind2': 'hind1'}
    bones = {k: (par[k], A(*v)) for k, v in P0.items()}
    c = lambda k: A(*P0[k])
    reach = {'mid': [(A(-0.24, 0, 0.27), A(0.24, 0, 0.27), 0.27)], 'fore1': [(c('fore1'), c('fore2') - A(0.04, 0, 0), 0.25)], 'fore2': [(c('fore2'), A(0.95, 0, 0.27), 0.2)], 'hind1': [(c('hind1'), c('hind2') + A(0.04, 0, 0), 0.25)], 'hind2': [(c('hind2'), A(-1.0, 0, 0.2), 0.18)]}
    b = Sculpt().path([A(x, 0, z) for x, z in ((-0.98, 0.17), (-0.62, 0.24), (-0.2, 0.28), (0.25, 0.28), (0.62, 0.27), (0.82, 0.28))], [0.12, 0.215, 0.275, 0.265, 0.215, 0.215], 0.05)
    b.ell((-1.06, 0, 0.11), (0.17, 0.20, 0.10), k=0.06).ell((0.92, 0, 0.29), (0.13, 0.235, 0.235), k=0.05).ell((1.08, 0, 0.29), (0.15, 0.155, 0.155), k=0.04, cut=True)
    for y in (1, -1):
        b.ell((0.62, 0.13 * y, 0.47), (0.115, 0.11, 0.115), k=0.05).ell((0.665, 0.14 * y, 0.52), (0.092,) * 3, k=0.015, cut=True)
    o = b.mesh('coat', 0.019, SKIN())
    thin(o, 2300)
    an = Animal(bones, reach, 0.07)
    an.skin(o)
    an.eyes((0.665, 0.14, 0.52), 0.090, 0.45, -0.25, (0.95, 0.75, 0.10), 26, 0.5, False, 'fore2')
    for i in range(9):
        a = i / 9 * 6.283
        d = A(0, math.cos(a), math.sin(a))
        an.solid(tooth(A(0.985, 0, 0.29) + d * 0.145, -d * 0.9 + A(0.45, 0, 0), 0.085, 0.024, IVORY()), 'fore2')

    ring = lambda P: np.sin(P[:, 0] * 52)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(A(0.10, 0.018, 0.030), (len(P), 1)), None, 0.3
        n = fbm(P, 4, 3, 2)
        c = ramp(0.45 + 0.5 * n, (0.030, 0.008, 0.016), (0.095, 0.018, 0.034), (0.17, 0.035, 0.050))
        th = np.abs(np.arctan2(P[:, 1], P[:, 2] - 0.25))
        c = mix(c, (0.72, 0.25, 0.03), smooth(np.abs(th - 0.85 - 0.06 * np.sin(P[:, 0] * 13)), 0.13, 0.07) * (P[:, 0] < 0.9))
        c = mix(c, (0.40, 0.15, 0.10), smooth(N[:, 2], -0.2, -0.6))
        c = mix(c, (0.50, 0.055, 0.075), smooth(P[:, 0], 0.93, 0.99) * smooth(np.hypot(P[:, 1], P[:, 2] - 0.29), 0.20, 0.17))
        c = c * (1 - 0.35 * smooth(ring(P), -0.3, -0.9))[:, None]
        return np.clip(c, 0, 1), relief(lambda p, q: 0.010 * smooth(ring(p), -1, 0.4), tx, 0.004, 0.8), 0.22
    finish('leech', an.items, an.rig, painter, size)


# ---------------------------------------------------------------- the scorpion

def scorpion(size=1024):
    """Bones as a spider's (body, belly, thigh/shin, fang, palp), and more: arm, claw and finger with L or R, belly t1-t4 and sting for the tail."""
    amber, rust, dark = A(0.62, 0.24, 0.035), A(0.23, 0.065, 0.016), A(0.045, 0.014, 0.008)
    b = Sculpt()
    b.ell((0.42, 0, 0.48), (0.42, 0.40, 0.20), k=0.04)
    for i in range(5):  # plates, each riding over the next
        x, w = 0.06 - i * 0.215, 0.41 - 0.035 * abs(i - 1)
        b.ell((x, 0, 0.48), (0.20, w, 0.205 - 0.008 * i), rot=(0, 0.16, 0), k=0.025)
        b.ell((x - 0.10, 0, 0.535), (0.085, w * 0.94, 0.155), rot=(0, 0.16, 0), k=0.03)
    b.ell((-0.2, 0, 0.40), (0.85, 0.30, 0.16), k=0.05)
    bones = {'body': (None, A(0.05, 0, 0.46)), 'belly': ('body', A(-0.98, 0, 0.50))}
    reach = {'body': [(A(-0.80, 0, 0.46), A(0.5, 0, 0.46), 0.36)]}
    tail = [A(*q) for q in ((-0.98, 0, 0.50), (-1.36, 0, 0.66), (-1.62, 0, 1.00), (-1.66, 0, 1.42), (-1.44, 0, 1.78), (-1.08, 0, 1.98))]
    names = ['belly', 't1', 't2', 't3', 't4']
    for i, n in enumerate(names):
        if i:
            bones[n] = (names[i - 1], tail[i])
        d = tail[i + 1] - tail[i]
        up = unit(np.cross(d, A(0, 1, 0)))
        r = 0.155 - 0.008 * i
        b.cap(tail[i] + d * 0.14, tail[i + 1] - d * 0.10, r * 0.86, r, 0.02)
        for y in (1, -1):  # keels
            b.cap(tail[i] + d * 0.2 - up * r * 0.72 + A(0, r * 0.62 * y, 0), tail[i + 1] - d * 0.10 - up * r * 0.86 + A(0, r * 0.68 * y, 0), r * 0.24, r * 0.30, 0.025)
        reach[n] = [(tail[i], tail[i + 1], r)]
    bones['sting'] = ('t4', tail[5])
    b.ell(tail[5] + A(0.20, 0, 0.02), (0.235, 0.185, 0.180), rot=(0, 0.35, 0), k=0.03)
    reach['sting'] = [(tail[5] + A(0.06, 0, 0), tail[5] + A(0.34, 0, -0.02), 0.17)]
    for s, m in SIDES:
        for i, (a, out) in enumerate(((52, 0.86), (16, 0.92), (-22, 0.98), (-58, 1.10))):
            d = A(math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
            x0 = 0.34 - i * 0.19
            h, k, f = (A(x0, 0, 0) + d * 0.30 + A(0, 0, 0.42)) * m, (A(x0, 0, 0) + d * (0.30 + out * 0.42) + A(0, 0, 0.74)) * m, (A(x0, 0, 0) + d * (0.30 + out) + A(0, 0, 0.02)) * m
            an_ = k * 0.45 + f * 0.55 + A(0, 0, 0.09)
            bones[f'thigh{s}{i}'], bones[f'shin{s}{i}'] = ('body', h), (f'thigh{s}{i}', k)
            b.cap(h, k, 0.080, 0.070, 0.04).cap(k, an_, 0.068, 0.050, 0.02).cap(an_, f + A(0, 0, 0.03), 0.046, 0.022, 0.02)
            reach[f'thigh{s}{i}'] = [(h * 0.85 + k * 0.15, k, 0.07)]
            reach[f'shin{s}{i}'] = [(k, an_, 0.06), (an_, f, 0.035)]
        q = [A(*v) * m for v in ((0.62, 0.26, 0.42), (0.86, 0.68, 0.50), (1.26, 0.74, 0.50))]
        bones['palp' + s], bones['claw' + s] = ('body', q[0]), ('palp' + s, q[1])
        b.cap(q[0], q[1], 0.115, 0.125, 0.05).cap(q[1], q[2], 0.120, 0.110, 0.025)
        b.ell(A(1.50, 0.70, 0.50) * m, (0.34, 0.255, 0.215), rot=(0, 0, -0.16 * m[1]), k=0.05)  # the hand
        b.path([A(*v) * m for v in ((1.66, 0.84, 0.50), (1.98, 0.82, 0.50), (2.20, 0.62, 0.48))], [0.125, 0.092, 0.030], 0.05)
        reach['palp' + s] = [(q[0] * 0.8 + q[1] * 0.2, q[1], 0.115)]
        reach['claw' + s] = [(q[1], q[2], 0.12), (A(1.45, 0.72, 0.50) * m, A(2.10, 0.74, 0.50) * m, 0.19)]
        bones['finger' + s] = ('claw' + s, A(1.68, 0.55, 0.50) * m)
        q = [A(*v) * m for v in ((0.76, 0.09, 0.42), (0.95, 0.10, 0.38))]
        bones['fang' + s] = ('body', q[0])
        b.cap(q[0], q[1], 0.085, 0.060, 0.03)
        reach['fang' + s] = [(q[0], q[1], 0.075)]
        e = A(0.62, 0.155, 0.655) * m
        b.ell(e, (0.098,) * 3, k=0.02, cut=True).cap(e + A(0.08, -0.07 * m[1], 0.07), e + A(-0.05, 0.09 * m[1], 0.13), 0.036, 0.030, 0.04)
    shell = b.mesh('coat', 0.0205, SKIN())
    thin(shell, 8600)
    an = Animal(bones, reach, 0.024)
    an.skin(shell)
    for s, m in SIDES:
        f = Sculpt().path([A(*v) * m for v in ((1.66, 0.55, 0.50), (1.92, 0.42, 0.50), (2.16, 0.52, 0.48))], [0.092, 0.080, 0.026], 0.04)
        for i in range(3):
            f.ell(A(1.84 + 0.10 * i, 0.50 + 0.012 * i, 0.50) * m, (0.030,) * 3, k=0.02)
        o = f.mesh('finger', 0.018, SKIN())
        thin(o, 420)
        an.skin(o, 'finger' + s)
    an.eyes((0.62, 0.155, 0.655), 0.095, 0.55, -0.2, (1.0, 0.30, 0.02), 15, 0.7, False, 'body')
    tip = tail[5]
    an.solid(tube('barb', [tip + A(0.36, 0, 0.00), tip + A(0.58, 0, -0.06), tip + A(0.66, 0, -0.26)], 0.062, M.horn((0.10, 0.03, 0.02), (0.02, 0.008, 0.006), 0, 0.9, 1.3), 9, taper=[1.1, 0.7, 0.05], up=(0, 1, 0)), 'sting')
    tree = bvh([shell])
    for y in (1, -1):
        an.solid(gem(tree, tip + A(0.20, 0.6 * y, 0.06), tip + A(0.20, 0, 0.02), 0.062, 1.5), 'sting')
        for x in (-0.05, -0.265, -0.48):
            an.solid(gem(tree, (x, 0.24 * y, 1.4), (x, 0.24 * y, 0.4), 0.036, 1.4), 'body')

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        if o['paint'] == 'lid':
            return np.tile(rust * 0.8, (len(P), 1)), None, 0.35
        side = np.abs(P[:, 1])
        n = fbm(P, 2.4, 3, 4)
        c = ramp(0.45 + 0.6 * n, tuple(dark * 1.4), tuple(rust), (0.36, 0.115, 0.024))
        trunk = (side < 0.42) & (P[:, 0] > -0.95) & (P[:, 0] < 0.86)
        limb = 1 - smooth(side, 0.46, 0.38) * (P[:, 0] > -1.0) * (P[:, 0] < 0.86) * 1.0
        c = mix(c, amber * (0.8 + 0.4 * n)[:, None], limb * (P[:, 0] > -0.95) * 0.85)
        hand = smooth(P[:, 0], 1.22, 1.36) * (side > 0.35)
        c = mix(c, rust * 1.1, hand * 0.9)
        c = mix(c, dark, smooth(P[:, 0], 1.86, 2.10) * 0.95)
        c = mix(c, amber, (P[:, 0] < -0.95) * smooth(np.sin((P[:, 2] + P[:, 0] * 0.8) * 9), 0.0, 0.7) * 0.55)
        c = mix(c, dark, smooth(P[:, 2], 0.12, 0.03) * (side > 0.5))
        c = mix(c, amber * 1.15, trunk * smooth(np.abs(((P[:, 0] - 0.06) / 0.215 + 0.72) % 1 - 0.5), 0.36, 0.46) * smooth(N[:, 2], 0.1, 0.4) * (P[:, 0] < 0.05) * 0.8)
        c = mix(c, amber * 0.9, smooth(N[:, 2], -0.2, -0.6) * trunk)
        ed = np.linalg.norm(P * A(1, 0, 1) + side[:, None] * A(0, 1, 0) - A(0.62, 0.155, 0.655), axis=1)
        c = mix(c, (0.008, 0.004, 0.004), 0.9 * smooth(ed, 0.142, 0.106))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.006 * fbm(p, 9, 3, 3) + 0.007 * smooth(vnoise(p, 17, 6), 0.45, 0.75), tx, 0.004, 0.8), 0.30 + 0.1 * np.clip(n + 0.5, 0, 1)
    finish('scorpion', an.items, an.rig, painter, size)


if __name__ == '__main__':
    main(globals())
