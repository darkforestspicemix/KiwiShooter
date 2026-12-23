"""Seamless ground textures (colour + normal), rendered from real scattered geometry: python tiles.py bush winter coast autumn volcano caves geysers fiord"""
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import zoom

from kit import *
import mats as M

OUT = os.environ.get('ART_OUT', CACHE)
S = 12.0  # world units per tile
C = lambda *v: np.array(v, float)


def pnoise(n, freqs, rng):
    """Periodic fractal noise on an n x n grid, roughly -1..1."""
    t, a, tot = 0, 1.0, 0
    for f in freqs:
        g = rng.uniform(-1, 1, (f, f))
        t = t + a * zoom(g, n / f, order=3, mode='grid-wrap', grid_mode=True)[:n, :n]
        tot += a
        a *= 0.55
    return t / tot * 1.6


def base(h, col, rough=0.9):
    """Height field and colours, with a wrapped border so the edges shade seamlessly."""
    n = h.shape[0]
    p = 24
    h, col = np.pad(h, p, 'wrap'), np.pad(col, ((p, p), (p, p), (0, 0)), 'wrap')
    g = (np.arange(-p, n + p) + 0.5) / n * S
    X, Y = np.meshgrid(g, g, indexing='ij')
    V = np.stack([X, Y, h], -1).reshape(-1, 3)
    m = n + 2 * p
    i = np.arange(m - 1)
    a = (i[:, None] * m + i[None]).ravel()
    return mesh_obj('base', V, np.stack([a, a + m, a + m + 1, a + 1], 1), M.vcol(rough, 0.25, 30.0, 'dirt'), cols=col.reshape(-1, 3))


def leaves(n, ln, wd, pal, rng, zf, curl=0.5, zoff=0.02):
    """Fallen leaves, wrapped across the tile's edges."""
    P = rng.random((n, 2)) * S
    a = rng.random(n) * 6.283
    L = ln * (0.6 + 0.8 * rng.random(n))
    c = np.array(pal)[rng.integers(len(pal), size=n)] * (0.55 + 0.8 * rng.random((n, 1)))
    seg = 6
    V, K, F = [], [], []
    tl = rng.normal(0, 0.30, (n, 2))
    k = 0
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            q = P + [ox, oy]
            ok = np.where((q > -1).all(1) & (q < S + 1).all(1))[0]
            for i in ok:
                d, s = C(math.cos(a[i]), math.sin(a[i])), C(-math.sin(a[i]), math.cos(a[i]))
                z0 = zf(P[i]) + zoff + 0.05 * (i / n)
                for j in range(seg + 1):
                    t = j / seg
                    w = wd * L[i] * math.sin(math.pi * min(1, t * 0.9 + 0.1)) ** 0.7
                    for side in (-1, 0, 1):
                        r = q[i] + d * (t - 0.5) * L[i] + s * side * w
                        V.append((r[0], r[1], z0 + abs(side) * curl * w * 0.5 + (t - 0.5) * L[i] * tl[i, 0] + side * w * tl[i, 1]))
                        K.append(c[i] * (1.25 if side == 0 else 0.92))
                for j in range(seg):
                    for side in (0, 1):
                        F.append((k + j * 3 + side, k + (j + 1) * 3 + side, k + (j + 1) * 3 + side + 1, k + j * 3 + side + 1))
                k += (seg + 1) * 3
    return mesh_obj('leaves', V, F, M.vcol(0.62, 0.2, 30.0, 'litter'), cols=np.clip(K, 0, 1))


def things(n, make, rng, zf):
    """Twigs, stones, shells: make(rng) -> object at the origin; copies wrap across edges."""
    for _ in range(n):
        o = make(rng)
        p = rng.random(2) * S
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                q = p + [ox, oy]
                if (q > -1.2).all() and (q < S + 1.2).all():
                    c = link(bpy.data.objects.new('t', o.data))
                    c.location = (q[0], q[1], zf(p))
        bpy.data.objects.remove(o)


def painted(o, c):
    set_cols(o.data, np.tile(np.clip(c, 0, 1), (len(o.data.vertices), 1)))
    return o


