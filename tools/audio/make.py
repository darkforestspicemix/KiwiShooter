"""Makes every sound in the game. python make.py [names…]  ->  public/audio/*.mp3 (needs numpy, scipy and ffmpeg)"""
import json
import os
import subprocess
import sys
import wave

import numpy as np

import synth as S
from synth import SR, air, curve, drive, drum, env, hall, highpass, horn, kalimba, lowpass, marimba, mix, note, strings, struck, thud, voice, wander

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/audio')
R = S.rng


def u(a, b):
    return R.uniform(a, b)


# --- weapons ---

def fern(i):
    """A leaf blade flicked off a springy stem."""
    p = u(0.92, 1.1)
    return mix(0.26,
               (0, 0.9, air(0.2, [(0, 2100 * p), (0.25, 4300 * p), (1, 1500 * p)], [(0, 1.6), (1, 1.0)]) * env(int(0.2 * SR), 0.004, 0.13)),
               (0, 0.2, struck(0.18, [310 * p, 640 * p, 1180 * p], [0.12, 0.07, 0.04], [1, 0.5, 0.3], 0.02, 0.5)),
               (0.012, 0.35, air(0.1, 6500, 1.2) * env(int(0.1 * SR), 0.001, 0.05)))


def frost(i):
    p = u(0.94, 1.08)
    glass = struck(0.5, [2350 * p, 3720 * p, 5480 * p, 7150 * p], [0.35, 0.25, 0.18, 0.12], [0.5, 0.45, 0.3, 0.2], 0.03)
    return mix(0.5, (0, 0.85, air(0.22, [(0, 3000), (0.3, 6200), (1, 2600)], 1.3) * env(int(0.22 * SR), 0.003, 0.14)), (0.008, 0.22, glass),
               (0, 0.4, struck(0.12, [420 * p, 900 * p], [0.07, 0.04], [1, 0.5], 0.02, 0.4)))


def paua(i):
    p = u(0.95, 1.06)
    n = int(0.42 * SR)
    whirr = air(0.42, [(0, 1500), (0.3, 2600), (1, 1700)], 1.1) * (0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(curve([(0, 38), (1, 24)], n)) / SR)) * env(n, 0.006, 0.34)
    shell = struck(0.42, [1240 * p, 2710 * p, 4380 * p, 6100 * p], [0.3, 0.2, 0.12, 0.07], [0.8, 0.5, 0.35, 0.2], 0.015, 0.4)
    return mix(0.42, (0, 0.9, whirr), (0, 0.16, shell))


def scatter(i):
    """A hollow wooden thump throwing a handful of cones."""
    parts = [(0, 1.0, thud(0.4, 230, 72, 0.26, 0.03)), (0, 1.1, air(0.3, [(0, 2600), (0.2, 900), (1, 380)], 2.4) * env(int(0.3 * SR), 0.0015, 0.16))]
    for _ in range(7):
        f = u(480, 1150)
        parts.append((u(0.004, 0.075), u(0.18, 0.34), struck(0.16, [f, f * 2.6, f * 4.8], [0.09, 0.05, 0.03], [1, 0.4, 0.2], 0.03, 0.3)))
    return drive(mix(0.45, *parts), 1.5)


def mortarLaunch(i):
    tube = struck(0.5, [128, 262, 398, 540], [0.34, 0.22, 0.15, 0.1], [1, 0.55, 0.35, 0.2], 0.01)
    return mix(0.55, (0, 0.9, thud(0.4, 260, 95, 0.28, 0.04)), (0, 0.6, tube), (0, 0.8, air(0.45, [(0, 700), (0.3, 1500), (1, 500)], 1.6) * env(int(0.45 * SR), 0.004, 0.3)))


def boom(i):
    """Crack, body, rumble, then dirt coming down."""
    n = 1.9
    N = int(n * SR)
    parts = [
        (0, 1.2, air(0.12, [(0, 4200), (1, 1500)], 3.0) * env(int(0.12 * SR), 0.0006, 0.05)),
        (0, 1.5, thud(1.3, u(125, 150), 36, 0.95, 0.055)),
        (0.004, 1.7, lowpass(air(n, [(0, 700), (0.12, 260), (1, 85)], 2.6), 1800) * env(N, 0.003, 1.25)),
    ]
    for _ in range(26):
        at = 0.16 + abs(R.normal(0, 0.36))
        parts.append((at, 0.16 * np.exp(-at * 1.7), air(0.06, u(900, 3800), 1.2) * env(int(0.06 * SR), 0.001, u(0.015, 0.05))))
    return drive(mix(n, *parts), 2.0)


def hit(i):
    """A seed thumping into fur."""
    return mix(0.16, (0, 0.8, thud(0.14, u(300, 380), u(120, 150), 0.09, 0.012)), (0, 0.8, air(0.12, [(0, 2400), (0.4, 900), (1, 600)], 1.8) * env(int(0.12 * SR), 0.001, 0.06)),
               (0.002, 0.25, struck(0.06, [u(700, 950), u(1500, 1900)], [0.03, 0.02], [1, 0.5], 0.02)))


def tink(i):
    """A shot glancing off spines."""
    f = u(1500, 1900)
    return mix(0.22, *[(k * u(0.006, 0.014), 0.5 / (k + 1), struck(0.18, [f * u(0.9, 1.2), f * 2.4, f * 3.9], [0.07, 0.05, 0.03], [1, 0.5, 0.3], 0.03, 0.4)) for k in range(4)])


def throw(i):
    return air(0.2, [(0, 700), (0.5, 1700), (1, 900)], 1.1, [(0, 0), (0.35, 1), (1, 0)]) * u(0.9, 1.1)


def leafShot(i):
    """Two leaves as sharp as blades, whirling off."""
    p = u(0.94, 1.08)
    n = int(0.3 * SR)
    whirl = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(curve([(0, 52), (1, 30)], n)) / SR)
    return mix(0.3, (0, 0.9, air(0.3, [(0, 2600 * p), (0.3, 5200 * p), (1, 2200 * p)], 1.2) * whirl * env(n, 0.003, 0.22)), (0, 0.22, struck(0.14, [980 * p, 2240 * p], [0.07, 0.04], [1, 0.5], 0.02, 0.4)))


def glowShot(i):
    """A drop of light: a soft zap with a glassy tail."""
    p = u(0.95, 1.06)
    n = int(0.4 * SR)
    zap = np.sin(2 * np.pi * np.cumsum(curve([(0, 1900 * p), (0.25, 900 * p), (1, 620 * p)], n)) / SR + 1.6 * np.sin(2 * np.pi * 87 * np.arange(n) / SR)) * env(n, 0.003, 0.2)
    return mix(0.5, (0, 0.5, zap), (0.01, 0.2, struck(0.45, [1570 * p, 3140 * p, 4710 * p], [0.35, 0.2, 0.1], [1, 0.4, 0.2], 0.006)), (0, 0.3, air(0.14, 5200, 1.2) * env(int(0.14 * SR), 0.001, 0.07)))


def emberShot(i):
    """A breath of fire leaving a hollow barrel."""
    n = int(0.5 * SR)
    roar = air(0.5, [(0, 420), (0.15, 1300), (1, 380)], 2.0) * env(n, 0.006, 0.36) * (0.75 + 0.25 * wander(n, 28))
    spit = [(u(0.05, 0.35), u(0.1, 0.25), air(0.03, u(2200, 5200), 1.1) * env(int(0.03 * SR), 0.0006, 0.012)) for _ in range(6)]
    return drive(mix(0.5, (0, 1.0, roar), (0, 0.6, thud(0.24, 210, 85, 0.17, 0.03)), *spit), 1.3)


def mudShot(i):
    """A fat blob leaving a pipe."""
    p = u(0.92, 1.1)
    return mix(0.3, (0, 1.0, thud(0.2, 150 * p, 330 * p, 0.13, 0.05)), (0, 0.8, lowpass(air(0.24, [(0, 500), (0.3, 1300 * p), (1, 600)], 1.8), 2400) * env(int(0.24 * SR), 0.004, 0.15)), (0.03, 0.4, thud(0.12, 260 * p, 520 * p, 0.08, 0.03)))


def waveShot(i):
    """A bucket of sea thrown hard."""
    p = u(0.94, 1.07)
    n = int(0.5 * SR)
    drops = [(u(0.08, 0.4), u(0.06, 0.16), thud(0.05, u(700, 1200), u(1300, 2200), 0.03, 0.02)) for _ in range(9)]
    return mix(0.55, (0, 1.0, air(0.5, [(0, 700 * p), (0.2, 2300 * p), (1, 900)], 2.2) * env(n, 0.012, 0.34)), (0, 0.6, thud(0.26, 190, 80, 0.17, 0.03)), *drops)


def echoShot(i):
    """A kiwi's call bent into a weapon: it comes back off the walls, twice."""
    p = u(0.95, 1.05)
    n = int(0.22 * SR)
    ping = np.sin(2 * np.pi * np.cumsum(curve([(0, 620 * p), (0.3, 1180 * p), (1, 930 * p)], n)) / SR) * env(n, 0.006, 0.12)
    ping = ping + 0.35 * np.sin(2 * np.pi * np.cumsum(curve([(0, 1240 * p), (0.3, 2360 * p), (1, 1860 * p)], n)) / SR) * env(n, 0.004, 0.07)
    far = lowpass(ping, 1900)
    return mix(0.75, (0, 0.6, ping), (0, 0.6, thud(0.16, 240, 110, 0.1, 0.02)), (0.15, 0.28, far), (0.31, 0.15, far), (0.48, 0.07, far))


def lantern(i):
    """Set down with a clink; the glow-worms wake up."""
    glass = struck(0.7, [1320, 2490, 3910, 5600], [0.5, 0.32, 0.2, 0.1], [0.8, 0.6, 0.35, 0.2], 0.02)
    return hall(mix(1.9, (0, 0.7, thud(0.14, 260, 140, 0.08, 0.02)), (0, 0.35, glass), *[(0.12 + 0.13 * k, 0.32, kalimba(note(f))) for k, f in enumerate(('A5', 'E6', 'D6', 'A6'))], (0.1, 0.3, air(1.5, [(0, 4200), (1, 7600)], 1.0, [(0, 0), (0.3, 1), (1, 0)]))), 1.2, 0.3)


def webShot(i):
    """Thread flung out: a wet spit and a zip."""
    p = u(0.92, 1.1)
    zip_ = air(0.24, [(0, 1700 * p), (0.6, 5200 * p), (1, 6400 * p)], 0.7, [(0, 0), (0.12, 1), (1, 0)])
    return mix(0.3, (0, 0.8, zip_), (0, 0.6, thud(0.07, 420 * p, 210 * p, 0.05, 0.02)), (0.02, 0.3, thud(0.08, 700 * p, 1300 * p, 0.05, 0.02)))


def dartShot(i):
    """A puff down a hollow stalk."""
    p = u(0.93, 1.09)
    n = int(0.12 * SR)
    return mix(0.2, (0, 0.9, air(0.12, [(0, 1100 * p), (0.3, 2300 * p), (1, 1500 * p)], 1.1) * env(n, 0.003, 0.06)), (0, 0.8, thud(0.1, 420 * p, 300 * p, 0.05, 0.02)), (0.04, 0.25, air(0.1, 5200 * p, 0.8) * env(int(0.1 * SR), 0.01, 0.05)))


def whipShot(i):
    """Flax through the air, and a crack at the end of it."""
    p = u(0.93, 1.08)
    swish = air(0.26, [(0, 700 * p), (0.55, 2600 * p), (1, 4200 * p)], 1.1, [(0, 0), (0.55, 1), (1, 0)])
    crack = air(0.05, 3600 * p, 2.4) * env(int(0.05 * SR), 0.0004, 0.022)
    return mix(0.42, (0, 0.7, swish), (0.13, 1.5, crack), (0.13, 0.5, thud(0.1, 380 * p, 160, 0.06, 0.015)))


def cactusShot(i):
    p = u(0.92, 1.09)
    return mix(0.3, (0, 1.0, thud(0.2, 300 * p, 120 * p, 0.11, 0.025)), (0, 0.5, struck(0.1, [540 * p, 1180 * p], [0.06, 0.03], [1, 0.5], 0.02, 0.5)), (0.01, 0.5, crackle(0.14, 10, 3200, 7000, peak=0.2)))


def sandShot(i):
    """A shovel of sand, thrown by a cannon."""
    p = u(0.93, 1.07)
    n = int(0.5 * SR)
    return drive(mix(0.5, (0, 1.0, thud(0.25, 170 * p, 62, 0.17, 0.03)), (0, 1.0, air(0.5, [(0, 1300 * p), (0.15, 3600 * p), (1, 2400)], 1.9) * env(n, 0.006, 0.34)), (0.04, 0.4, highpass(air(0.4, 6200, 1.0), 3000) * env(int(0.4 * SR), 0.03, 0.26))), 1.3)


def spores(i):
    """A soft burst, then a long powdery sigh."""
    d = 1.1
    n = int(d * SR)
    return mix(d, (0, 0.9, thud(0.2, 210, 90, 0.13, 0.03)), (0, 0.9, air(d, [(0, 1800), (0.2, 900), (1, 620)], 1.7) * curve([(0, 0), (0.05, 1), (0.35, 0.5), (1, 0)], n)), *[(0.05 + 0.07 * k, 0.16, kalimba(u(700, 1500))[: int(0.4 * SR)] * curve([(0, 1), (1, 0)], int(0.4 * SR))) for k in range(5)])


def vortex(i):
    """Sand going round and round, faster and faster."""
    d = 2.5
    n = int(d * SR)
    turn = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(curve([(0, 3), (1, 11)], n)) / SR)
    return mix(d, (0, 1.0, air(d, [(0, 700), (0.8, 2600), (1, 3200)], 1.5) * turn * curve([(0, 0), (0.1, 0.8), (0.9, 1), (1, 0)], n)), (0, 0.8, lowpass(air(d, [(0, 90), (1, 190)], 1.4), 500) * curve([(0, 0), (0.2, 1), (0.95, 1), (1, 0)], n)))


