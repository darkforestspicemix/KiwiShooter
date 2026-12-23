"""Building blocks for the game's sounds: shaped noise, struck objects, animal voices, instruments, rooms."""
import numpy as np
from scipy.signal import fftconvolve, istft, stft

SR = 44100
rng = np.random.default_rng(7)


def T(dur):
    return np.arange(int(dur * SR)) / SR


def curve(points, n):
    """Smooth line through (time 0..1, value) points."""
    t = np.linspace(0, 1, n)
    x, y = zip(*points)
    return np.interp(t, x, y)


def env(n, attack, decay, hold=0.0):
    """Fast attack, hold, exponential decay; times in seconds, decay = time to fall by 60 dB."""
    t = np.arange(n) / SR
    e = np.exp(-6.9 * np.maximum(0, t - attack - hold) / decay)
    return e * np.clip(t / max(attack, 1e-4), 0, 1) ** 0.7


def wander(n, hz, seed=None):
    """Slow random movement around 0, about -1..1."""
    r = np.random.default_rng(seed) if seed is not None else rng
    k = max(4, int(n / SR * hz) + 4)
    pts = r.normal(0, 0.5, k)
    x = np.linspace(0, k - 1, n)
    i = np.clip(x.astype(int), 0, k - 2)
    f = x - i
    f = f * f * (3 - 2 * f)
    return pts[i] * (1 - f) + pts[i + 1] * f


def air(dur, centre, width, level=None, tilt=0.0):
    """Noise through a band whose centre (Hz) and width (octaves) move over time: whooshes, breath, wind, surf."""
    n = int(dur * SR)
    f, t, Z = stft(rng.normal(0, 1, n), SR, nperseg=1024, noverlap=768)
    m = Z.shape[1]
    c = curve(centre, m) if isinstance(centre, list) else np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(centre)), centre) if np.ndim(centre) else np.full(m, centre)
    w = curve(width, m) if isinstance(width, list) else np.full(m, width)
    lf = np.log2(np.maximum(f, 20))[:, None]
    G = np.exp(-0.5 * ((lf - np.log2(c)[None]) / (w[None] / 2)) ** 2) * 2 ** (tilt * (lf - np.log2(c)[None]))
    _, x = istft(Z * G, SR, nperseg=1024, noverlap=768)
    x = np.pad(x, (0, max(0, n - len(x))))[:n]
    x /= np.sqrt(np.mean(x ** 2)) * 4 + 1e-9
    if level is not None:
        x *= curve(level, n) if isinstance(level, list) else level
    return x


def struck(dur, freqs, decays, amps, spread=0.004, click=0.0):
    """A struck solid: its resonances ringing down. Slightly detuned every time, so no two hits are the same."""
    t = T(dur)
    x = np.zeros(len(t))
    for f, d, a in zip(freqs, decays, amps):
        f = f * (1 + rng.normal(0, spread))
        if f < SR * 0.45:
            x += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 0.6)) * np.exp(-6.9 * t / d)
    x *= np.clip(t / 0.0007, 0, 1)
    if click:
        x += click * air(dur, 3500, 2.5) * env(len(t), 0.0005, 0.012)
    return x


def thud(dur, f0, f1, decay, drop=0.05):
    """A low body hit: a sine that falls quickly in pitch."""
    t = T(dur)
    f = f1 + (f0 - f1) * np.exp(-t / drop)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.002, decay)