def twig(rng, c=(0.10, 0.062, 0.036)):
    a, ln = rng.random() * 6.28, 0.5 + 1.1 * rng.random()
    d, s = C(math.cos(a), math.sin(a), 0), C(-math.sin(a), math.cos(a), 0)
    return painted(tube('twig', [-d * ln / 2 + C(0, 0, 0.05), s * ln * rng.normal(0, 0.08) + C(0, 0, 0.09), d * ln / 2 + C(0, 0, 0.04)], 0.022 + 0.028 * rng.random(), M.vcol(0.85, 0.6, 40.0, 'twig'), 7, taper=[1, 0.8, 0.35]), C(*c) * (0.6 + 0.9 * rng.random()))


def stone(rng, c, r=0.16):
    import nature
    k = r * (0.45 + 1.1 * rng.random() ** 2)
    o = nature.boulder(int(rng.integers(1000)), k, 0.6, M.vcol(0.7, 0.3, 40.0, 'stone'), res=0.12)
    return painted(o, C(*c) * (0.55 + 0.8 * rng.random()))


def bush(rng, n):
    h = pnoise(n, (3, 7, 14, 31, 64), rng)
    fine = pnoise(n, (40, 90, 180), rng)
    H = 0.16 * h + 0.03 * fine
    moss = np.clip((pnoise(n, (3, 6, 13, 40), rng) + 0.08) * 4 + fine * 0.8, 0, 1)[..., None]
    soil = C(0.040, 0.027, 0.018) + (C(0.110, 0.074, 0.046) - C(0.040, 0.027, 0.018)) * np.clip(0.5 + fine * 0.8, 0, 1)[..., None]
    green = C(0.030, 0.050, 0.012) + (C(0.105, 0.145, 0.032) - C(0.030, 0.050, 0.012)) * np.clip(0.5 + fine * 0.9, 0, 1)[..., None]
    base(H + 0.06 * moss[..., 0], soil * (1 - moss) + green * moss)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.03
    leaves(1500, 0.34, 0.24, [(0.175, 0.092, 0.036), (0.125, 0.060, 0.026), (0.225, 0.140, 0.055), (0.085, 0.048, 0.028), (0.10, 0.105, 0.034)], rng, zf)
    leaves(420, 0.62, 0.075, [(0.16, 0.10, 0.045), (0.075, 0.105, 0.026), (0.12, 0.066, 0.030)], rng, zf)
    things(46, twig, rng, zf)
    things(26, lambda r: stone(r, (0.13, 0.13, 0.125)), rng, zf)


def winter(rng, n):
    h = pnoise(n, (2, 5, 9, 18), rng)
    fine = pnoise(n, (48, 100, 200), rng)
    g = np.linspace(0, 2 * math.pi, n, endpoint=False)
    X, Y = np.meshgrid(g, g, indexing='ij')
    drift = np.sin(X * 5 + Y * 2 + h * 2.4)  # wind-blown ripples
    H = 0.20 * h + 0.022 * drift + 0.012 * fine
    c = C(0.60, 0.69, 0.80) + (C(0.86, 0.90, 0.95) - C(0.60, 0.69, 0.80)) * np.clip(0.5 + 0.55 * h + 0.18 * drift + 0.2 * fine, 0, 1)[..., None]
    base(H, c, 0.75)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] - 0.02
    things(26, lambda r: stone(r, (0.20, 0.215, 0.235), 0.17), rng, zf)
    leaves(150, 0.55, 0.035, [(0.38, 0.27, 0.12), (0.30, 0.20, 0.09)], rng, zf)
    things(9, lambda r: twig(r, (0.12, 0.085, 0.06)), rng, zf)