def spitShot(i):
    p = u(0.92, 1.12)
    return mix(0.26, (0, 0.8, thud(0.09, 520 * p, 1100 * p, 0.06, 0.02)), (0, 0.8, air(0.16, [(0, 3800 * p), (1, 1900 * p)], 1.2) * env(int(0.16 * SR), 0.003, 0.09)), (0.02, 0.4, thud(0.1, 230 * p, 420 * p, 0.06, 0.02)))


# --- the maps' own dangers ---

def whoosh(i):
    """A heavy tail swung all the way round."""
    d = 0.6
    return mix(d, (0, 1.0, air(d, [(0, 260), (0.35, 900), (1, 300)], 1.7, [(0, 0), (0.3, 1), (1, 0)])), (0, 0.5, air(0.4, [(0, 900), (0.4, 2600), (1, 1300)], 1.2, [(0, 0), (0.4, 1), (1, 0)])))


def snap(i):
    """Jaws that shut like a door."""
    p = u(0.95, 1.05)
    return drive(mix(0.6, (0, 0.7, growl(0.3, 95 * p)), (0.16, 1.5, struck(0.25, [330 * p, 760 * p, 1510 * p, 2700 * p], [0.12, 0.07, 0.05, 0.03], [1, 0.8, 0.6, 0.4], 0.02, 0.9)), (0.16, 1.2, thud(0.25, 210, 70, 0.17, 0.02))), 1.6)


def snakeStrike(i):
    p = u(0.93, 1.08)
    return mix(0.4, (0, 1.0, air(0.24, [(0, 1200 * p), (0.4, 5200 * p), (1, 2400 * p)], 1.3, [(0, 0), (0.25, 1), (1, 0)])), (0.02, 0.6, thud(0.14, 260 * p, 110, 0.09, 0.02)), (0.05, 0.5, struck(0.06, [1900 * p, 3300 * p], [0.02, 0.015], [1, 0.6], 0.03, 0.6)))


def sandBurst(i):
    """Out of the sand, all at once."""
    d = 1.0
    n = int(d * SR)
    return drive(mix(d, (0, 1.2, thud(0.35, 130, 46, 0.25, 0.04)), (0, 1.0, air(d, [(0, 900), (0.1, 3200), (1, 2000)], 2.0) * env(n, 0.006, 0.6)), (0.02, 0.5, air(0.35, [(0, 3400), (1, 5600)], 1.2, [(0, 0), (0.2, 1), (1, 0)]))), 1.4)


def sting(i):
    return drive(mix(0.4, (0, 0.6, air(0.09, [(0, 1800), (1, 4800)], 1.0, [(0, 0), (0.8, 1), (1, 0)])), (0.07, 1.3, thud(0.25, 230, 70, 0.16, 0.02)), (0.07, 0.8, struck(0.12, [880, 2050], [0.05, 0.03], [1, 0.5], 0.03, 0.8)), (0.08, 0.6, crackle(0.25, 12, 1800, 5000, peak=0.1))), 1.3)


def squelch(i):
    f = u(190, 260)
    return mix(0.35, (0, 1.0, thud(0.14, f, f * 2.6, 0.09, 0.05)), (0.09, 0.8, thud(0.12, f * 2.2, f * 0.8, 0.08, 0.03)), (0, 0.8, lowpass(air(0.26, [(0, 700), (0.5, 1900), (1, 800)], 1.6), 3000) * env(int(0.26 * SR), 0.02, 0.18)))


def flameShot(i):
    """A lick of flame; a breath of them, one over the next, makes a roar."""
    p = u(0.88, 1.12)
    n = int(0.3 * SR)
    return mix(0.32, (0, 1.0, air(0.3, [(0, 520 * p), (0.3, 1150 * p), (1, 420 * p)], 2.0) * curve([(0, 0), (0.16, 1), (0.5, 0.6), (1, 0)], n)), (0, 0.6, lowpass(air(0.3, 160 * p, 1.6), 420) * curve([(0, 0), (0.2, 1), (1, 0)], n)), (0.02, 0.4, crackle(0.24, 5, 1500, 4200, peak=0.3)))


def fireSpit(i):
    p = u(0.9, 1.1)
    n = int(0.26 * SR)
    return mix(0.28, (0, 1.0, air(0.26, [(0, 380 * p), (0.3, 820 * p), (1, 300 * p)], 2.0) * curve([(0, 0), (0.2, 1), (1, 0)], n)), (0.02, 0.35, crackle(0.2, 4, 1200, 3600, peak=0.3)))


def fireBreath(i):
    """It draws the fire up, and out it comes."""
    d = 1.1
    n = int(d * SR)
    return drive(mix(d, (0, 0.8, growl(0.5, 74)), (0, 1.2, air(d, [(0, 260), (0.12, 900), (0.5, 620), (1, 260)], 2.2) * curve([(0, 0), (0.08, 1), (0.6, 0.7), (1, 0)], n)), (0.05, 0.5, crackle(0.9, 22, 1200, 4200, peak=0.3))), 1.4)


def steamShot(i):
    """A burst from a boiler, with a thump behind it."""
    p = u(0.94, 1.07)
    n = int(0.6 * SR)
    return drive(mix(0.62, (0, 0.9, thud(0.2, 210 * p, 70, 0.14, 0.03)), (0, 1.0, air(0.6, [(0, 2600 * p), (0.1, 5200 * p), (1, 3400 * p)], 1.8) * env(n, 0.004, 0.4)), (0, 0.25, voice([(0, 1500 * p), (0.15, 2100 * p), (1, 1700 * p)], [(2100, 500, 1)], 0.35, [(0, 0), (0.1, 1), (1, 0)], 0.6, 0.6, 0.02))), 1.2)


def arc(d, rate, hz, dirt=1.0):
    """Electricity: a buzz that can't keep still."""
    n = int(d * SR)
    t = np.cumsum(hz * (1 + 0.25 * wander(n, 40))) / SR
    buzz = np.sign(np.sin(2 * np.pi * t)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * rate * np.arange(n) / SR + 2 * wander(n, 25))))
    return highpass(buzz * 0.5 + dirt * air(d, 5200, 1.6) * (np.abs(buzz) > 0.5) * 0.8, 500)


def sparkShot(i):
    p = u(0.93, 1.09)
    n = int(0.22 * SR)
    return mix(0.3, (0, 0.9, arc(0.22, 62 * p, 340 * p) * env(n, 0.0008, 0.11)), (0, 0.9, air(0.04, 5600 * p, 2.0) * env(int(0.04 * SR), 0.0004, 0.014)), (0, 0.5, thud(0.09, 900 * p, 160 * p, 0.05, 0.012)), (0.02, 0.18, struck(0.25, [2640 * p, 4100 * p], [0.16, 0.08], [1, 0.5], 0.004)))


def zap(i):
    p = u(0.92, 1.1)
    n = int(0.42 * SR)
    return drive(mix(0.5, (0, 1.0, arc(0.42, 48 * p, 170 * p) * env(n, 0.001, 0.24)), (0, 1.0, air(0.06, 4800, 2.2) * env(int(0.06 * SR), 0.0004, 0.02)), (0, 0.7, thud(0.2, 260, 60, 0.13, 0.015))), 1.4)


def shock(i):
    """The current gets into the water."""
    n = int(1.0 * SR)
    return drive(mix(1.1, (0, 1.0, arc(1.0, 31, 100) * curve([(0, 1), (0.15, 0.6), (0.5, 0.7), (1, 0)], n)), (0, 0.9, thud(0.3, 170, 48, 0.2, 0.02)), (0.02, 0.6, bubbles(0.9, 14, 300, 1100))), 1.4)


def fuse(i):
    """Fizz, and a tick that gets quicker."""
    n = int(0.75 * SR)
    return mix(0.8, (0, 0.7, highpass(air(0.75, [(0, 4200), (1, 7000)], 1.5), 2500) * (0.7 + 0.3 * wander(n, 40)) * curve([(0, 0.4), (0.9, 1), (1, 0)], n)), *[(0.72 * (1 - (1 - k / 9) ** 1.6), 0.6, struck(0.04, [1700, 3500], [0.014, 0.008], [1, 0.5], 0.02, 0.5)) for k in range(9)])


def buoy(i):
    """A bell on the water, and the hum of a storm in a bottle."""
    bell = struck(1.6, [392, 784, 1176, 1580, 2350], [1.4, 1.0, 0.6, 0.4, 0.2], [1, 0.6, 0.4, 0.3, 0.2], 0.003)
    return mix(1.7, (0, 0.9, bell), (0.42, 0.5, bell[: int(1.2 * SR)]), (0, 0.5, arc(0.7, 24, 90) * curve([(0, 0), (0.3, 1), (1, 0)], int(0.7 * SR))))


def acidPuff(i):
    """A little cannon at the wrong end of a beetle."""
    p = u(0.92, 1.1)
    return drive(mix(0.6, (0, 1.2, thud(0.12, 420 * p, 120, 0.08, 0.012)), (0, 0.9, air(0.05, 3000, 2.2) * env(int(0.05 * SR), 0.0005, 0.02)), (0.02, 0.8, air(0.5, [(0, 3400 * p), (1, 1500 * p)], 1.5) * env(int(0.5 * SR), 0.004, 0.3))), 1.5)


def ribbit(i):
    """A high invented chirrup, two notes."""
    f = u(620, 860)
    return mix(0.3, *[(0.11 * k, 0.8, voice([(0, f * (1 + 0.2 * k)), (0.5, f * (1.35 + 0.2 * k)), (1, f * (1.1 + 0.2 * k))], [(f * 2.2, 500, 1), (f * 4.4, 900, 0.5)], 0.1, [(0, 0), (0.2, 1), (1, 0)], 0.1, 0.9, 0.02)) for k in range(2)])


def tongue(i):
    """Out it goes, wet and very fast, and sticks."""
    return mix(0.4, (0, 0.9, air(0.16, [(0, 900), (0.6, 3000), (1, 1800)], 1.1, [(0, 0), (0.5, 1), (1, 0)])), (0, 0.6, thud(0.16, 240, 760, 0.12, 0.08)), (0.13, 1.1, squelch(i)[: int(0.24 * SR)]))


def flop(i):
    """A very heavy, very wet landing."""
    return drive(mix(0.8, (0, 1.4, thud(0.35, 130, 44, 0.24, 0.03)), (0, 1.0, lowpass(air(0.4, [(0, 2600), (0.3, 1200), (1, 500)], 2.0), 3200) * env(int(0.4 * SR), 0.003, 0.22)), (0.1, 0.5, bubbles(0.5, 7, 260, 800))), 1.4)


def slide(i):
    """On its belly, over wet stone, with a squeak of joy."""
    d = 0.7
    n = int(d * SR)
    return mix(d, (0, 1.0, air(d, [(0, 1500), (0.3, 3300), (1, 1400)], 1.5) * curve([(0, 0), (0.12, 1), (0.6, 0.7), (1, 0)], n)), (0, 0.5, lowpass(air(d, 420, 1.6), 900) * curve([(0, 0), (0.2, 1), (1, 0)], n)), (0.02, 0.35, voice([(0, 900), (0.5, 1500), (1, 1250)], [(1700, 500, 1), (3500, 900, 0.5)], 0.16, [(0, 0), (0.2, 1), (1, 0)], 0.15, 0.7, 0.04)))


def blowerShot(i):
    """A garden blower with a drift in front of it."""
    p = u(0.93, 1.08)
    n = int(0.3 * SR)
    motor = np.sign(np.sin(2 * np.pi * np.cumsum(curve([(0, 105 * p), (0.3, 140 * p), (1, 95 * p)], n)) / SR))
    return mix(0.32, (0, 0.3, lowpass(motor, 900) * env(n, 0.01, 0.2)), (0, 1.0, air(0.3, [(0, 1500 * p), (0.25, 3600 * p), (1, 1700 * p)], 1.8) * env(n, 0.008, 0.2)), (0.02, 0.25, crackle(0.24, 7, 2600, 6000, peak=0.3)))


def whirlShot(i):
    """An armful of dry leaves, thrown spinning."""
    p = u(0.93, 1.07)
    n = int(0.55 * SR)
    spin = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(curve([(0, 12), (1, 20)], n)) / SR)
    return mix(0.6, (0, 1.0, air(0.55, [(0, 900 * p), (0.3, 2500 * p), (1, 1300 * p)], 1.6) * spin * env(n, 0.02, 0.36)), (0, 0.6, crackle(0.5, 26, 1800, 5200, peak=0.4)))


def clack(i):
    """A big claw, twice."""
    p = u(0.92, 1.1)
    snap_ = mix(0.1, (0, 1.0, struck(0.1, [760 * p, 1780 * p, 3300 * p], [0.05, 0.03, 0.015], [1, 0.7, 0.4], 0.03, 0.9)), (0, 0.7, thud(0.07, 340 * p, 130, 0.04, 0.01)))
    return mix(0.26, (0, 1.0, snap_), (0.11, 0.8, snap_))


def squirt(i):
    p = u(0.92, 1.1)
    return mix(0.4, (0, 0.9, thud(0.2, 170 * p, 520 * p, 0.12, 0.06)), (0, 1.0, air(0.32, [(0, 1200 * p), (0.4, 2700 * p), (1, 900)], 1.4) * env(int(0.32 * SR), 0.006, 0.18)), (0.08, 0.6, bubbles(0.28, 6, 500, 1500)))


def fizz(i):
    """The jellyfish lights up."""
    p = u(0.94, 1.08)
    n = int(0.6 * SR)
    return mix(0.7, (0, 0.6, struck(0.6, [1180 * p, 1770 * p, 2660 * p], [0.45, 0.3, 0.2], [0.8, 0.5, 0.3], 0.006)), (0, 0.7, highpass(air(0.6, [(0, 3500), (1, 6500)], 1.6), 2400) * (0.6 + 0.4 * wander(n, 35)) * curve([(0, 0), (0.15, 1), (1, 0)], n)))


