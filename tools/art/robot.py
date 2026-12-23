"""The kiwi's robotic right arm: a ball shoulder, a piston-driven elbow and an energy cannon for a forearm."""
import math

import numpy as np

import mats as M
from kit import *

S, E, H = np.array([0.02, -0.64, 1.69]), np.array([0.02, -1.04, 1.24]), np.array([0.66, -0.97, 1.17])


def arm():
    """{bone: [objects]} for armR (upper arm), foreR (cannon housing), handR (the barrel, which recoils)."""
    white, dark, orange, glow = M.armour(), M.gunmetal(), M.armour((0.72, 0.17, 0.015), 'accent', 0.25), M.glowing()
    brass = M.gunmetal((0.42, 0.27, 0.10), 'brass2')
    U, F, B = [], [], []
    L = lambda out, c, ax, prof, m, seg=20, bev=0.006: out.append(lathe('part', c, ax, prof, m, seg, bevel=bev))

    # Shoulder: ball joint under a domed plate.
    L(U, S, (0, -1, 0.3), [(math.sin(a) * 0.20, math.cos(a) * 0.20) for a in np.linspace(-1.5, 1.5, 11)], dark, 20, 0)
    out = np.array([-0.05, -0.72, 0.70])
    out /= np.linalg.norm(out)
    # Three overlapping plates, like an armadillo's, from the neck down to the arm.
    for k, (tilt, r) in enumerate(((0.62, 0.335), (0.12, 0.318), (-0.40, 0.300))):
        c0, s0 = math.cos(tilt), math.sin(tilt)
        ax = np.array([0.0, -c0 * 0.72 + s0 * 0.35, c0 * 0.62 + s0 * 0.80])
        ax /= np.linalg.norm(ax)
        o = S + out * 0.10 + ax * (r - 0.10)
        x, z = 0.235 - 0.015 * k, 0.115
        U.append(box('plate', o, (x * 2, z * 2, 0.045), white if k != 1 else orange, bevel=0.022))
        U[-1].rotation_euler = Matrix(np.stack([(1, 0, 0), np.cross(ax, (1, 0, 0)), ax], 1).tolist()).to_euler()
        for sx in (-1, 1):
            L(U, o + ax * 0.018 + np.array([sx * (x - 0.05), 0, 0]), ax, [(0, 0.020), (0.012, 0.018), (0.016, 0.0)], dark, 10, 0)
    for sx in (-1, 1):  # what holds them
        L(U, S + out * 0.10 + np.array([sx * 0.215, 0, 0]), (sx, 0, 0), [(-0.03, 0.0), (-0.03, 0.185), (0.0, 0.185), (0.018, 0.150), (0.018, 0.0)], dark, 22, 0.008)
        L(U, S + out * 0.10 + np.array([sx * 0.235, 0, 0]), (sx, 0, 0), [(-0.01, 0.075), (0.012, 0.07), (0.016, 0.0)], glow, 16, 0)
    # Upper arm: a slim core, ribs and two pistons.
    d = E - S
    n = np.linalg.norm(d)
    ax = d / n
    L(U, S, ax, [(0.05, 0.10), (n, 0.095)], dark, 14)
    for t in (0.40, 0.52, 0.64):
        L(U, S + d * t, ax, [(-0.022, 0.09), (-0.022, 0.135), (0.022, 0.135), (0.022, 0.09)], dark, 16, 0.006)
    R = frame(ax)
    for sgn in (1, -1):
        o = R @ np.array([0, 0.125 * sgn, 0.05])
        U.append(tube('piston', [S + d * 0.25 + o, S + d * 0.62 + o], 0.036, white, 10))
        U.append(tube('rod', [S + d * 0.55 + o, E + o * 0.9], 0.020, brass, 8))
    # Elbow: a drum with lit caps.
    L(U, E, (0, 1, 0), [(-0.19, 0.0), (-0.19, 0.135), (-0.15, 0.165), (0.15, 0.165), (0.19, 0.135), (0.19, 0.0)], dark, 22, 0.008)
    for y in (-0.192, 0.192):
        L(U, E + np.array([0, y, 0]), (0, 1 if y > 0 else -1, 0), [(-0.01, 0.10), (0.015, 0.10), (0.02, 0.065), (0.0, 0.06)], orange, 18, 0.003)
        L(U, E + np.array([0, y, 0]), (0, 1 if y > 0 else -1, 0), [(-0.01, 0.055), (0.018, 0.05), (0.022, 0.0)], glow, 14, 0)

    # Forearm: a dark core with energy coils, held in white shells.
    d = H - E
    n = np.linalg.norm(d)
    ax = d / n
    up = (0, -0.25, 1)
    R = frame(ax, up)
    at = lambda t, y=0.0, z=0.0: E + R @ np.array([t * n, y, z])
    L(F, E, ax, [(0.06, 0.0), (0.06, 0.15), (0.12, 0.185), (n * 0.98, 0.185), (n * 1.02, 0.16), (n * 1.02, 0.0)], dark, 24)
    for t in (0.385, 0.655):
        L(F, at(t), ax, [(-0.030, 0.17), (-0.030, 0.232), (0.030, 0.232), (0.030, 0.17)], glow, 26, 0.008)
    for t0, t1, r0, r1 in ((0.10, 0.33, 0.235, 0.262), (0.44, 0.60, 0.262, 0.262), (0.71, 0.97, 0.262, 0.228)):
        for a0, a1 in ((0.28, math.pi - 0.28), (math.pi + 0.10, math.pi * 1.5 - 0.10), (math.pi * 1.5 + 0.10, 2 * math.pi - 0.10)):
            top = a0 < 1
            F.append(plate('shell', at((t0 + t1) / 2), ax, r0, r1, (t1 - t0) * n, a0, a1, white if top else dark, up=up, thick=0.035, bevel=0.010, nu=10 if top else 6, nv=2, bulge=0.04))
    # Spine along the top with an accent stripe, sight at the front.
    F.append(box('spine', at(0.52, 0, 0.305), (n * 0.80, 0.085, 0.055), dark, bevel=0.012))
    F.append(box('stripe', at(0.40, 0, 0.342), (n * 0.38, 0.045, 0.022), orange, bevel=0.006))
    F.append(box('sight', at(0.86, 0, 0.352), (0.07, 0.05, 0.05), white, bevel=0.010))
    for o in F[-3:]:
        o.rotation_euler = Matrix(R.tolist()).to_euler()
    # Energy cell on the outside.
    c = at(0.52, -0.315, 0.0)
    L(F, c, ax, [(-0.20, 0.0), (-0.20, 0.060), (-0.17, 0.078), (-0.10, 0.078), (-0.10, 0.05)], dark, 16)
    L(F, c, ax, [(0.10, 0.05), (0.10, 0.078), (0.17, 0.078), (0.20, 0.060), (0.20, 0.0)], dark, 16)
    L(F, c, ax, [(-0.11, 0.055), (0.11, 0.055)], glow, 14, 0)
    for a in (0.7, 2.44):
        o = np.array([0, math.cos(a), math.sin(a)]) * 0.068
        F.append(tube('guard', [c + R @ (np.array([-0.12, 0, 0]) + o), c + R @ (np.array([0.12, 0, 0]) + o)], 0.012, white, 6))
    # A cable from the elbow to the cell.
    F.append(tube('cable', [E + np.array([-0.06, -0.12, 0.14]), at(0.12, -0.30, 0.13), at(0.24, -0.335, 0.03)], 0.022, orange, 8))

    # The barrel.
    m = at(1.0)
    L(B, m, ax, [(-0.05, 0.0), (-0.05, 0.135), (0.10, 0.135), (0.12, 0.165), (0.24, 0.175), (0.26, 0.160), (0.26, 0.118), (0.15, 0.105), (0.15, 0.0)], dark, 24)
    L(B, m, ax, [(0.155, 0.0), (0.155, 0.103), (0.175, 0.095), (0.185, 0.0)], glow, 20, 0)
    L(B, m, ax, [(0.035, 0.13), (0.035, 0.158), (0.075, 0.158), (0.075, 0.13)], glow, 22, 0.005)
    for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6):  # three prongs that focus the shot
        o = R @ np.array([0, math.cos(a), math.sin(a)])
        B.append(tube('prong', [m + ax * 0.13 + o * 0.185, m + ax * 0.26 + o * 0.205, m + ax * 0.40 + o * 0.150], 0.034, white, 6, taper=[1, 1, 0.45]))
        B.append(tube('tip', [m + ax * 0.375 + o * 0.160, m + ax * 0.425 + o * 0.140], 0.020, orange, 6))
    return {'armR': U, 'foreR': F, 'handR': B}