def coast(rng, n):
    h = pnoise(n, (2, 5, 11, 22), rng)
    fine = pnoise(n, (64, 128, 256), rng)
    g = np.linspace(0, 2 * math.pi, n, endpoint=False)
    X, Y = np.meshgrid(g, g, indexing='ij')
    w = np.sin(X * 2 + Y * 21 + h * 3.4 + 1.2 * np.sin(X * 3))
    rip = np.sign(w) * np.abs(w) ** 0.7
    H = 0.10 * h + 0.026 * rip * np.clip(0.7 + h, 0.1, 1) + 0.008 * fine
    wet = np.clip(-h * 2.2 - 0.5, 0, 1)[..., None]
    c = C(0.30, 0.215, 0.13) + (C(0.56, 0.44, 0.285) - C(0.30, 0.215, 0.13)) * np.clip(0.5 + 0.35 * h + 0.16 * rip + 0.45 * fine, 0, 1)[..., None]
    base(H, c * (1 - 0.35 * wet), 0.85)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.0
    things(48, lambda r: stone(r, [(0.24, 0.22, 0.20), (0.36, 0.33, 0.29), (0.14, 0.14, 0.145)][r.integers(3)], 0.13), rng, zf)

    def shell(r):
        a, k = r.random() * 6.28, 0.07 + 0.09 * r.random()
        prof = [(-0.2, 0.05), (0.05, 0.9), (0.30, 1.0), (0.62, 0.62), (0.85, 0.12)]
        o = lathe('shell', (0, 0, 0.04), (math.cos(a) * 0.7, math.sin(a) * 0.7, 0.8), [(x * k, y * k) for x, y in prof], M.vcol(0.35, 0.4, 60.0, 'shell'), 12)
        return painted(o, [(0.72, 0.60, 0.48), (0.66, 0.44, 0.36), (0.78, 0.74, 0.68)][r.integers(3)])
    things(34, shell, rng, zf)
    leaves(38, 0.6, 0.06, [(0.055, 0.058, 0.018), (0.085, 0.062, 0.024)], rng, zf)
    things(10, lambda r: twig(r, (0.40, 0.33, 0.25)), rng, zf)


def autumn(rng, n):
    h = pnoise(n, (3, 7, 14, 31), rng)
    fine = pnoise(n, (40, 90, 180), rng)
    H = 0.16 * h + 0.03 * fine
    base(H, C(0.060, 0.036, 0.020) + (C(0.170, 0.105, 0.052) - C(0.060, 0.036, 0.020)) * np.clip(0.5 + fine * 0.8, 0, 1)[..., None])
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.03
    leaves(2300, 0.44, 0.30, [(0.46, 0.120, 0.016), (0.60, 0.270, 0.026), (0.30, 0.045, 0.014), (0.52, 0.180, 0.020), (0.22, 0.105, 0.036), (0.66, 0.390, 0.060)], rng, zf)
    leaves(260, 0.60, 0.075, [(0.24, 0.13, 0.05), (0.13, 0.12, 0.035)], rng, zf)
    things(40, twig, rng, zf)
    things(14, lambda r: stone(r, (0.16, 0.15, 0.13)), rng, zf)


def volcano(rng, n):
    h = pnoise(n, (3, 6, 13, 29), rng)
    fine = pnoise(n, (48, 100, 200), rng)
    crust = 1 - np.abs(pnoise(n, (6, 13, 27), rng)) * 2.4  # ropy folds
    H = 0.15 * h + 0.10 * np.clip(crust, -0.4, 1) + 0.03 * fine
    ash = np.clip(pnoise(n, (2, 5, 11, 40), rng) * 2.6 - 0.25 + 0.5 * fine, 0, 1)[..., None]
    rock = C(0.020, 0.017, 0.018) + (C(0.088, 0.072, 0.068) - C(0.020, 0.017, 0.018)) * np.clip(0.42 + 0.35 * crust + 0.4 * fine, 0, 1)[..., None]
    base(H + 0.03 * ash[..., 0], rock * (1 - ash) + (C(0.155, 0.135, 0.128) * (0.85 + 0.3 * fine[..., None])) * ash, 0.9)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.01
    things(80, lambda r: stone(r, [(0.045, 0.036, 0.036), (0.085, 0.050, 0.040), (0.12, 0.10, 0.095)][r.integers(3)], 0.17), rng, zf)


def caves(rng, n):
    h = pnoise(n, (3, 6, 13, 29), rng)
    fine = pnoise(n, (48, 100, 200), rng)
    H = 0.17 * h + 0.025 * fine
    wet = np.clip(-h * 2.6 - 0.35, 0, 1)[..., None]
    c = C(0.050, 0.060, 0.070) + (C(0.180, 0.200, 0.215) - C(0.050, 0.060, 0.070)) * np.clip(0.5 + 0.4 * h + 0.5 * fine, 0, 1)[..., None]
    base(np.maximum(H, -0.075), c * (1 - 0.6 * wet) + C(0.012, 0.045, 0.055) * wet, 0.6)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.0
    things(70, lambda r: stone(r, [(0.13, 0.145, 0.155), (0.085, 0.10, 0.115), (0.21, 0.215, 0.21)][r.integers(3)], 0.15), rng, zf)


