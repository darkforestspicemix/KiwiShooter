/**
 * Sound effects synthesised with the Web Audio API: no audio files to load or license.
 * Silent (never throws) where audio is unavailable, e.g. in tests or before the first click.
 */

type Wave = OscillatorType;
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const MUTE_KEY = 'kiwi-shooter.muted';
const VOLUME = 0.45;

export type SfxName =
  | 'fern'
  | 'scatter'
  | 'mortarLaunch'
  | 'boom'
  | 'hit'
  | 'enemyDie'
  | 'kiwiHurt'
  | 'dash'
  | 'kiwiCall'
  | 'callReady'
  | 'throw'
  | 'stomp'
  | 'squeal'
  | 'waveStart'
  | 'waveClear'
  | 'bossIntro'
  | 'bossDie'
  | 'gameOver'
  | 'click'
  | 'pickup'
  | 'powerUp'
  | 'powerDown'
  | 'portalOpen'
  | 'portalEnter'
  | 'victory'
  | 'tide'
  | 'tink';

/** Minimum gap between two plays of the same sound, so a swarm doesn't become noise. */
const MIN_GAP_MS: Partial<Record<SfxName, number>> = { hit: 35, enemyDie: 40, fern: 45, kiwiHurt: 120, throw: 80, tink: 60 };

interface ToneSpec {
  wave: Wave;
  from: number;
  to?: number;
  dur: number;
  gain: number;
  delay?: number;
}

interface NoiseSpec {
  dur: number;
  gain: number;
  filter: BiquadFilterType;
  freq: number;
  delay?: number;
}

type Recipe = (play: { tone(t: ToneSpec): void; noise(n: NoiseSpec): void }) => void;

const RECIPES: Record<SfxName, Recipe> = {
  fern: ({ tone }) => tone({ wave: 'square', from: 900, to: 620, dur: 0.05, gain: 0.06 }),
  scatter: ({ tone, noise }) => {
    noise({ dur: 0.1, gain: 0.3, filter: 'lowpass', freq: 2600 });
    tone({ wave: 'triangle', from: 220, to: 90, dur: 0.09, gain: 0.15 });
  },
  mortarLaunch: ({ tone }) => tone({ wave: 'sine', from: 260, to: 620, dur: 0.16, gain: 0.2 }),
  boom: ({ tone, noise }) => {
    noise({ dur: 0.4, gain: 0.5, filter: 'lowpass', freq: 900 });
    tone({ wave: 'sine', from: 130, to: 40, dur: 0.35, gain: 0.45 });
  },
  hit: ({ tone }) => tone({ wave: 'triangle', from: 640, to: 320, dur: 0.04, gain: 0.07 }),
  enemyDie: ({ tone }) => tone({ wave: 'square', from: 420, to: 110, dur: 0.13, gain: 0.07 }),
  kiwiHurt: ({ tone, noise }) => {
    tone({ wave: 'sawtooth', from: 340, to: 150, dur: 0.2, gain: 0.16 });
    noise({ dur: 0.08, gain: 0.15, filter: 'bandpass', freq: 1200 });
  },
  dash: ({ noise }) => noise({ dur: 0.14, gain: 0.18, filter: 'highpass', freq: 1800 }),
  // A kiwi's call is a shrill, rising whistle, repeated.
  kiwiCall: ({ tone }) => {
    for (let i = 0; i < 3; i++) tone({ wave: 'sine', from: 1700, to: 2700, dur: 0.13, gain: 0.2, delay: i * 0.16 });
  },
  callReady: ({ tone }) => {
    tone({ wave: 'sine', from: 1046, dur: 0.09, gain: 0.12 });
    tone({ wave: 'sine', from: 1568, dur: 0.14, gain: 0.12, delay: 0.09 });
  },
  throw: ({ tone }) => tone({ wave: 'triangle', from: 520, to: 340, dur: 0.07, gain: 0.08 }),
  stomp: ({ tone, noise }) => {
    tone({ wave: 'sine', from: 95, to: 28, dur: 0.4, gain: 0.6 });
    noise({ dur: 0.25, gain: 0.35, filter: 'lowpass', freq: 420 });
  },
  squeal: ({ tone }) => {
    tone({ wave: 'sawtooth', from: 900, to: 1500, dur: 0.15, gain: 0.1 });
    tone({ wave: 'sawtooth', from: 1500, to: 700, dur: 0.2, gain: 0.1, delay: 0.15 });
  },
  waveStart: ({ tone }) => {
    tone({ wave: 'triangle', from: 523, dur: 0.12, gain: 0.14 });
    tone({ wave: 'triangle', from: 784, dur: 0.18, gain: 0.14, delay: 0.12 });
  },
  waveClear: ({ tone }) => {
    [523, 659, 784, 1046].forEach((f, i) => tone({ wave: 'triangle', from: f, dur: 0.12, gain: 0.13, delay: i * 0.1 }));
  },
  bossIntro: ({ tone, noise }) => {
    tone({ wave: 'sawtooth', from: 110, to: 70, dur: 0.8, gain: 0.18 });
    noise({ dur: 0.6, gain: 0.12, filter: 'lowpass', freq: 300 });
  },
  bossDie: ({ tone, noise }) => {
    noise({ dur: 0.7, gain: 0.5, filter: 'lowpass', freq: 700 });
    tone({ wave: 'sine', from: 160, to: 30, dur: 0.7, gain: 0.5 });
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ wave: 'triangle', from: f, dur: 0.14, gain: 0.12, delay: 0.5 + i * 0.1 }));
  },
  gameOver: ({ tone }) => {
    [392, 330, 262, 196].forEach((f, i) => tone({ wave: 'triangle', from: f, dur: 0.22, gain: 0.14, delay: i * 0.2 }));
  },
  click: ({ tone }) => tone({ wave: 'square', from: 700, dur: 0.03, gain: 0.05 }),
  pickup: ({ tone }) => {
    tone({ wave: 'sine', from: 660, dur: 0.07, gain: 0.14 });
    tone({ wave: 'sine', from: 990, dur: 0.1, gain: 0.14, delay: 0.07 });
  },
  powerUp: ({ tone }) => {
    [392, 523, 659, 784].forEach((f, i) => tone({ wave: 'square', from: f, dur: 0.08, gain: 0.08, delay: i * 0.06 }));
  },
  powerDown: ({ tone }) => tone({ wave: 'triangle', from: 600, to: 200, dur: 0.25, gain: 0.1 }),
  portalOpen: ({ tone }) => {
    tone({ wave: 'sine', from: 220, to: 880, dur: 0.7, gain: 0.15 });
    tone({ wave: 'sine', from: 330, to: 1320, dur: 0.7, gain: 0.08, delay: 0.1 });
  },
  portalEnter: ({ tone, noise }) => {
    tone({ wave: 'sine', from: 880, to: 110, dur: 0.6, gain: 0.18 });
    noise({ dur: 0.5, gain: 0.12, filter: 'bandpass', freq: 900 });
  },
  tide: ({ noise, tone }) => {
    noise({ dur: 1.4, gain: 0.25, filter: 'lowpass', freq: 600 });
    tone({ wave: 'sine', from: 120, to: 90, dur: 1.2, gain: 0.12 });
  },
  tink: ({ tone }) => tone({ wave: 'triangle', from: 1800, to: 1400, dur: 0.05, gain: 0.07 }),
  victory: ({ tone }) => {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone({ wave: 'triangle', from: f, dur: 0.16, gain: 0.14, delay: i * 0.13 }));
  },
};