def voice(f0, formants, dur, level, breath=0.15, rough=0.0, jitter=0.01, tilt=1.0, top=11000):
    """An animal voice: harmonics of a moving pitch, shaped by the resonances of a throat (Hz, bandwidth, gain)."""
    n = int(dur * SR)
    f = curve(f0, n) * (1 + jitter * wander(n, 45) + jitter * 0.6 * wander(n, 9))
    ph = 2 * np.pi * np.cumsum(f) / SR
    fm = [(curve(c, n) if isinstance(c, list) else np.full(n, float(c)), bw, g) for c, bw, g in formants]
    x = np.zeros(n)
    k = 1
    while k * f.min() < top and k < 90:
        fk = k * f
        g = sum(a / (1 + ((fk - c) / bw) ** 2) for c, bw, a in fm) + 0.02
        x += np.sin(k * ph + 0.7 * k * k) * g * k ** -tilt * (fk < top)
        k += 1
    if rough:  # vocal folds beating unevenly: growls and snarls
        x *= 1 + rough * np.sign(np.sin(ph / 2)) * 0.6 + rough * wander(n, 90)
    x /= np.sqrt(np.mean(x ** 2)) * 4 + 1e-9
    b = sum(air(dur, [(0, c[0]), (0.5, c[n // 2]), (1, c[-1])], 0.8) * a for c, _, a in fm)
    b /= np.sqrt(np.mean(b ** 2)) * 4 + 1e-9
    return (x * (1 - breath) + b * breath) * curve(level, n)


def drive(x, k):
    return np.tanh(x * k) / np.tanh(k)


def lowpass(x, hz, order=2):
    X = np.fft.rfft(x, 2 * len(x))
    f = np.fft.rfftfreq(2 * len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / hz) ** (2 * order)) ** 0.5)[: len(x)]


def highpass(x, hz, order=2):
    X = np.fft.rfft(x, 2 * len(x))
    f = np.fft.rfftfreq(2 * len(x), 1 / SR)
    r = (f / hz) ** order
    return np.fft.irfft(X * r / np.sqrt(1 + r * r))[: len(x)]


def mix(dur, *parts):
    """Lays (time, gain, sound) parts on one track."""
    out = np.zeros(int(dur * SR))
    for at, g, x in parts:
        i = int(at * SR)
        m = min(len(x), len(out) - i)
        if m > 0:
            out[i:i + m] += g * x[:m]
    return out


def hall(x, secs=1.8, wet=0.35, dark=4500, pre=0.018):
    """A soft room around a sound. Stereo in, stereo out; mono becomes stereo."""
    x = np.stack([x, x]) if x.ndim == 1 else x
    n = int(secs * SR)
    out = []
    for ch in x:
        ir = rng.normal(0, 1, n) * np.exp(-6.9 * np.arange(n) / n) * np.clip(np.arange(n) / (0.03 * SR), 0, 1)
        ir = np.concatenate([np.zeros(int(pre * SR)), lowpass(ir, dark, 1)])
        ir /= np.sqrt(np.sum(ir ** 2))
        dry = np.pad(ch, (0, len(ir) - 1))
        out.append(dry * (1 - wet * 0.4) + fftconvolve(ch, ir)[: len(dry)] * wet)
    return np.stack(out)


# --- instruments (for the short musical cues) ---

def note(name):
    k = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}[name[0]]
    k += name.count('#') - name.count('b')
    return 440 * 2 ** ((k + 12 * (int(name[-1]) - 4)) / 12)


def marimba(f, vel=1.0):
    d = 1.4 * (220 / f) ** 0.5
    return vel * struck(max(0.5, d), [f, f * 3.93, f * 9.4], [d, d * 0.28, d * 0.1], [1, 0.22 * vel, 0.08 * vel], 0.0008, 0.05)


def kalimba(f, vel=1.0):
    return vel * struck(1.6, [f, f * 2.0, f * 5.4, f * 8.9], [1.5, 0.6, 0.22, 0.1], [1, 0.1, 0.16, 0.05], 0.0006, 0.03)


def drum(vel=1.0, f=62):
    n = 1.5
    body = thud(n, f * 2.3, f, 1.1, 0.035) + struck(n, [f * 1.59, f * 2.14, f * 2.65], [0.5, 0.35, 0.25], [0.35, 0.2, 0.12])
    skin = air(n, [(0, 900), (0.1, 260), (1, 160)], 2.2) * env(int(n * SR), 0.001, 0.09)
    return vel * drive(body + skin * 1.6, 1.3)


def horn(f, dur, vel=1.0):
    n = int((dur + 0.35) * SR)
    t = np.arange(n) / SR
    e = np.clip(t / 0.12, 0, 1) ** 1.5 * np.clip((dur + 0.35 - t) / 0.35, 0, 1)
    v = f * (1 + 0.004 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.3) / 0.4, 0, 1))
    x = np.zeros(n)
    for det in (-0.0025, 0.0025):
        ph = 2 * np.pi * np.cumsum(v * (1 + det)) / SR
        for k in range(1, 16):  # brighter as it swells
            x += np.sin(k * ph) * np.exp(-k * (0.75 - 0.42 * e * vel)) * (0.6 if k == 1 else 1)
    return vel * x * e * 0.5


def strings(f, dur, vel=1.0, attack=0.35):
    n = int((dur + 0.7) * SR)
    t = np.arange(n) / SR
    e = np.clip(t / attack, 0, 1) * np.clip((dur + 0.7 - t) / 0.7, 0, 1)
    x = np.zeros(n)
    for j, det in enumerate((-0.006, -0.002, 0.003, 0.0065)):
        ph = 2 * np.pi * np.cumsum(f * (1 + det + 0.0022 * wander(n, 5, j))) / SR + j
        for k in range(1, 22):
            x += np.sin(k * ph) / k ** 1.25 * np.exp(-((k * f) / 3800) ** 2)
    return vel * x * e * 0.22