def geysers(rng, n):
    h = pnoise(n, (2, 5, 11, 23), rng)
    fine = pnoise(n, (48, 100, 200), rng)
    m = pnoise(n, (3, 7, 15), rng)
    crack = np.clip(1 - np.abs(pnoise(n, (5, 11), rng)) * 16, 0, 1)
    steps = np.round(h * 5) / 5  # thin terraces left by running water
    H = 0.05 * h + 0.07 * steps + 0.014 * fine - 0.05 * crack
    c = C(0.265, 0.225, 0.175) + (C(0.470, 0.425, 0.350) - C(0.265, 0.225, 0.175)) * np.clip(0.5 + 0.4 * h + 0.45 * fine, 0, 1)[..., None]
    rust = np.clip(m * 2.6 - 0.75 + 0.4 * fine, 0, 1)[..., None] * 0.8
    sulphur = np.clip(-m * 2.4 - 0.9 + 0.4 * fine, 0, 1)[..., None] * 0.6
    c = c * (1 - rust) + C(0.330, 0.150, 0.055) * rust
    c = c * (1 - sulphur) + C(0.420, 0.370, 0.110) * sulphur
    base(H, c * (1 - 0.6 * crack[..., None]), 0.8)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.0
    things(58, lambda r: stone(r, [(0.40, 0.36, 0.30), (0.30, 0.20, 0.12), (0.20, 0.175, 0.155)][r.integers(3)], 0.14), rng, zf)
    things(9, lambda r: twig(r, (0.36, 0.32, 0.26)), rng, zf)


def fiord(rng, n):
    h = pnoise(n, (3, 7, 14, 31), rng)
    fine = pnoise(n, (40, 90, 180), rng)
    H = 0.15 * h + 0.03 * fine
    moss = np.clip((pnoise(n, (3, 6, 13, 40), rng) + 0.02) * 4 + fine * 0.8, 0, 1)[..., None]
    soil = C(0.030, 0.030, 0.028) + (C(0.105, 0.100, 0.088) - C(0.030, 0.030, 0.028)) * np.clip(0.5 + fine * 0.9, 0, 1)[..., None]
    green = C(0.020, 0.044, 0.016) + (C(0.075, 0.125, 0.034) - C(0.020, 0.044, 0.016)) * np.clip(0.5 + fine * 0.9, 0, 1)[..., None]
    base(H + 0.06 * moss[..., 0], soil * (1 - moss) + green * moss, 0.6)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n] + 0.02
    things(120, lambda r: stone(r, [(0.115, 0.125, 0.135), (0.075, 0.085, 0.095), (0.17, 0.175, 0.175)][r.integers(3)], 0.17), rng, zf)
    leaves(420, 0.30, 0.20, [(0.085, 0.060, 0.030), (0.050, 0.075, 0.022), (0.12, 0.085, 0.035)], rng, zf)
    things(18, twig, rng, zf)


def swamp(rng, n):
    h = pnoise(n, (3, 6, 13, 29), rng)
    fine = pnoise(n, (40, 90, 180), rng)
    H = 0.17 * h + 0.03 * fine
    wet = np.clip(-h * 3.2 - 0.45, 0, 1)[..., None]
    moss = np.clip((pnoise(n, (3, 7, 15, 40), rng) - 0.02) * 4 + fine * 0.9, 0, 1)[..., None] * (1 - wet)
    mud = C(0.038, 0.030, 0.018) + (C(0.118, 0.092, 0.052) - C(0.038, 0.030, 0.018)) * np.clip(0.5 + fine * 0.8 + 0.2 * h, 0, 1)[..., None]
    green = C(0.030, 0.046, 0.010) + (C(0.112, 0.138, 0.028) - C(0.030, 0.046, 0.010)) * np.clip(0.5 + fine * 0.9, 0, 1)[..., None]
    base(np.maximum(H, -0.09) + 0.05 * moss[..., 0], (mud * (1 - moss) + green * moss) * (1 - 0.62 * wet) + C(0.010, 0.016, 0.008) * wet, 0.55)
    zf = lambda p: max(-0.08, H[int(p[0] / S * n) % n, int(p[1] / S * n) % n]) + 0.025
    leaves(700, 0.32, 0.20, [(0.105, 0.078, 0.034), (0.070, 0.052, 0.024), (0.085, 0.110, 0.030), (0.150, 0.130, 0.045)], rng, zf)
    leaves(520, 0.09, 0.075, [(0.120, 0.200, 0.040), (0.160, 0.240, 0.055)], rng, zf, 0.1)  # duckweed
    leaves(260, 0.75, 0.05, [(0.130, 0.125, 0.050), (0.080, 0.100, 0.028)], rng, zf)
    things(44, lambda r: twig(r, (0.070, 0.050, 0.030)), rng, zf)