export function loadMuted(storage: Storage | undefined): boolean {
  try {
    return storage?.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(storage: Storage | undefined, muted: boolean): void {
  try {
    storage?.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* storage blocked: the setting just won't persist */
  }
}

/** Gate that allows an event at most once per `gapMs` per key. Time is passed in, so it can be tested. */
export class RateLimiter {
  private last = new Map<string, number>();

  allow(key: string, now: number, gapMs: number): boolean {
    const prev = this.last.get(key);
    if (prev !== undefined && now - prev < gapMs) return false;
    this.last.set(key, now);
    return true;
  }
}

export class Sfx {
  muted: boolean;
  private ctx?: AudioContext;
  private master?: GainNode;
  private noiseBuffer?: AudioBuffer;
  private limiter = new RateLimiter();

  constructor(private storage: Storage | undefined = safeLocalStorage()) {
    this.muted = loadMuted(storage);
  }

  /** Browsers only allow audio after a user gesture: call this from a click or key press. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : VOLUME;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = undefined; // no audio available
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    saveMuted(this.storage, this.muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : VOLUME;
    return this.muted;
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    const out = this.master;
    if (this.muted || !ctx || !out || ctx.state !== 'running') return;
    if (!this.limiter.allow(name, ctx.currentTime * 1000, MIN_GAP_MS[name] ?? 0)) return;
    const t0 = ctx.currentTime;
    try {
      RECIPES[name]({
        tone: (t) => this.tone(ctx, out, t0, t),
        noise: (n) => this.noise(ctx, out, t0, n),
      });
    } catch {
      /* a failed sound must never break the game */
    }
  }

  private tone(ctx: AudioContext, out: AudioNode, t0: number, t: ToneSpec): void {
    const start = t0 + (t.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = t.wave;
    osc.frequency.setValueAtTime(t.from, start);
    if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), start + t.dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(t.gain, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
    osc.connect(g).connect(out);
    osc.start(start);
    osc.stop(start + t.dur + 0.02);
  }

  private noise(ctx: AudioContext, out: AudioNode, t0: number, n: NoiseSpec): void {
    const start = t0 + (n.delay ?? 0);
    if (!this.noiseBuffer) {
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = n.filter;
    filter.frequency.value = n.freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(n.gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
    src.connect(filter).connect(g).connect(out);
    src.start(start);
    src.stop(start + n.dur + 0.02);
  }
}

function safeLocalStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** One shared instance for every scene. */
export const sfx = new Sfx();