def swarm(d, f0, f1, wings=3):
    """Wings: a few saws that can't agree on the note."""
    n = int(d * SR)
    out = np.zeros(n)
    for _ in range(wings):
        k = u(0.93, 1.07)
        ph = np.cumsum(curve([(0, f0 * k), (1, f1 * k)], n) * (1 + 0.06 * wander(n, 14))) / SR
        out += 2 * (ph % 1) - 1
    return highpass(lowpass(out / wings, 4200), 220)


def buzz(i):
    """Something small going past in a hurry."""
    p = u(0.9, 1.12)
    n = int(0.42 * SR)
    return swarm(0.42, 250 * p, 330 * p, 2) * curve([(0, 0), (0.35, 1), (1, 0)], n)


def hive(i):
    """A hive lands, and the bees have opinions."""
    n = int(1.2 * SR)
    return mix(1.3, (0, 1.0, struck(0.14, [240, 560, 980], [0.09, 0.05, 0.03], [1, 0.5, 0.3], 0.02, 0.5)), (0, 0.8, thud(0.2, 170, 70, 0.12, 0.02)), (0.08, 0.9, swarm(1.2, 190, 260, 6) * curve([(0, 0), (0.25, 1), (0.6, 0.8), (1, 0)], n)))


def inflate(i):
    """A fish getting much rounder, very fast."""
    return mix(0.5, (0, 0.8, voice([(0, 190), (0.7, 620), (1, 760)], [(700, 300, 1), (1900, 700, 0.5)], 0.36, [(0, 0), (0.2, 0.8), (0.9, 1), (1, 0)], 0.35, 0.3, 0.02)), (0, 0.6, air(0.36, [(0, 900), (1, 3200)], 1.4, [(0, 0), (0.8, 1), (1, 0)])), (0.35, 0.8, struck(0.1, [880, 1900, 3300], [0.05, 0.03, 0.02], [1, 0.6, 0.4], 0.03, 0.8)))


def rollSnow(i):
    """A ball of snow off down the hill, creaking as it grows."""
    d = 1.1
    n = int(d * SR)
    return mix(d, (0, 1.0, lowpass(air(d, [(0, 260), (1, 150)], 2.0), 700) * (0.65 + 0.35 * np.sin(2 * np.pi * np.cumsum(curve([(0, 5), (1, 9)], n)) / SR)) * curve([(0, 0), (0.15, 1), (0.6, 0.8), (1, 0)], n)), (0, 0.6, crackle(1.0, 34, 900, 2600, peak=0.4)))


def snowBurst(i):
    p = u(0.93, 1.07)
    return drive(mix(0.7, (0, 1.2, thud(0.26, 150 * p, 55, 0.17, 0.02)), (0, 1.1, air(0.6, [(0, 2400 * p), (0.2, 1400), (1, 700)], 2.0) * env(int(0.6 * SR), 0.003, 0.32)), (0.03, 0.5, crackle(0.5, 18, 900, 3200, peak=0.2))), 1.3)


def freeze(i):
    """Ice closing: a creak, then glass."""
    p = u(0.95, 1.06)
    glass = struck(0.7, [1960 * p, 2950 * p, 4430 * p, 6200 * p], [0.5, 0.35, 0.25, 0.15], [0.7, 0.5, 0.35, 0.2], 0.02)
    return mix(0.9, (0, 0.8, crackle(0.3, 22, 1800, 5600, g0=0.2, g1=1.1, peak=0.9)), (0.2, 0.6, glass), (0.2, 0.7, struck(0.12, [430, 980], [0.07, 0.04], [1, 0.5], 0.02, 0.6)))


def thaw(i):
    """The block breaks up."""
    return mix(0.7, (0, 0.8, air(0.05, 4200, 2.0) * env(int(0.05 * SR), 0.0005, 0.02)), *[(u(0, 0.3), u(0.15, 0.4), struck(0.3, [f, f * 1.6, f * 2.4], [0.2, 0.12, 0.07], [1, 0.5, 0.3], 0.03)) for f in (R.uniform(1500, 3800) for _ in range(9))])


def storm(i):
    """Wind picking up a desert and carrying it."""
    d = 8.0
    n = int(d * SR)
    g = curve([(0, 0), (0.2, 0.8), (0.4, 1), (0.8, 0.8), (1, 0)], n)
    howl = air(d, 520 * 2 ** (0.6 * wander(4000, 0.02 * SR / 4000)), 0.55) * np.clip(0.5 + 0.5 * wander(n, 0.8), 0, 1)
    x = np.stack([air(d, [(0, 500), (0.4, 1200), (1, 600)], 2.4) * (0.75 + 0.3 * wander(n, 1.2)) + 0.5 * highpass(air(d, 5200, 1.3), 2500) * (0.6 + 0.4 * wander(n, 2.5)) for _ in range(2)])
    return (x + howl * 0.9) * g


def crackle(d, n, lo, hi, g0=0.3, g1=1.0, peak=0.3):
    """Many small dry breaks, densest at `peak` of the way through."""
    return mix(d, *[(float(np.clip(R.normal(peak, 0.22), 0, 0.92)) * d, u(g0, g1), air(0.03, u(lo, hi), 1.3) * env(int(0.03 * SR), 0.0006, u(0.005, 0.02))) for _ in range(n)])


def rustle(i):
    """Someone is in the leaves."""
    d = 0.75
    n = int(d * SR)
    shake = np.clip(np.sin(2 * np.pi * np.cumsum(curve([(0, 7), (1, 12)], n)) / SR), 0, 1)
    return mix(d, (0, 0.7, crackle(d, 70, 1800, 6500, peak=0.5)), (0, 0.6, air(d, [(0, 3000), (1, 4200)], 1.6) * shake * curve([(0, 0), (0.3, 1), (1, 0)], n)))


def leaves(i):
    """A pile of leaves flying apart."""
    d = 0.8
    return mix(d, (0, 1.0, air(d, [(0, 1100), (0.15, 3800), (1, 2400)], 2.0) * env(int(d * SR), 0.006, 0.5)), (0, 0.8, crackle(d, 90, 1600, 7000)), (0, 0.5, thud(0.2, 160, 80, 0.12, 0.02)))


def gust(i):
    """The Stag's breath: a gale with leaves in it."""
    d = 1.5
    n = int(d * SR)
    return mix(d, (0, 1.1, air(d, [(0, 260), (0.35, 950), (1, 330)], 1.6, [(0, 0), (0.3, 1), (0.7, 0.8), (1, 0)])), (0, 0.5, air(d, [(0, 2400), (0.4, 4600), (1, 2600)], 1.4) * curve([(0, 0), (0.35, 1), (1, 0)], n) * (0.6 + 0.4 * wander(n, 14))), (0, 0.4, crackle(d, 60, 2000, 6000, peak=0.5)))


def rockfall(i):
    """A rock hits the ground and goes to pieces."""
    d = 1.2
    bits = []
    for _ in range(20):
        at = 0.03 + abs(R.normal(0, 0.22))
        f = u(500, 1900)
        bits.append((at, 0.45 * np.exp(-at * 3), struck(0.09, [f, f * 2.3], [0.04, 0.02], [1, 0.5], 0.04, 0.5)))
    return drive(mix(d, (0, 1.4, thud(0.7, 150, 44, 0.5, 0.035)), (0, 1.1, air(0.5, [(0, 1700), (0.2, 520), (1, 210)], 2.4) * env(int(0.5 * SR), 0.001, 0.32)), *bits), 1.8)


def crumble(i):
    """Grit, then a crack: something comes loose overhead."""
    d = 1.0
    clicks = [(0.05 + 0.09 * k + u(0, 0.05), u(0.3, 0.8), struck(0.08, [u(1100, 2600), u(3000, 5200)], [0.035, 0.02], [1, 0.5], 0.04, 0.6)) for k in range(7)]
    return mix(d, *clicks, (0, 0.5, crackle(d, 40, 2200, 6000, 0.1, 0.4, 0.5)))


def lava(i):
    """The ground opens: a deep sigh, and thick bubbles."""
    d = 1.9
    n = int(d * SR)
    pops = [(u(0.2, 1.5), u(0.3, 0.7), thud(0.16, u(130, 210), u(250, 420), 0.1, 0.05)) for _ in range(9)]
    return drive(mix(d, (0, 1.4, lowpass(air(d, [(0, 90), (0.3, 230), (1, 110)], 2.0), 700) * curve([(0, 0), (0.2, 1), (1, 0)], n)), (0, 0.5, air(d, [(0, 1700), (0.2, 3400), (1, 1900)], 1.6) * env(n, 0.05, 0.8)), *pops), 1.4)


def rumble(i):
    """The crater clearing its throat, far away and everywhere."""
    d = 3.0
    n = int(d * SR)
    return np.stack([mix(d, (0, 1.6, lowpass(air(d, 62, 1.8), 210) * curve([(0, 0), (0.18, 1), (0.6, 0.6), (1, 0)], n) * (0.75 + 0.25 * wander(n, 9))), (0.1, 0.8, thud(1.6, 70, 30, 1.3, 0.12))) for _ in range(2)])


def thunk(i):
    """Antlers, or horns, meet something that doesn't give way."""
    return drive(mix(0.9, (0, 1.4, thud(0.5, 190, 58, 0.34, 0.025)), (0, 0.8, struck(0.5, [172, 391, 668, 1120], [0.3, 0.2, 0.12, 0.07], [1, 0.7, 0.5, 0.3], 0.015, 0.8)), (0.01, 0.5, air(0.2, [(0, 2600), (1, 700)], 2) * env(int(0.2 * SR), 0.001, 0.1)), (0.1, 0.25, crackle(0.7, 18, 1500, 4500))), 1.6)


def bubbles(d, k, lo, hi, g0=0.3, g1=0.8):
    """Thick bubbles: each a little note that slides up as it bursts."""
    out = []
    for _ in range(k):
        f = u(lo, hi)
        out.append((u(0, d - 0.2), u(g0, g1), thud(u(0.08, 0.16), f, f * u(1.7, 2.6), 0.09, 0.05)))
    return mix(d, *out)


def bubble(i):
    """The water in a geyser's throat begins to boil."""
    d = 1.3
    n = int(d * SR)
    return mix(d, (0, 1.0, bubbles(d, 26, 120, 330) * curve([(0, 0.4), (1, 1)], n)), (0, 0.35, lowpass(air(d, [(0, 90), (1, 210)], 1.8), 500) * curve([(0, 0), (0.7, 1), (1, 0.6)], n)))


def geyser(i):
    """A column of boiling water, straight up, then rain falling back."""
    d = 2.0
    n = int(d * SR)
    drops = [(u(0.7, 1.8), u(0.05, 0.14), air(0.04, u(2200, 5200), 1.2) * env(int(0.04 * SR), 0.001, 0.02)) for _ in range(50)]
    return drive(mix(d, (0, 1.2, thud(0.5, 120, 46, 0.36, 0.05)), (0, 1.0, air(d, [(0, 420), (0.08, 1500), (0.5, 2400), (1, 1500)], 2.6) * curve([(0, 0.2), (0.05, 1), (0.45, 0.8), (1, 0)], n) * (0.8 + 0.2 * wander(n, 22))), (0, 0.5, air(d, 5200, 1.4) * curve([(0, 0), (0.1, 1), (0.6, 0.5), (1, 0)], n)), *drops), 1.4)


def thunder(i):
    """The sky tears right here: a crack, then its echoes rolling down the walls."""
    d = 2.8
    n = int(d * SR)
    tear = [(0.012 * k + u(0, 0.012), u(0.5, 1.0) * 0.86 ** k, air(0.07, u(1500, 5500), 2.4) * env(int(0.07 * SR), 0.0005, u(0.02, 0.05))) for k in range(14)]
    roll_ = lowpass(air(d, [(0, 420), (0.15, 160), (1, 70)], 2.4), 900) * curve([(0, 1), (0.1, 0.75), (0.25, 0.9), (0.45, 0.4), (0.6, 0.5), (1, 0)], n) * (0.8 + 0.3 * wander(n, 6))
    return drive(mix(d, *tear, (0, 1.4, thud(1.1, 130, 34, 0.8, 0.05)), (0.01, 1.5, roll_)), 2.0)


def plop(i):
    """A mud ball meets fur, or the ground."""
    f = u(150, 200)
    return mix(0.3, (0, 1.0, thud(0.16, f * 1.8, f * 0.8, 0.1, 0.02)), (0.02, 0.6, thud(0.12, f * 1.4, f * 3, 0.08, 0.04)), (0, 0.7, lowpass(air(0.22, [(0, 1500), (1, 500)], 2), 2600) * env(int(0.22 * SR), 0.002, 0.13)))


def boing(i):
    """The biggest springs in New Zealand."""
    d = 0.5
    n = int(d * SR)
    f = curve([(0, 120), (0.18, 300), (1, 210)], n) * (1 + 0.10 * np.sin(2 * np.pi * 19 * np.arange(n) / SR) * curve([(0, 1), (1, 0)], n))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return mix(d, (0, 0.8, (np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)) * env(n, 0.004, 0.38)), (0, 0.8, thud(0.2, 170, 60, 0.13, 0.03)))


def splash(i):
    """Something as heavy as a wallaby lands in water, and the water leaves in a hurry."""
    d = 1.5
    n = int(d * SR)
    drops = [(u(0.25, 1.2), u(0.05, 0.16), thud(0.05, u(600, 1300), u(1200, 2600), 0.03, 0.02)) for _ in range(26)]
    return drive(mix(d, (0, 1.3, thud(0.5, 140, 48, 0.36, 0.04)), (0, 1.1, air(d, [(0, 900), (0.12, 2500), (1, 1000)], 2.4) * env(n, 0.006, 0.95)), (0.08, 0.6, air(1.3, [(0, 600), (0.5, 1100), (1, 500)], 1.8) * curve([(0, 0), (0.3, 1), (1, 0)], int(1.3 * SR))), *drops), 1.4)


# --- the kiwi ---

def step_bush(i):
    parts = [(0, 0.2, thud(0.1, 130, 70, 0.06, 0.012))]
    for _ in range(16):  # leaves crackling
        parts.append((u(0, 0.09), u(0.3, 1.0), air(0.03, u(1600, 6000), 1.3) * env(int(0.03 * SR), 0.0006, u(0.006, 0.02))))
    return mix(0.16, *parts)