def desert(rng, n):
    h = pnoise(n, (2, 4, 9, 18), rng)
    fine = pnoise(n, (64, 128, 256), rng)
    g = np.linspace(0, 2 * math.pi, n, endpoint=False)
    X, Y = np.meshgrid(g, g, indexing='ij')
    w = np.sin(X * 17 + Y * 5 + h * 3.0 + 1.1 * np.sin(Y * 4) + 0.7 * np.sin(X * 3))
    rip = 1 - 2 * np.abs(((np.arcsin(np.clip(w, -1, 1)) / np.pi) + 0.5)) ** 1.6  # sharp crests, long backs
    H = 0.13 * h + 0.034 * rip * np.clip(0.75 + h, 0.15, 1) + 0.007 * fine
    c = C(0.400, 0.235, 0.112) + (C(0.660, 0.450, 0.245) - C(0.400, 0.235, 0.112)) * np.clip(0.5 + 0.35 * h + 0.14 * rip + 0.4 * fine, 0, 1)[..., None]
    base(H, c, 0.92)
    zf = lambda p: H[int(p[0] / S * n) % n, int(p[1] / S * n) % n]
    things(52, lambda r: stone(r, [(0.42, 0.22, 0.115), (0.54, 0.36, 0.21), (0.28, 0.15, 0.09)][r.integers(3)], 0.13), rng, zf)
    leaves(34, 0.6, 0.035, [(0.46, 0.33, 0.15), (0.34, 0.24, 0.11)], rng, zf)
    things(7, lambda r: twig(r, (0.42, 0.32, 0.22)), rng, zf)


def tile(name, px=1024):
    import OpenEXR
    reset()
    M._cache.clear()
    s = bpy.context.scene
    s.render.threads_mode, s.render.threads = 'FIXED', int(os.environ.get('ART_THREADS', '2'))
    {'bush': bush, 'winter': winter, 'coast': coast, 'autumn': autumn, 'volcano': volcano, 'caves': caves, 'geysers': geysers, 'fiord': fiord, 'swamp': swamp, 'desert': desert}[name](np.random.default_rng({'bush': 5, 'winter': 6, 'coast': 7, 'autumn': 8, 'volcano': 9, 'caves': 10, 'geysers': 11, 'fiord': 12, 'swamp': 13, 'desert': 14}[name]), 420)
    world((1, 1, 1), 1.0)
    camera((S / 2, S / 2, 20), (S / 2, S / 2, 0), ortho=S)
    s.camera.rotation_euler = (0, 0, 0)
    s.view_layers[0].use_pass_normal = True
    s.render.resolution_x = s.render.resolution_y = px
    s.cycles.samples, s.cycles.use_denoising, s.cycles.denoiser = 24, True, 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 3
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.filepath = os.path.join(CACHE, f'tile_{name}.exr')
    bpy.ops.render.render(write_still=True)
    ch = {k: v for p in OpenEXR.File(s.render.filepath, separate_channels=True).parts for k, v in p.channels.items()}
    g = lambda e: next(np.array(v.pixels) for k, v in ch.items() if k.endswith(e))
    col = np.dstack([g('Combined.R'), g('Combined.G'), g('Combined.B')])
    nrm = np.dstack([g('Normal.X'), g('Normal.Y'), g('Normal.Z')])
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True) + 1e-6
    enc = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)
    Image.fromarray((np.clip(enc(col), 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, f'ground-{name}.png'))
    Image.fromarray((np.clip(nrm * 0.5 + 0.5, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, f'ground-{name}-n.png'))
    print('saved tile', name)


if __name__ == '__main__':
    for n in sys.argv[1:]:
        tile(n)