def step_winter(i):
    """Dry snow: a creaking crunch of many small grains."""
    n = int(0.2 * SR)
    grain = np.zeros(n)
    for _ in range(46):
        at = int(min(n - 400, abs(R.normal(0.055, 0.03)) * SR))
        g = R.normal(0, 1, 260) * np.exp(-np.arange(260) / u(20, 70))
        grain[at:at + 260] += g * u(0.2, 1)
    return mix(0.2, (0, 0.6, highpass(lowpass(grain, 5200), 600)), (0, 0.22, thud(0.12, 120, 62, 0.08, 0.015)))


def step_coast(i):
    return mix(0.2, (0, 0.8, air(0.17, [(0, 2600), (0.4, 1500), (1, 1100)], 1.7) * env(int(0.17 * SR), 0.012, 0.12)), (0, 0.2, thud(0.1, 105, 58, 0.07, 0.015)))


def step_autumn(i):
    return mix(0.2, (0, 0.15, thud(0.1, 120, 66, 0.06, 0.012)), (0, 0.9, crackle(0.17, 30, 1800, 7000, peak=0.3)))


def step_caves(i):
    """Claws on wet stone."""
    f = u(1100, 1500)
    return mix(0.2, (0, 0.5, struck(0.08, [f, f * 2.7], [0.03, 0.015], [1, 0.5], 0.03, 0.7)), (0, 0.35, thud(0.09, 170, 90, 0.05, 0.01)), (0.01, 0.3, air(0.07, u(2200, 3600), 1.4) * env(int(0.07 * SR), 0.002, 0.03)))


def step_volcano(i):
    """Cinders."""
    return mix(0.2, (0, 0.3, thud(0.1, 115, 60, 0.07, 0.014)), (0, 0.8, lowpass(crackle(0.16, 26, 900, 3600, peak=0.3), 4200)))


def step_geysers(i):
    """Thin mineral crust over damp ground."""
    return mix(0.2, (0, 0.35, thud(0.1, 150, 80, 0.06, 0.012)), (0, 0.6, crackle(0.12, 14, 2200, 6000, peak=0.2)), (0.02, 0.25, lowpass(air(0.12, 900, 1.6), 2000) * env(int(0.12 * SR), 0.01, 0.07)))


def step_fiord(i):
    """Wet moss and gravel."""
    f = u(500, 800)
    return mix(0.24, (0, 0.8, air(0.2, [(0, 1800), (0.4, 900), (1, 1500)], 1.7) * env(int(0.2 * SR), 0.01, 0.12)), (0, 0.3, thud(0.1, 120, 62, 0.07, 0.014)), (0.05, 0.12, thud(0.06, f, f * 1.8, 0.04, 0.02)))


def step_swamp(i):
    """Out of the mud, into the mud."""
    f = u(210, 300)
    return mix(0.24, (0, 0.8, lowpass(air(0.2, [(0, 900), (0.5, 1700), (1, 800)], 1.6), 2600) * env(int(0.2 * SR), 0.012, 0.13)), (0, 0.35, thud(0.1, 130, 66, 0.07, 0.014)), (0.07, 0.4, thud(0.07, f, f * 2.1, 0.05, 0.025)))


def step_desert(i):
    return mix(0.22, (0, 0.9, air(0.18, [(0, 3400), (0.4, 2200), (1, 1700)], 1.5) * env(int(0.18 * SR), 0.016, 0.12)), (0, 0.18, thud(0.1, 105, 58, 0.07, 0.015)))


def dash(i):
    """Feathers beating once through the air."""
    n = int(0.36 * SR)
    flap = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(curve([(0, 34), (1, 20)], n)) / SR)
    return mix(0.36, (0, 1.0, air(0.36, [(0, 500), (0.35, 1500), (1, 420)], 1.9, [(0, 0), (0.18, 1), (1, 0)]) * flap), (0.01, 0.35, air(0.3, [(0, 2500), (0.4, 5200), (1, 2400)], 1.0, [(0, 0), (0.25, 1), (1, 0)])))


def kiwiHurt(i):
    p = u(0.92, 1.1)
    squawk = voice([(0, 620 * p), (0.2, 980 * p), (1, 430 * p)], [(1250, 420, 1), (2700, 600, 0.7), (4300, 900, 0.3)], 0.26, [(0, 0), (0.06, 1), (0.5, 0.7), (1, 0)], 0.22, 0.5, 0.03)
    return mix(0.36, (0, 1.0, thud(0.2, 210, 78, 0.14, 0.02)), (0, 0.7, air(0.12, [(0, 1800), (1, 600)], 2) * env(int(0.12 * SR), 0.001, 0.07)), (0.012, 0.85, squawk))


def whistle(f, dur):
    """One note of a kiwi's call: a rising, slightly hoarse whistle."""
    return voice([(0, f * 0.62), (0.35, f * 0.95), (0.8, f), (1, f * 0.86)], [(f, 900, 1), (f * 2, 900, 0.35)], dur, [(0, 0), (0.12, 0.7), (0.6, 1), (1, 0)], 0.10, 0.12, 0.012, 1.5)


def kiwiCall(i):
    n = int(1.3 * SR)
    wave_ = mix(1.5, (0, 1.5, thud(1.0, 170, 40, 0.8, 0.07)), (0, 1.2, air(1.3, [(0, 300), (0.25, 1500), (1, 240)], 2.4) * env(n, 0.02, 0.9)))
    return hall(mix(1.9, (0, 0.42, wave_), *[(0.02 + 0.25 * k, 1.3 + 0.1 * k, whistle(1900 + 230 * k, 0.24)) for k in range(4)]), 1.6, 0.4)


# --- predators ---

def die_rat(i):
    p = u(0.9, 1.15)
    return mix(0.34, (0, 0.8, voice([(0, 2300 * p), (0.25, 3500 * p), (1, 1500 * p)], [(3400, 900, 1), (6200, 1400, 0.5)], 0.24, [(0, 0), (0.08, 1), (0.6, 0.5), (1, 0)], 0.2, 0.25, 0.03)), (0.05, 0.7, poof(0.28)))


def die_stoat(i):
    p = u(0.92, 1.1)
    chirps = [(0.075 * k, 0.8 - 0.18 * k, voice([(0, 2900 * p), (0.4, 2100 * p), (1, 1300 * p)], [(2600, 800, 1), (5200, 1200, 0.5)], 0.09, [(0, 0), (0.15, 1), (1, 0)], 0.25, 0.4, 0.03)) for k in range(3)]
    return mix(0.42, *chirps, (0.1, 0.7, poof(0.3)))


def die_cat(i):
    p = u(0.92, 1.08)
    return mix(0.62, (0, 0.95, voice([(0, 520 * p), (0.3, 880 * p), (1, 390 * p)], [([(0, 900), (0.4, 1500), (1, 750)], 330, 1), ([(0, 2300), (0.4, 2800), (1, 1900)], 500, 0.6), (4200, 800, 0.25)], 0.5, [(0, 0), (0.1, 1), (0.6, 0.6), (1, 0)], 0.2, 0.35, 0.02)), (0.16, 0.6, poof(0.34)))


def die_possum(i):
    return mix(0.6, (0, 0.95, voice([(0, 190), (0.3, 260), (1, 120)], [(900, 420, 1), (2100, 700, 0.8), (3900, 1100, 0.5)], 0.46, [(0, 0), (0.08, 1), (0.5, 0.65), (1, 0)], 0.55, 0.8, 0.06)), (0.14, 0.6, poof(0.34)))


def ticks(d, rate, lo, hi, gain=0.6):
    """Many hard little feet on stone."""
    out, at = [], 0.0
    while at < d - 0.04:
        out.append((at, gain * u(0.5, 1.0), struck(0.04, [u(lo, hi), u(lo, hi) * 2.1], [0.012, 0.008], [1, 0.5], 0.03, 0.7)))
        at += u(0.6, 1.4) / rate
    return out


def die_skitter(i):
    """A squeak and a patter."""
    p = u(0.9, 1.15)
    return mix(0.32, (0, 0.6, voice([(0, 3300 * p), (0.3, 4300 * p), (1, 2300 * p)], [(4200, 900, 1), (7000, 1500, 0.5)], 0.15, [(0, 0), (0.1, 1), (1, 0)], 0.3, 0.5, 0.05)), *ticks(0.2, 45, 2600, 4200, 0.4), (0.05, 0.6, poof(0.24)))


def die_spider(i):
    p = u(0.92, 1.08)
    hiss = air(0.5, [(0, 3000 * p), (0.3, 4600 * p), (1, 1500 * p)], 1.4, [(0, 0), (0.06, 1), (0.6, 0.5), (1, 0)])
    return mix(0.75, (0, 0.8, hiss), (0, 0.6, voice([(0, 640 * p), (0.2, 900 * p), (1, 260 * p)], [(1500, 500, 1), (3300, 900, 0.7)], 0.42, [(0, 0), (0.08, 1), (1, 0)], 0.4, 1.0, 0.06)), *ticks(0.5, 26, 1300, 2300, 0.45), (0.16, 0.6, poof(0.32)))


def die_centipede(i):
    """A dry crunch, plates rattling."""
    p = u(0.92, 1.1)
    return mix(0.5, (0, 0.9, air(0.07, 2600 * p, 1.6) * env(int(0.07 * SR), 0.001, 0.03)), (0.02, 0.5, air(0.06, 1500 * p, 1.6) * env(int(0.06 * SR), 0.001, 0.03)), (0, 0.5, thud(0.12, 260 * p, 120, 0.08, 0.02)), *ticks(0.3, 40, 900, 2100, 0.55), (0.06, 0.45, poof(0.26)))


def die_leech(i):
    p = u(0.9, 1.15)
    return mix(0.34, (0, 1.0, thud(0.1, 330 * p, 900 * p, 0.07, 0.03)), (0.05, 0.9, lowpass(air(0.18, [(0, 2200), (1, 700)], 1.9), 3400) * env(int(0.18 * SR), 0.002, 0.1)), (0.04, 0.4, poof(0.24)))


def die_lizard(i):
    p = u(0.93, 1.07)
    return mix(0.8, (0, 0.9, voice([(0, 170 * p), (0.25, 290 * p), (1, 80 * p)], [(700, 300, 1), (1900, 600, 0.7), (3700, 1000, 0.4)], 0.55, [(0, 0), (0.08, 1), (0.5, 0.7), (1, 0)], 0.5, 0.95, 0.06)), (0.05, 0.6, air(0.5, [(0, 2600), (1, 1200)], 1.4, [(0, 0), (0.2, 1), (1, 0)])), (0.22, 0.6, poof(0.34)))


def die_basilisk(i):
    p = u(0.92, 1.1)
    return mix(0.55, (0, 0.8, voice([(0, 900 * p), (0.2, 1700 * p), (0.5, 1300 * p), (1, 520 * p)], [(1900, 600, 1), (3900, 900, 0.6)], 0.32, [(0, 0), (0.07, 1), (1, 0)], 0.3, 0.7, 0.05)), (0.1, 0.6, poof(0.32)))


def die_snake(i):
    p = u(0.92, 1.1)
    return mix(0.7, (0, 1.0, air(0.55, [(0, 5200 * p), (0.3, 6400 * p), (1, 1900 * p)], 1.1, [(0, 0), (0.06, 1), (0.6, 0.5), (1, 0)])), (0, 0.4, voice([(0, 420 * p), (1, 170 * p)], [(1400, 500, 1), (3200, 900, 0.6)], 0.36, [(0, 0), (0.1, 1), (1, 0)], 0.6, 0.9, 0.05)), (0.18, 0.6, poof(0.3)))


def die_scorpion(i):
    p = u(0.92, 1.08)
    return mix(0.7, (0, 1.0, air(0.08, 2100 * p, 1.7) * env(int(0.08 * SR), 0.001, 0.04)), (0.03, 0.8, struck(0.12, [620 * p, 1420 * p, 2600 * p], [0.05, 0.03, 0.02], [1, 0.7, 0.4], 0.03, 0.8)), *ticks(0.4, 28, 1100, 2100, 0.5), (0.02, 0.5, air(0.35, [(0, 3000), (1, 1300)], 1.3, [(0, 0), (0.1, 1), (1, 0)])), (0.12, 0.6, poof(0.32)))


def die_salamander(i):
    """The fire goes out."""
    p = u(0.93, 1.08)
    return mix(0.9, (0, 0.8, voice([(0, 210 * p), (0.25, 330 * p), (1, 85 * p)], [(800, 300, 1), (2100, 600, 0.6)], 0.5, [(0, 0), (0.08, 1), (0.5, 0.7), (1, 0)], 0.5, 0.95, 0.05)), (0.12, 0.9, air(0.7, [(0, 5200), (1, 2400)], 1.6) * env(int(0.7 * SR), 0.01, 0.4)), (0.2, 0.5, poof(0.34)))


def die_beetle(i):
    p = u(0.92, 1.08)
    return mix(0.6, (0, 1.0, struck(0.14, [480 * p, 1120 * p, 2300 * p], [0.07, 0.04, 0.02], [1, 0.7, 0.4], 0.03, 0.9)), (0, 0.8, air(0.06, 2000 * p, 1.7) * env(int(0.06 * SR), 0.001, 0.03)), *ticks(0.35, 30, 800, 1700, 0.45), (0.1, 0.5, poof(0.3)))


def die_toad(i):
    p = u(0.93, 1.07)
    return mix(0.9, (0, 1.1, voice([(0, 95 * p), (0.3, 130 * p), (1, 48 * p)], [(420, 160, 1), (1150, 380, 0.6)], 0.62, [(0, 0), (0.08, 1), (0.6, 0.7), (1, 0)], 0.25, 1.0, 0.04, 0.5)), (0.25, 0.6, squelch(i)), (0.3, 0.6, poof(0.36)))


def die_frog(i):
    p = u(0.9, 1.15)
    return mix(0.36, (0, 0.9, voice([(0, 900 * p), (0.25, 1500 * p), (1, 420 * p)], [(1800, 600, 1), (3600, 900, 0.5)], 0.2, [(0, 0), (0.1, 1), (1, 0)], 0.15, 0.8, 0.04)), (0.06, 0.6, thud(0.1, 300 * p, 780 * p, 0.06, 0.03)), (0.05, 0.4, poof(0.24)))


def die_eel(i):
    """The lamps go out, one after another."""
    p = u(0.92, 1.08)
    n = int(0.7 * SR)
    return mix(0.9, (0, 0.9, arc(0.7, 30 * p, 150 * p) * curve([(0, 1), (0.3, 0.5), (1, 0)], n)), *[(0.08 * k, 0.4, struck(0.2, [1500 * p * 0.86 ** k, 3000 * p * 0.86 ** k], [0.1, 0.05], [1, 0.4], 0.004)) for k in range(5)], (0.15, 0.7, squelch(i)), (0.3, 0.5, poof(0.32)))


def die_otter(i):
    p = u(0.93, 1.09)
    return mix(0.7, (0, 0.9, voice([(0, 760 * p), (0.2, 1250 * p), (0.55, 980 * p), (1, 430 * p)], [(1300, 420, 1), (2900, 800, 0.6)], 0.42, [(0, 0), (0.06, 1), (0.6, 0.6), (1, 0)], 0.2, 0.85, 0.05)), (0.18, 0.6, poof(0.34)))


def die_hare(i):
    p = u(0.93, 1.09)
    return mix(0.5, (0, 0.8, voice([(0, 900 * p), (0.25, 1350 * p), (1, 640 * p)], [(1500, 500, 1), (3200, 900, 0.5)], 0.24, [(0, 0), (0.08, 1), (0.6, 0.6), (1, 0)], 0.3, 0.6, 0.04)), (0.12, 0.8, poof(0.34)))


def die_tahr(i):
    """A bleat that gives up half way."""
    p = u(0.93, 1.07)
    return mix(0.95, (0, 1.0, voice([(0, 260 * p), (0.2, 330 * p), (1, 150 * p)], [(780, 260, 1), (1650, 420, 0.7), (2700, 700, 0.3)], 0.66, [(0, 0), (0.06, 1), (0.5, 0.8), (1, 0)], 0.2, 0.7, 0.09)), (0.42, 0.8, thud(0.26, 140, 60, 0.16, 0.03)), (0.42, 0.5, poof(0.4)))


def die_crab(i):
    p = u(0.92, 1.08)
    return mix(0.6, (0, 1.0, struck(0.16, [390 * p, 980 * p, 2150 * p], [0.08, 0.05, 0.03], [1, 0.8, 0.5], 0.03, 0.9)), *ticks(0.4, 24, 900, 1900, 0.5), (0.05, 0.5, bubbles(0.4, 8, 500, 1400)))


def die_octopus(i):
    p = u(0.93, 1.07)
    return mix(0.8, (0, 0.8, voice([(0, 240 * p), (0.3, 420 * p), (1, 110 * p)], [(520, 220, 1), (1300, 420, 0.5)], 0.5, [(0, 0), (0.1, 1), (1, 0)], 0.3, 0.6, 0.05)), (0.05, 0.9, squirt(i)), (0.25, 0.6, bubbles(0.5, 10, 260, 900)))


def die_jellyfish(i):
    """A wobble and a pop."""
    p = u(0.9, 1.12)
    return mix(0.45, (0, 0.8, thud(0.24, 520 * p, 200 * p, 0.14, 0.05)), (0.05, 0.7, squelch(i)), (0, 0.25, struck(0.3, [1180 * p, 1770 * p], [0.2, 0.12], [1, 0.5], 0.01)))


def die_wasp(i):
    """The engine cuts out."""
    p = u(0.92, 1.1)
    n = int(0.36 * SR)
    return mix(0.42, (0, 0.9, swarm(0.36, 300 * p, 90 * p, 2) * curve([(0, 1), (0.6, 0.6), (1, 0)], n)), (0.28, 0.6, struck(0.08, [900 * p, 2100 * p], [0.04, 0.02], [1, 0.5], 0.03, 0.6)))


def die_weasel(i):
    p = u(0.93, 1.09)
    return mix(0.6, (0, 0.9, voice([(0, 980 * p), (0.2, 1500 * p), (1, 520 * p)], [(1700, 500, 1), (3600, 900, 0.5)], 0.32, [(0, 0), (0.06, 1), (0.6, 0.6), (1, 0)], 0.25, 0.9, 0.05)), (0.14, 0.7, poof(0.34)), (0.1, 0.3, crackle(0.35, 14, 1900, 5000, peak=0.2)))


def warn_hare(i):
    """Drumming on the snow with one long foot."""
    return mix(0.5, *[(0.09 * k, 0.8 + 0.1 * k, thud(0.09, 190, 85, 0.06, 0.012)) for k in range(4)], *[(0.09 * k, 0.35, air(0.05, 1500, 1.5) * env(int(0.05 * SR), 0.001, 0.02)) for k in range(4)])


def warn_tahr(i):
    """A whistle through the nose, the way they do from a cliff, and a hoof."""
    return mix(0.7, (0, 0.6, voice([(0, 1250), (0.4, 1900), (1, 1550)], [(1900, 500, 1), (3800, 900, 0.4)], 0.3, [(0, 0), (0.1, 1), (0.8, 0.8), (1, 0)], 0.5, 0.2, 0.01)), (0.3, 1.0, thud(0.14, 150, 65, 0.09, 0.015)), (0.46, 1.0, thud(0.14, 150, 65, 0.09, 0.015)), (0.3, 0.5, crackle(0.3, 12, 900, 2600, peak=0.3)))


def warn_crab(i):
    """Claws up: clack, clack, clack."""
    return mix(0.52, *[(0.13 * k, 0.8, struck(0.1, [700 + 90 * k, 1700 + 200 * k, 3200], [0.05, 0.03, 0.015], [1, 0.7, 0.4], 0.02, 0.9)) for k in range(3)])


def warn_octopus(i):
    """It fills up."""
    return mix(0.6, (0, 0.9, thud(0.5, 110, 330, 0.5, 0.4)), (0.05, 0.8, bubbles(0.5, 11, 280, 900)))


def warn_wasp(i):
    """The buzz climbs to a whine."""
    n = int(0.5 * SR)
    return mix(0.52, (0, 0.9, swarm(0.5, 210, 520, 3) * curve([(0, 0.2), (0.85, 1), (1, 0)], n)))


def warn_weasel(i):
    """Three quick chuckles."""
    return mix(0.46, *[(0.12 * k, 0.8, voice([(0, 900 + 130 * k), (0.4, 1300 + 130 * k), (1, 800 + 130 * k)], [(1700, 500, 1), (3500, 900, 0.5)], 0.09, [(0, 0), (0.2, 1), (1, 0)], 0.25, 0.9, 0.03)) for k in range(3)])


def warn_salamander(i):
    """It breathes in, and something inside catches."""
    return mix(0.6, (0, 0.8, air(0.5, [(0, 500), (0.9, 1900), (1, 1500)], 1.2, [(0, 0), (0.85, 1), (1, 0)])), (0.05, 0.7, crackle(0.5, 14, 1300, 4000, g0=0.2, g1=1.2, peak=0.3)), (0, 0.5, growl(0.5, 88)))


def warn_beetle(i):
    """Wing cases up, and a kettle starts."""
    return mix(0.62, (0, 0.9, struck(0.09, [620, 1430, 2700], [0.045, 0.03, 0.015], [1, 0.7, 0.4], 0.03, 0.8)), (0.06, 0.6, voice([(0, 520), (1, 1650)], [(1800, 700, 1), (3700, 900, 0.5)], 0.5, [(0, 0), (0.4, 0.5), (0.9, 1), (1, 0)], 0.7, 0.5, 0.01)), (0.05, 0.5, bubbles(0.5, 12, 380, 1200)))


def warn_toad(i):
    """A croak from the bottom of a barrel."""
    return mix(0.6, (0, 1.0, voice([(0, 58), (0.4, 78), (1, 66)], [(360, 150, 1), (950, 320, 0.6), (2100, 700, 0.25)], 0.52, [(0, 0), (0.12, 1), (0.8, 0.8), (1, 0)], 0.15, 1.0, 0.03, 0.5)))


def warn_eel(i):
    """The hum climbs until your feathers stand up."""
    d = 0.75
    n = int(d * SR)
    hum = np.sin(2 * np.pi * np.cumsum(curve([(0, 90), (1, 420)], n)) / SR + 2.2 * np.sin(2 * np.pi * np.cumsum(curve([(0, 45), (1, 210)], n)) / SR))
    return mix(d, (0, 0.6, hum * curve([(0, 0), (0.9, 1), (1, 0)], n)), (0.1, 0.6, arc(0.62, 40, 200) * curve([(0, 0), (1, 1)], int(0.62 * SR))))


def warn_otter(i):
    """A snort and a squeak."""
    return mix(0.4, (0, 0.8, air(0.12, 1500, 1.5) * env(int(0.12 * SR), 0.004, 0.06)), (0.1, 0.8, voice([(0, 820), (0.6, 1500), (1, 1350)], [(1500, 450, 1), (3200, 800, 0.6)], 0.2, [(0, 0), (0.2, 1), (1, 0)], 0.15, 0.8, 0.03)))


def warn_lizard(i):
    """A long throaty hiss."""
    return mix(0.62, (0, 0.9, air(0.6, [(0, 1700), (0.5, 2800), (1, 2100)], 1.5, [(0, 0), (0.2, 1), (0.8, 0.8), (1, 0)])), (0, 0.6, growl(0.55, 82, 0.9)))


def warn_basilisk(i):
    """Its crest snaps open and it draws breath."""
    return mix(0.45, *[(0.035 * k, 0.7, struck(0.05, [900 + 90 * k, 2100 + 150 * k], [0.018, 0.01], [1, 0.5], 0.03, 0.6)) for k in range(5)], (0.12, 0.6, air(0.3, [(0, 1400), (1, 3600)], 1.0, [(0, 0), (0.8, 1), (1, 0)])))


def rattle(d, f0, f1):
    """Dry rings shaken against one another."""
    out, at = [], 0.0
    while at < d - 0.05:
        k = at / d
        out.append((at, (0.35 + 0.65 * min(1, k * 3)) * u(0.7, 1.0), highpass(air(0.03, u(4200, 7800), 1.1) * env(int(0.03 * SR), 0.0006, 0.011), 1800)))
        at += u(0.85, 1.15) / (f0 + (f1 - f0) * k)
    return mix(d, *out)


def warn_rattler(i):
    return mix(0.95, (0, 1.0, rattle(0.9, 34, 62)), (0.1, 0.25, air(0.75, [(0, 4200), (1, 6000)], 1.0, [(0, 0), (0.5, 1), (1, 0)])))


def warn_scorpion(i):
    """Claws clack twice, and the tail creaks up."""
    clack = struck(0.1, [700, 1580, 2900], [0.045, 0.03, 0.015], [1, 0.7, 0.4], 0.03, 0.8)
    return mix(0.7, (0, 1.0, clack), (0.13, 1.0, clack), (0.18, 0.7, voice([(0, 110), (1, 240)], [(1100, 260, 1), (2500, 500, 0.7), (4300, 700, 0.3)], 0.45, [(0, 0), (0.1, 1), (0.8, 0.8), (1, 0)], 0.1, 1.0, 0.02)))


def warn_spider(i):
    """Thread creaking overhead, and a hiss."""
    n = int(0.6 * SR)
    creak = voice([(0, 95), (1, 210)], [(1200, 260, 1), (2600, 500, 0.7), (4300, 700, 0.3)], 0.5, [(0, 0), (0.1, 1), (0.8, 0.8), (1, 0)], 0.1, 1.0, 0.02)
    return mix(0.7, (0, 0.7, creak), (0.16, 0.7, air(0.45, [(0, 3800), (1, 6200)], 1.2, [(0, 0), (0.6, 1), (1, 0)])))


def warn_centipede(i):
    """All its feet at once, faster and faster, and the claws snap."""
    out, at, gap = [], 0.0, 0.034
    while at < 0.44:
        out.append((at, 0.35 + at, struck(0.05, [u(1100, 1900), u(2600, 3900)], [0.014, 0.009], [1, 0.6], 0.03, 0.7)))
        at += gap * u(0.85, 1.15)
        gap *= 0.955
    return mix(0.62, *out, (0, 0.5, air(0.45, [(0, 1800), (1, 4400)], 1.3, [(0, 0), (0.9, 1), (1, 0)])), (0.46, 1.0, struck(0.1, [780, 1720, 3100], [0.04, 0.025, 0.015], [1, 0.6, 0.4], 0.03, 0.6)))


def die_dog(i):
    p = u(0.92, 1.08)
    yelp = [(0.15 * k, 0.95 - 0.3 * k, voice([(0, 700 * p), (0.25, 1150 * p), (1, 520 * p)], [(1100, 380, 1), (2500, 600, 0.6), (3900, 900, 0.25)], 0.17, [(0, 0), (0.1, 1), (1, 0)], 0.15, 0.2, 0.02)) for k in range(2)]
    return mix(0.68, *yelp, (0.22, 0.75, poof(0.4)))


def die_hedgehog(i):
    huffs = [(0.09 * k, 0.8 - 0.15 * k, air(0.09, [(0, 900), (0.4, 1700), (1, 700)], 1.2, [(0, 0), (0.2, 1), (1, 0)])) for k in range(3)]
    return mix(0.55, *huffs, (0.03, 0.4, voice([(0, 900), (1, 520)], [(1900, 600, 1)], 0.2, [(0, 0), (0.15, 1), (1, 0)], 0.3, 0.5, 0.03)), (0.15, 0.7, poof(0.34)))


def poof(d):
    """Fur and dust."""
    return mix(d, (0, 0.9, air(d, [(0, 1500), (0.3, 700), (1, 380)], 2.0) * env(int(d * SR), 0.006, d * 0.8)), (0, 0.7, thud(min(d, 0.2), 170, 75, 0.12, 0.02)))


def warn_dog(i):
    return growl(0.55, 92, 0.9) * 0.9


def warn_cat(i):
    hiss = air(0.42, [(0, 3600), (0.4, 5200), (1, 4200)], 1.5, [(0, 0), (0.12, 1), (0.7, 0.7), (1, 0)])
    return mix(0.46, (0, 0.85, hiss), (0, 0.45, voice([(0, 210), (0.4, 330), (1, 240)], [(850, 350, 1), (2300, 600, 0.6)], 0.42, [(0, 0), (0.15, 1), (1, 0)], 0.3, 0.8, 0.04)))


def warn_possum(i):
    rasp = air(0.36, [(0, 1500), (1, 2300)], 1.4, [(0, 0), (0.15, 1), (1, 0)])
    n = len(rasp)
    return rasp * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(curve([(0, 32), (1, 46)], n)) / SR)) * 0.8)


def growl(d, f, rough=1.0):
    return voice([(0, f), (0.4, f * 1.25), (1, f * 0.85)], [([(0, 380), (0.5, 620), (1, 420)], 210, 1), (1250, 420, 0.5), (2600, 800, 0.22)], d, [(0, 0), (0.12, 1), (0.75, 0.8), (1, 0)], 0.25, rough, 0.06, 0.8)


def roar_boar(i):
    low = growl(1.25, 78, 1.0)
    squeal = voice([(0, 480), (0.25, 1250), (0.6, 1500), (1, 620)], [(1500, 500, 1), (3000, 700, 0.8), (4700, 1000, 0.35)], 0.85, [(0, 0), (0.15, 1), (0.7, 0.8), (1, 0)], 0.25, 0.75, 0.04)
    return drive(mix(1.4, (0, 1.4, low), (0.08, 0.7, squeal), (0, 0.6, thud(0.8, 90, 42, 0.6, 0.08))), 1.8)


def roar_matriarch(i):
    scream = voice([(0, 900), (0.2, 2300), (0.55, 2050), (1, 1050)], [(2300, 650, 1), (4400, 1000, 0.6), (6500, 1400, 0.25)], 0.95, [(0, 0), (0.1, 1), (0.6, 0.8), (1, 0)], 0.28, 0.75, 0.035)
    return drive(mix(1.3, (0, 1.0, scream), (0.03, 0.85, growl(1.1, 150, 1.0)), (0.45, 0.4, air(0.7, [(0, 4800), (1, 3000)], 1.4, [(0, 0), (0.3, 1), (1, 0)]))), 1.6)


def roar_bighog(i):
    snort = [(0.16 * k, 1.1 - 0.15 * k, voice([(0, 105), (0.4, 150), (1, 90)], [(520, 230, 1), (1500, 500, 0.7), (3000, 900, 0.4)], 0.2, [(0, 0), (0.15, 1), (1, 0)], 0.5, 1.0, 0.08)) for k in range(5)]
    rattle = [(u(0.15, 1.0), u(0.05, 0.14), struck(0.1, [u(1500, 3300), u(3500, 6000)], [0.05, 0.03], [1, 0.5], 0.04, 0.4)) for _ in range(34)]
    return drive(mix(1.4, *snort, *rattle, (0, 0.8, thud(0.9, 80, 38, 0.7, 0.08))), 1.7)


def roar_stag(i):
    """A stag in autumn: a hoarse, rising bellow that ends in grunts."""
    p = u(0.95, 1.05)
    call = voice([(0, 120 * p), (0.3, 215 * p), (0.65, 240 * p), (1, 130 * p)], [([(0, 420), (0.4, 760), (1, 460)], 230, 1), (1350, 420, 0.6), (2700, 800, 0.28)], 1.15, [(0, 0), (0.15, 0.9), (0.7, 1), (1, 0)], 0.3, 0.8, 0.04, 0.8)
    grunts = [(1.15 + 0.19 * k, 0.75 - 0.15 * k, growl(0.17, 105 * p, 1.0)) for k in range(2)]
    return drive(mix(1.7, (0, 1.3, call), *grunts), 1.7)


def roar_whitepossum(i):
    """A rasping screech that rattles at the end."""
    n = int(1.2 * SR)
    rattle = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * np.cumsum(curve([(0, 24), (0.5, 30), (1, 15)], n)) / SR))
    scream = voice([(0, 520), (0.2, 1500), (0.6, 1300), (1, 480)], [(1500, 480, 1), (3100, 800, 0.8), (5200, 1300, 0.35)], 1.2, [(0, 0), (0.08, 1), (0.6, 0.8), (1, 0)], 0.45, 0.9, 0.05)
    return drive(mix(1.4, (0, 1.0, scream * rattle), (0, 0.8, growl(1.1, 120, 1.0))), 1.6)


def roar_goat(i):
    """A bleat, if a goat were as big as a hut."""
    n = int(1.2 * SR)
    shake = 0.62 + 0.38 * np.sin(2 * np.pi * np.cumsum(curve([(0, 13), (0.5, 15), (1, 11)], n)) / SR)
    bleat = voice([(0, 170), (0.15, 265), (0.7, 245), (1, 150)], [(720, 260, 1), (1750, 450, 0.85), (2900, 700, 0.45)], 1.2, [(0, 0), (0.08, 1), (0.75, 0.85), (1, 0)], 0.2, 0.55, 0.03, 0.8)
    return drive(mix(1.4, (0, 1.2, bleat * shake), (0, 0.8, growl(1.2, 68, 1.0)), (0, 0.5, thud(0.8, 85, 40, 0.6, 0.08))), 1.7)


def roar_ferret(i):
    """The dook: a chuckling cackle, far too pleased with itself, ending in a hiss."""
    parts = []
    at = 0.0
    for k in range(7):
        f = u(330, 380) * (1 + 0.09 * k)
        parts.append((at, 0.75 + 0.05 * k, voice([(0, f), (0.4, f * 1.7), (1, f * 0.8)], [(900, 300, 1), (1900, 500, 0.8), (3600, 900, 0.35)], 0.11, [(0, 0), (0.15, 1), (1, 0)], 0.2, 0.7, 0.03)))
        at += u(0.10, 0.13)
    hiss = air(0.55, [(0, 3000), (0.3, 5200), (1, 3600)], 1.3) * curve([(0, 0), (0.15, 1), (1, 0)], int(0.55 * SR))
    return drive(mix(1.5, *parts, (at, 0.7, hiss), (at, 0.7, growl(0.6, 130, 1.0))), 1.6)


def roar_wallaby(i):
    """A deep chesty bark-growl, and one great thump of the feet."""
    huff = voice([(0, 95), (0.2, 165), (1, 80)], [(480, 200, 1), (1150, 350, 0.8), (2400, 700, 0.4)], 0.42, [(0, 0), (0.1, 1), (0.6, 0.8), (1, 0)], 0.45, 0.95, 0.04)
    return drive(mix(1.6, (0, 1.0, huff), (0.42, 1.1, huff[::1] * 1.0), (0.1, 0.9, growl(1.2, 78, 1.0)), (0.95, 1.4, thud(0.6, 130, 44, 0.42, 0.04))), 1.8)


def roar_croc(i):
    """A bellow so low that the water dances, then a hiss."""
    p = u(0.96, 1.04)
    n = int(1.5 * SR)
    shake = 0.7 + 0.3 * np.sin(2 * np.pi * np.cumsum(curve([(0, 17), (1, 23)], n)) / SR)
    low = voice([(0, 46 * p), (0.3, 68 * p), (0.7, 62 * p), (1, 40 * p)], [([(0, 260), (0.4, 520), (1, 300)], 190, 1), (1050, 380, 0.55), (2300, 800, 0.25)], 1.5, [(0, 0), (0.12, 1), (0.7, 0.9), (1, 0)], 0.3, 1.0, 0.05, 0.7)
    return drive(mix(1.8, (0, 1.5, low * shake), (0, 0.7, thud(1.0, 80, 34, 0.8, 0.08)), (0.9, 0.5, air(0.8, [(0, 1500), (0.4, 2500), (1, 1200)], 1.5, [(0, 0), (0.3, 1), (1, 0)]))), 1.9)


def roar_cobra(i):
    """A hiss with a chest behind it."""
    p = u(0.95, 1.05)
    n = int(1.4 * SR)
    hiss = air(1.4, [(0, 2400 * p), (0.25, 5200 * p), (0.7, 4400 * p), (1, 2600 * p)], 1.4) * curve([(0, 0), (0.12, 1), (0.6, 0.85), (1, 0)], n) * (0.85 + 0.15 * np.sin(2 * np.pi * 27 * np.arange(n) / SR))
    return drive(mix(1.5, (0, 1.2, hiss), (0, 1.0, growl(1.3, 66 * p, 1.0)), (0, 0.5, thud(0.8, 90, 40, 0.6, 0.08))), 1.6)


def roll(i):
    """The Giant Hedgehog rolling past: a rumble with spines clattering."""
    n = int(1.5 * SR)
    r = lowpass(air(1.5, 130, 1.8), 600) * (0.7 + 0.3 * np.sin(2 * np.pi * 11 * np.arange(n) / SR))
    parts = [(0, 2.0, r * curve([(0, 0), (0.12, 1), (0.8, 0.9), (1, 0)], n))]
    for k in range(30):
        parts.append((0.05 + k * 0.046 + u(0, 0.02), u(0.05, 0.16), struck(0.08, [u(900, 2600), u(2800, 5000)], [0.04, 0.02], [1, 0.5], 0.04, 0.4)))
    return mix(1.5, *parts)


def stomp(i):
    n = 1.5
    parts = [(0, 1.7, thud(1.2, 120, 31, 0.9, 0.05)), (0, 1.3, lowpass(air(n, [(0, 520), (0.15, 190), (1, 70)], 2.4), 1300) * env(int(n * SR), 0.003, 0.9))]
    for _ in range(18):
        at = 0.05 + abs(R.normal(0, 0.24))
        parts.append((at, 0.2 * np.exp(-at * 2), air(0.07, u(500, 2200), 1.2) * env(int(0.07 * SR), 0.001, u(0.02, 0.06))))
    return drive(mix(n, *parts), 2.0)


def erupt(i):
    """Bursting out of the snow."""
    return drive(mix(1.5, (0, 0.9, stomp(0)), (0, 1.0, air(0.9, [(0, 900), (0.15, 3800), (1, 1400)], 2.0) * env(int(0.9 * SR), 0.01, 0.6))), 1.3)


def burrow(i):
    n = int(1.1 * SR)
    dig = np.clip(np.sin(2 * np.pi * np.cumsum(curve([(0, 7), (1, 13)], n)) / SR), 0, 1) ** 0.6
    return mix(1.1, (0, 1.2, air(1.1, [(0, 1700), (1, 480)], 1.9, [(0, 0.2), (0.15, 1), (1, 0)]) * (0.25 + 0.75 * dig)), (0, 0.8, lowpass(air(1.1, 110, 1.6), 400) * curve([(0, 0), (0.3, 1), (1, 0)], n)))


# --- cues ---

def bossIntro(i):
    beats = [(0, 1.0), (0.42, 0.75), (0.62, 0.85), (1.05, 1.1)]
    lo = mix(3.0, (0.1, 0.8, strings(note('D2'), 2.0, 1, 0.8)), (0.1, 0.55, strings(note('A2'), 2.0, 1, 0.9)), (1.05, 0.6, horn(note('D3'), 1.1, 1.0)), (1.05, 0.45, horn(note('Eb3'), 1.1, 0.9)))
    return hall(mix(3.4, (0, 0.8, lo), *[(t, v, drum(v, 52)) for t, v in beats]), 2.2, 0.35)


def waveStart(i):
    return hall(mix(1.9, (0, 0.8, drum(0.8)), (0.24, 1.0, drum(1.0)), (0.24, 0.5, horn(note('D4'), 0.35, 0.8)), (0.6, 0.55, horn(note('A4'), 0.55, 0.95)), (0.24, 0.35, horn(note('D3'), 0.9, 0.7))), 1.7, 0.35)


def waveClear(i):
    run = ['D4', 'F4', 'A4', 'C5', 'D5']
    parts = [(0.1 * k, 0.55, marimba(note(f), 0.8 + 0.05 * k)) for k, f in enumerate(run)]
    return hall(mix(2.4, *parts, (0.4, 0.5, marimba(note('A5'), 0.8)), (0.1, 0.3, strings(note('D4'), 1.1, 1, 0.4)), (0.1, 0.24, strings(note('A4'), 1.1, 1, 0.4)), (0, 0.4, drum(0.6))), 1.8, 0.4)


def bossDie(i):
    chord = [(1.0, 0.45, horn(note(f), 1.5, 0.95)) for f in ('D4', 'F#4', 'A4')] + [(1.0, 0.5, strings(note(f), 1.9, 1, 0.2)) for f in ('D3', 'A3', 'D4')]
    return hall(mix(4.0, (0, 0.9, boom(0)), *chord, (0.72, 0.8, drum(0.8)), (1.0, 1.0, drum(1.1, 55)), *[(1.0 + 0.09 * k, 0.4, marimba(note(f), 0.9)) for k, f in enumerate(('D5', 'F#5', 'A5', 'D6'))]), 2.2, 0.35)


def gameOver(i):
    line = [(0, 'A3'), (0.55, 'G3'), (1.1, 'F3'), (1.75, 'D3')]
    return hall(mix(4.2, *[(t, 0.62, strings(note(f), 0.6 if k < 3 else 1.6, 1, 0.18)) for k, (t, f) in enumerate(line)], (1.75, 0.5, strings(note('D2'), 1.7, 1, 0.3)), (1.75, 0.8, drum(0.8, 48)), (0, 0.6, drum(0.6, 48))), 2.6, 0.45)


def victory(i):
    tune = [(0, 'D4', 0.28), (0.3, 'F#4', 0.28), (0.6, 'A4', 0.5), (1.15, 'G4', 0.2), (1.4, 'A4', 0.2), (1.65, 'D5', 1.8)]
    parts = [(t, 0.55, horn(note(f), d, 0.95)) for t, f, d in tune]
    parts += [(1.65, 0.42, horn(note(f), 1.8, 0.9)) for f in ('F#4', 'A4')] + [(1.65, 0.5, strings(note(f), 2.2, 1, 0.15)) for f in ('D3', 'A3', 'D4', 'F#4')]
    parts += [(t, 0.85, drum(0.9, 55)) for t in (0, 0.6, 1.15, 1.4, 1.65, 2.6, 2.75, 2.9)]
    parts += [(1.65 + 0.12 * k, 0.32, marimba(note(f), 0.9)) for k, f in enumerate(('D5', 'A5', 'F#5', 'D6', 'A5', 'F#5', 'D6', 'A5'))]
    return hall(mix(5.2, *parts), 2.4, 0.38)


def click(i):
    return struck(0.12, [880, 2250, 4300], [0.05, 0.03, 0.015], [1, 0.5, 0.25], 0.01, 0.5)


def pickup(i):
    return hall(mix(1.3, (0, 0.6, kalimba(note('A4'))), (0.075, 0.65, kalimba(note('D5')))), 1.1, 0.3)


def callReady(i):
    return hall(mix(1.6, (0, 0.5, kalimba(note('D5'))), (0.09, 0.5, kalimba(note('F5'))), (0.18, 0.55, kalimba(note('A5'))), (0, 0.25, air(0.7, [(0, 3000), (1, 7000)], 1.2, [(0, 0), (0.6, 1), (1, 0)]))), 1.4, 0.4)


def powerUp(i):
    return hall(mix(1.8, *[(0.075 * k, 0.5, marimba(note(f), 0.9)) for k, f in enumerate(('D4', 'G4', 'A4', 'D5'))], (0.22, 0.38, horn(note('D4'), 0.5, 0.9)), (0.22, 0.3, horn(note('A4'), 0.5, 0.9)), (0, 0.6, drum(0.7))), 1.4, 0.3)


def powerDown(i):
    return hall(mix(1.2, *[(0.11 * k, 0.5 - 0.08 * k, marimba(note(f), 0.7)) for k, f in enumerate(('A4', 'F4', 'D4'))]), 1.2, 0.3)


def shimmer(d, up):
    n = int(d * SR)
    x = np.zeros(n)
    for k, f in enumerate((note('D4'), note('A4'), note('D5'), note('E5'), note('A5'))):
        bend = curve([(0, 0.84 if up else 1), (0.6, 1), (1, 1 if up else 0.62)], n)
        x += np.sin(2 * np.pi * np.cumsum(f * bend * (1 + 0.003 * wander(n, 6))) / SR) * (0.6 + 0.4 * wander(n, 7)) / (k + 1.5)
    return x


def portalOpen(i):
    d = 2.0
    n = int(d * SR)
    return hall(mix(2.2, (0, 0.55, shimmer(d, True) * curve([(0, 0), (0.45, 1), (1, 0)], n)), (0, 0.7, air(d, [(0, 220), (0.5, 1500), (1, 3200)], 1.5, [(0, 0), (0.45, 1), (1, 0)])), (0.05, 0.7, thud(1.4, 60, 48, 1.2, 0.2))), 2.4, 0.5)


def portalEnter(i):
    d = 1.3
    n = int(d * SR)
    return hall(mix(1.6, (0, 0.6, shimmer(d, False) * curve([(0, 0), (0.1, 1), (1, 0)], n)), (0, 1.0, air(d, [(0, 500), (0.45, 3400), (1, 240)], 1.4, [(0, 0), (0.4, 1), (1, 0)])), (0.5, 0.9, thud(0.9, 130, 38, 0.7, 0.08))), 2.2, 0.45)


def tide(i):
    d = 3.6
    n = int(d * SR)
    return np.stack([mix(d, (0, 1.2, air(d, [(0, 260), (0.45, 700), (0.7, 1500), (1, 600)], 2.3, [(0, 0), (0.45, 1), (0.7, 0.8), (1, 0)])), (0, 0.9, lowpass(air(d, 95, 1.6), 300) * curve([(0, 0), (0.4, 1), (1, 0)], n))) for _ in range(2)])


# --- background of each map: long stereo loops ---

LOOP = 26.0


def loop(render):
    """Renders a little too much and folds the end over the start, so the loop has no seam."""
    x = render(LOOP + 3)
    n, f = int(LOOP * SR), 3 * SR
    fade = np.sin(np.linspace(0, np.pi / 2, f))
    x[:, :f] = x[:, :f] * fade + x[:, n:n + f] * fade[::-1]
    return x[:, :n]


def pan(x, p):
    return np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)])


def scatter_in(x, sounds):
    for at, g, p, s in sounds:
        i = int(at * SR)
        y = pan(s, p) * g if s.ndim == 1 else s * g
        m = min(y.shape[1], x.shape[1] - i)
        x[:, i:i + m] += y[:, :m]
    return x


def bell_bird(f):
    """An invented forest bird: two or three clear bell notes and a soft click."""
    seq = [(0, f), (0.19, f * u(1.1, 1.35)), (0.42, f * u(0.75, 0.95))][: int(R.integers(2, 4))]
    notes = [(t, 0.6, struck(0.7, [g, g * 2.01], [0.5, 0.2], [1, 0.12], 0.001) * np.clip(np.arange(int(0.7 * SR)) / (0.02 * SR), 0, 1)) for t, g in seq]
    return hall(mix(1.3, *notes, (0.62, 0.12, struck(0.05, [2600, 5200], [0.02, 0.01], [1, 0.6], 0.02, 0.5))), 2.4, 0.75, 3800)


def amb_bush(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([air(d, 520 * 2 ** (0.35 * wander(4000, d / 30000)), 2.6) * (0.42 + 0.22 * wander(n, 0.22)) + highpass(air(d, 4200, 1.6), 1500) * np.clip(0.10 + 0.16 * wander(n, 0.3), 0, 1) for _ in range(2)])
        t = np.arange(n) / SR
        for f, rate, p, g in ((4350, 13.5, -0.7, 0.030), (4720, 11.2, 0.6, 0.024), (3890, 17.1, 0.1, 0.014)):  # crickets
            chirp = np.clip(np.sin(2 * np.pi * rate * t), 0, 1) ** 2 * np.clip(wander(n, 0.35) * 2 + 0.6, 0, 1)
            x += pan(np.sin(2 * np.pi * f * t) * chirp, p) * g
        s = [(u(1, d - 4), u(0.2, 0.42), u(-0.9, 0.9), bell_bird(u(1050, 2000))) for _ in range(6)]
        s += [(u(0.5, d - 3), u(0.06, 0.14), u(-1, 1), hall(struck(0.25, [u(900, 1700), u(2000, 3000)], [0.09, 0.04], [1, 0.3], 0.01), 1.2, 0.6)) for _ in range(9)]  # drips
        s += [(u(2, d - 3), 0.3, u(-0.6, 0.6), hall(lowpass(voice([(0, 330), (0.5, 390), (1, 340)], [(420, 200, 1)], 0.3, [(0, 0), (0.3, 1), (1, 0)], 0.1, 0, 0.01, 2.2), 900), 2.6, 0.8, 1500)) for _ in range(3)]  # an owl, far off
        return scatter_in(x, s)
    return loop(r)


def amb_winter(_=0):
    def r(d):
        n = int(d * SR)
        ch = []
        for k in range(2):
            gust = np.clip(0.5 + 0.45 * wander(n, 0.16, 31), 0.08, 1.1)
            howl = air(d, 430 * 2 ** (0.75 * wander(6000, d / 25000, 5 + k)), 0.32) * gust ** 2 * 0.55
            ch.append(air(d, 300 * 2 ** (0.4 * wander(6000, d / 25000, 9)), 2.2) * gust * 0.75 + howl + highpass(air(d, 5200, 1.4), 2500) * gust ** 2 * 0.16)
        x = np.stack(ch)
        s = [(u(1, d - 4), u(0.08, 0.18), u(-0.9, 0.9), hall(struck(0.6, [u(150, 260), u(420, 700), u(1100, 1900)], [0.4, 0.2, 0.08], [1, 0.6, 0.3], 0.02, 0.2), 2.8, 0.8, 2500)) for _ in range(4)]  # ice shifting
        return scatter_in(x, s)
    return loop(r)


def amb_coast(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([air(d, 380, 2.4) * (0.24 + 0.08 * wander(n, 0.3)) for _ in range(2)])
        at = 0.0
        while at < d - 0.5:
            L = u(5.0, 6.8)
            g = u(0.65, 1.0)
            p = u(-0.45, 0.45)
            for c in range(2):
                w = air(L, [(0, 240), (0.32, 620), (0.45, 1500), (1, 2600)], [(0, 1.8), (0.45, 2.6), (1, 1.4)], [(0, 0), (0.3, 0.55), (0.42, 1), (0.6, 0.45), (1, 0)])
                i = int(at * SR)
                m = min(len(w), n - i)
                x[c, i:i + m] += w[:m] * g * (1 + (p if c else -p)) * 0.8
            at += L * u(0.55, 0.75)
        gull = lambda: hall(mix(1.1, *[(0.27 * k, 0.5, voice([(0, 1150), (0.25, 1650), (1, 980)], [(1700, 500, 1), (3300, 800, 0.5)], 0.24, [(0, 0), (0.15, 1), (1, 0)], 0.12, 0.35, 0.02)) for k in range(int(R.integers(2, 4)))]), 1.8, 0.7, 3500)
        return scatter_in(x, [(u(1, d - 4), u(0.14, 0.28), u(-0.95, 0.95), gull()) for _ in range(5)])
    return loop(r)


def amb_autumn(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([air(d, 460 * 2 ** (0.4 * wander(4000, d / 30000)), 2.2) * (0.34 + 0.2 * wander(n, 0.2)) + air(d, 3600, 1.7) * np.clip(0.08 + 0.2 * wander(n, 0.35), 0, 1) for _ in range(2)])
        s = [(u(0.5, d - 2), u(0.10, 0.25), u(-1, 1), crackle(0.9, 34, 2000, 6500, 0.1, 0.6, 0.45)) for _ in range(9)]  # leaves blowing about
        s += [(u(1, d - 4), u(0.16, 0.3), u(-0.9, 0.9), bell_bird(u(900, 1500))) for _ in range(3)]
        s += [(u(2, d - 5), 0.2, u(-0.8, 0.8), hall(lowpass(roar_stag(0), 700), 3.0, 0.9, 1300))]  # another stag, far off
        s += [(u(0.5, d - 3), u(0.10, 0.2), u(-1, 1), hall(struck(0.2, [u(260, 420), u(700, 1000)], [0.08, 0.04], [1, 0.4], 0.02, 0.5), 1.2, 0.5)) for _ in range(6)]  # nuts dropping
        return scatter_in(x, s)
    return loop(r)


def amb_caves(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([lowpass(air(d, 150 * 2 ** (0.3 * wander(4000, d / 30000)), 1.6), 600) * (0.5 + 0.2 * wander(n, 0.15)) for _ in range(2)])
        t = np.arange(n) / SR
        for f, p, g in ((note('D4'), -0.6, 0.020), (note('A4'), 0.5, 0.016), (note('E5'), 0.0, 0.010)):  # the glow-worms' hum, more felt than heard
            x += pan(np.sin(2 * np.pi * f * t + 2 * wander(n, 0.5)) * np.clip(wander(n, 0.18) + 0.3, 0, 1), p) * g
        def drip():
            f = u(900, 2100)
            m = int(0.12 * SR)
            return hall(np.sin(2 * np.pi * np.cumsum(curve([(0, f * 0.8), (0.3, f), (1, f * 1.5)], m)) / SR) * env(m, 0.002, 0.07), 3.4, 0.85, 4200)
        s = [(u(0.3, d - 4), u(0.12, 0.42), u(-1, 1), drip()) for _ in range(24)]
        s += [(u(2, d - 5), u(0.1, 0.2), u(-0.9, 0.9), hall(struck(0.2, [u(700, 1300), u(1900, 2600)], [0.05, 0.03], [1, 0.5], 0.03, 0.5), 3.4, 0.9, 2600)) for _ in range(4)]
        return scatter_in(x, s)
    return loop(r)


def amb_volcano(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([lowpass(air(d, 58, 1.7), 220) * (0.95 + 0.5 * wander(n, 0.3)) + air(d, 640, 2.2) * (0.16 + 0.08 * wander(n, 0.25)) + air(d, 3000, 1.5) * np.clip(0.03 + 0.08 * wander(n, 0.4), 0, 1) for _ in range(2)])
        s = [(u(0.3, d - 3), u(0.2, 0.45), u(-1, 1), lowpass(thud(0.2, u(110, 180), u(230, 400), 0.12, 0.06), 1200)) for _ in range(34)]  # lava, blowing bubbles
        s += [(u(0.3, d - 3), u(0.10, 0.25), u(-1, 1), crackle(0.8, 16, 1400, 4800, 0.1, 0.6)) for _ in range(9)]
        s += [(u(1, d - 6), 0.45, 0, rumble(0)) for _ in range(2)]
        return scatter_in(x, s)
    return loop(r)


def amb_geysers(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([air(d, 2600, 1.7) * np.clip(0.05 + 0.07 * wander(n, 0.35), 0.01, 1) + lowpass(air(d, 130, 1.7), 420) * (0.4 + 0.15 * wander(n, 0.3)) for _ in range(2)])
        s = [(u(0.3, d - 3), u(0.12, 0.4), u(-1, 1), lowpass(bubbles(0.6, 4, 110, 300), 1500)) for _ in range(46)]  # mud pools
        for _ in range(4):  # a vent sighing, far off
            m = int(2.6 * SR)
            s.append((u(0.5, d - 5), u(0.05, 0.1), u(-0.9, 0.9), hall(air(2.6, [(0, 1500), (0.4, 2700), (1, 1700)], 1.6) * curve([(0, 0), (0.35, 1), (1, 0)], m), 1.4, 0.5, 3000)))
        return scatter_in(x, s)
    return loop(r)


def amb_fiord(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([air(d, 3400, 2.2) * (0.34 + 0.08 * wander(n, 0.4)) + lowpass(air(d, 420, 2.0), 1200) * (0.35 + 0.1 * wander(n, 0.2)) + air(d, 380 * 2 ** (0.5 * wander(4000, d / 30000 * 6)), 0.9) * np.clip(0.18 + 0.3 * wander(n, 0.25), 0, 1) for _ in range(2)])  # rain, waterfalls, wind
        s = [(u(0.2, d - 1), u(0.03, 0.10), u(-1, 1), thud(0.05, u(800, 1500), u(1500, 2800), 0.03, 0.02)) for _ in range(120)]
        for g in (0.5, 0.35, 0.42):  # thunder behind the mountains
            m = int(3.6 * SR)
            s.append((u(0.5, d - 6), g, u(-0.8, 0.8), hall(lowpass(air(3.6, [(0, 120), (1, 60)], 2.0), 260) * curve([(0, 0), (0.12, 1), (0.3, 0.5), (0.45, 0.8), (1, 0)], m), 2.4, 0.5, 900)))
        return scatter_in(x, s)
    return loop(r)


def amb_swamp(_=0):
    def frog(f, k):
        """An invented frog: a few creaks on one low note."""
        return hall(mix(0.16 * k + 0.4, *[(0.16 * j, 0.7, voice([(0, f), (0.5, f * 1.12), (1, f * 0.9)], [(f * 5, 260, 1), (f * 12, 600, 0.45)], 0.12, [(0, 0), (0.2, 1), (1, 0)], 0.08, 0.9, 0.02)) for j in range(k)]), 1.4, 0.45, 2600)

    def r(d):
        n = int(d * SR)
        t = np.arange(n) / SR
        x = np.stack([lowpass(air(d, 260, 2.0), 700) * (0.25 + 0.1 * wander(n, 0.2)) + air(d, 5600 + 500 * c, 0.35) * (0.10 + 0.05 * np.sin(2 * np.pi * (21 + c) * t)) * np.clip(0.6 + 0.5 * wander(n, 0.3), 0, 1) for c in range(2)])  # still air, insects
        s = [(u(0.2, d - 3), u(0.08, 0.3), u(-1, 1), lowpass(bubbles(0.5, 3, 130, 380), 1700)) for _ in range(34)]
        for f in (96, 132, 171):
            at = u(0.3, 2.5)
            p = u(-0.9, 0.9)
            while at < d - 3:
                s.append((at, u(0.10, 0.2), p, frog(f * u(0.98, 1.02), int(R.integers(2, 5)))))
                at += u(2.6, 6.0)
        return scatter_in(x, s)
    return loop(r)


def amb_desert(_=0):
    def r(d):
        n = int(d * SR)
        x = np.stack([air(d, 460 * 2 ** (0.6 * wander(4000, d / 30000 * 6)), 1.0) * np.clip(0.28 + 0.3 * wander(n, 0.2), 0, 1) + highpass(air(d, 4800, 1.5), 2200) * np.clip(0.05 + 0.14 * wander(n, 0.35), 0, 1) for _ in range(2)])  # wind over the dunes, sand running
        s = [(u(0.5, d - 3), u(0.05, 0.13), u(-1, 1), crackle(0.9, 12, 2600, 6000, 0.1, 0.5)) for _ in range(10)]
        for _ in range(3):  # a loose board of the wreck, creaking
            s.append((u(0.5, d - 5), u(0.05, 0.09), u(-0.9, 0.9), hall(voice([(0, 70), (0.5, 130), (1, 85)], [(620, 160, 1), (1500, 300, 0.6)], 1.1, [(0, 0), (0.2, 1), (0.7, 0.6), (1, 0)], 0.05, 1.0, 0.02), 1.0, 0.4, 2500)))
        return scatter_in(x, s)
    return loop(r)


# name -> (maker, variants, loudness: average level of the loudest 50 ms, dBFS)
SOUNDS = {
    'fern': (fern, 5, -21), 'frost': (frost, 4, -21), 'paua': (paua, 4, -21), 'scatter': (scatter, 4, -13), 'mortarLaunch': (mortarLaunch, 2, -16), 'boom': (boom, 3, -9),
    'hit': (hit, 5, -20), 'tink': (tink, 4, -21), 'throw': (throw, 3, -21),
    'leafShot': (leafShot, 4, -20), 'glowShot': (glowShot, 4, -21), 'emberShot': (emberShot, 4, -18), 'mudShot': (mudShot, 4, -19), 'waveShot': (waveShot, 4, -18), 'echoShot': (echoShot, 4, -19), 'lantern': (lantern, 1, -18), 'webShot': (webShot, 3, -19),
    'dartShot': (dartShot, 4, -21), 'whipShot': (whipShot, 4, -17), 'cactusShot': (cactusShot, 4, -19), 'sandShot': (sandShot, 3, -15), 'spitShot': (spitShot, 3, -20), 'spores': (spores, 2, -18), 'vortex': (vortex, 1, -16),
    'flameShot': (flameShot, 5, -23), 'steamShot': (steamShot, 3, -16), 'sparkShot': (sparkShot, 4, -20), 'fireSpit': (fireSpit, 4, -24), 'fireBreath': (fireBreath, 2, -16), 'zap': (zap, 3, -18), 'shock': (shock, 2, -15), 'fuse': (fuse, 1, -17), 'buoy': (buoy, 1, -17),
    'step-bush': (step_bush, 6, -29), 'step-winter': (step_winter, 6, -27), 'step-coast': (step_coast, 6, -29), 'step-autumn': (step_autumn, 6, -28), 'step-caves': (step_caves, 6, -29), 'step-volcano': (step_volcano, 6, -28), 'step-geysers': (step_geysers, 6, -29), 'step-fiord': (step_fiord, 6, -28), 'step-swamp': (step_swamp, 6, -28), 'step-desert': (step_desert, 6, -29),
    'blowerShot': (blowerShot, 4, -23), 'whirlShot': (whirlShot, 3, -17), 'hive': (hive, 1, -16), 'inflate': (inflate, 2, -15), 'rollSnow': (rollSnow, 2, -16), 'snowBurst': (snowBurst, 3, -14), 'freeze': (freeze, 2, -15), 'thaw': (thaw, 2, -17),
    'rustle': (rustle, 2, -18), 'leaves': (leaves, 3, -17), 'gust': (gust, 1, -15), 'rockfall': (rockfall, 3, -13), 'crumble': (crumble, 2, -20), 'lava': (lava, 2, -17), 'rumble': (rumble, 1, -15), 'thunk': (thunk, 2, -11),
    'bubble': (bubble, 2, -22), 'geyser': (geyser, 3, -15), 'thunder': (thunder, 3, -11), 'plop': (plop, 4, -19), 'boing': (boing, 2, -17), 'splash': (splash, 3, -13),
    'whoosh': (whoosh, 2, -15), 'snap': (snap, 2, -12), 'snakeStrike': (snakeStrike, 3, -16), 'sandBurst': (sandBurst, 2, -14), 'sting': (sting, 2, -14), 'squelch': (squelch, 3, -19), 'storm': (storm, 1, -17),
    'acidPuff': (acidPuff, 3, -16), 'ribbit': (ribbit, 4, -22), 'tongue': (tongue, 2, -16), 'flop': (flop, 2, -14), 'slide': (slide, 2, -18),
    'clack': (clack, 3, -17), 'squirt': (squirt, 3, -17), 'fizz': (fizz, 2, -20), 'buzz': (buzz, 4, -25),
    'dash': (dash, 3, -18), 'kiwiHurt': (kiwiHurt, 4, -17), 'kiwiCall': (kiwiCall, 1, -11),
    'die-rat': (die_rat, 4, -18), 'die-stoat': (die_stoat, 3, -18), 'die-cat': (die_cat, 3, -17), 'die-possum': (die_possum, 3, -17), 'die-dog': (die_dog, 3, -16), 'die-hedgehog': (die_hedgehog, 3, -17), 'die-skitter': (die_skitter, 4, -20), 'die-spider': (die_spider, 3, -17), 'die-centipede': (die_centipede, 4, -18),
    'die-leech': (die_leech, 4, -20), 'die-lizard': (die_lizard, 3, -16), 'die-basilisk': (die_basilisk, 3, -18), 'die-snake': (die_snake, 3, -18), 'die-scorpion': (die_scorpion, 3, -16),
    'die-salamander': (die_salamander, 3, -17), 'die-beetle': (die_beetle, 3, -17), 'die-toad': (die_toad, 3, -15), 'die-frog': (die_frog, 4, -20), 'die-eel': (die_eel, 3, -17), 'die-otter': (die_otter, 3, -18),
    'die-hare': (die_hare, 3, -18), 'die-tahr': (die_tahr, 3, -16), 'die-crab': (die_crab, 3, -17), 'die-octopus': (die_octopus, 3, -17), 'die-jellyfish': (die_jellyfish, 4, -20), 'die-wasp': (die_wasp, 4, -21), 'die-weasel': (die_weasel, 3, -18),
    'warn-hare': (warn_hare, 2, -17), 'warn-tahr': (warn_tahr, 2, -17), 'warn-crab': (warn_crab, 2, -18), 'warn-octopus': (warn_octopus, 2, -17), 'warn-wasp': (warn_wasp, 2, -22), 'warn-weasel': (warn_weasel, 2, -19),
    'warn-salamander': (warn_salamander, 2, -18), 'warn-beetle': (warn_beetle, 2, -18), 'warn-toad': (warn_toad, 2, -15), 'warn-eel': (warn_eel, 2, -18), 'warn-otter': (warn_otter, 2, -19),
    'warn-dog': (warn_dog, 2, -17), 'warn-cat': (warn_cat, 2, -19), 'warn-possum': (warn_possum, 2, -21), 'warn-spider': (warn_spider, 2, -17), 'warn-centipede': (warn_centipede, 2, -17), 'warn-lizard': (warn_lizard, 2, -17), 'warn-basilisk': (warn_basilisk, 2, -19), 'warn-rattler': (warn_rattler, 2, -16), 'warn-scorpion': (warn_scorpion, 2, -17),
    'roar-boar': (roar_boar, 2, -12), 'roar-matriarch': (roar_matriarch, 2, -13), 'roar-bighog': (roar_bighog, 2, -12), 'roar-stag': (roar_stag, 2, -12), 'roar-whitepossum': (roar_whitepossum, 2, -13), 'roar-goat': (roar_goat, 2, -12), 'roar-ferret': (roar_ferret, 2, -13), 'roar-wallaby': (roar_wallaby, 2, -12), 'roar-croc': (roar_croc, 2, -11), 'roar-cobra': (roar_cobra, 2, -12),
    'roll': (roll, 1, -14), 'stomp': (stomp, 2, -9), 'erupt': (erupt, 1, -9), 'burrow': (burrow, 1, -16),
    'bossIntro': (bossIntro, 1, -12), 'waveStart': (waveStart, 1, -15), 'waveClear': (waveClear, 1, -16), 'bossDie': (bossDie, 1, -10), 'gameOver': (gameOver, 1, -14), 'victory': (victory, 1, -12),
    'click': (click, 2, -22), 'pickup': (pickup, 1, -17), 'callReady': (callReady, 1, -18), 'powerUp': (powerUp, 1, -15), 'powerDown': (powerDown, 1, -18),
    'portalOpen': (portalOpen, 1, -15), 'portalEnter': (portalEnter, 1, -13), 'tide': (tide, 1, -15),
    'amb-bush': (amb_bush, 1, -27), 'amb-winter': (amb_winter, 1, -25), 'amb-coast': (amb_coast, 1, -25),
    'amb-autumn': (amb_autumn, 1, -27), 'amb-caves': (amb_caves, 1, -28), 'amb-volcano': (amb_volcano, 1, -23), 'amb-geysers': (amb_geysers, 1, -26), 'amb-fiord': (amb_fiord, 1, -25), 'amb-swamp': (amb_swamp, 1, -27), 'amb-desert': (amb_desert, 1, -27),
}


def loudest(x):
    m = np.atleast_2d(x)
    w = int(0.05 * SR)
    p = np.convolve(np.mean(m ** 2, 0), np.ones(w) / w, 'same')
    return 10 * np.log10(p.max() + 1e-12)


def finish(x, db, ambience):
    x = np.atleast_2d(x)
    x = np.stack([highpass(c, 28) if not ambience else c for c in x])
    if not ambience:  # trim the silent tail, fade the last bit out
        a = np.abs(x).max(0)
        end = min(x.shape[1], int(np.nonzero(a > a.max() * 0.0016)[0][-1]) + 400)
        x = x[:, :end]
        f = min(end // 3, int(0.02 * SR))
        x[:, -f:] *= np.linspace(1, 0, f)
    x = x * 10 ** ((db - loudest(x)) / 20)
    peak = np.abs(x).max()
    return np.tanh(x / 0.89 * 1.0) * 0.89 if peak > 0.89 else x  # soft ceiling


def save(name, x):
    os.makedirs(OUT, exist_ok=True)
    tmp = f'/tmp/kiwi-{name}.wav'
    with wave.open(tmp, 'wb') as f:
        f.setnchannels(x.shape[0])
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes((np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes())
    rate = '112k' if name.startswith('amb-') else '128k' if x.shape[0] == 2 else '80k'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', rate, os.path.join(OUT, f'{name}.mp3')], check=True)
    os.remove(tmp)


if __name__ == '__main__':
    import zlib
    for name in sys.argv[1:] or SOUNDS:
        make, count, db = SOUNDS[name]
        for i in range(count):
            S.rng.bit_generator.state = np.random.default_rng(zlib.crc32(f'{name}{i}'.encode())).bit_generator.state  # the same sound every time
            x = finish(make(i), db, name.startswith('amb-'))
            save(name if count == 1 else f'{name}-{i + 1}', x)
        print(name, count, f'{x.shape[1] / SR:.2f} s', 'stereo' if x.shape[0] == 2 else 'mono', f'peak {np.abs(x).max():.2f}', flush=True)
    with open(os.path.join(OUT, '../../src/audio/library.ts'), 'w') as f:
        f.write('/** How many versions of each sound there are in public/audio. Written by tools/audio/make.py. */\nexport const LIBRARY = ')
        f.write(json.dumps({k: v[1] for k, v in SOUNDS.items()}, indent=2).replace('"', "'").replace('\n}', ',\n}') + ' as const;\n')
