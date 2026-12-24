import type { Biome } from '../config/chapters';
import { LIBRARY } from './library';
import { pickVersion, place } from './space';

/**
 * Plays the sounds in public/audio (made by tools/audio) in the space around the kiwi: each comes from where it
 * happens, loses its highs with distance, and echoes the way the map does. Best on headphones.
 * Silent (never throws) where audio is unavailable, e.g. in tests or before the first click.
 */

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;
type Clip = keyof typeof LIBRARY;
export type SfxName = Exclude<Clip, `amb-${string}`>;

const MUTE_KEY = 'kiwi-shooter.muted';
const VOLUME = 0.95;
const MAX_VOICES = 30;

/** Minimum gap between two plays of the same sound, so a swarm doesn't become noise. */
const MIN_GAP_MS: Partial<Record<SfxName, number>> = {
  hit: 45, fern: 45, frost: 45, kiwiHurt: 120, throw: 70, tink: 60, boom: 60, 'warn-cat': 250, 'warn-dog': 300, 'warn-possum': 250,
  'die-rat': 40, 'die-skitter': 40, 'die-centipede': 50, 'warn-spider': 250, 'warn-centipede': 300, webShot: 70, echoShot: 60, 'die-stoat': 40, 'roar-boar': 1800, 'roar-matriarch': 1800, 'roar-bighog': 1800, 'roar-stag': 1800, 'roar-whitepossum': 1800, 'roar-goat': 1800, 'roar-ferret': 1800, 'roar-wallaby': 1800, 'roar-croc': 1800, 'roar-cobra': 1800,
  dartShot: 45, whipShot: 90, cactusShot: 60, sandShot: 100, spitShot: 60, squelch: 90, 'die-leech': 40, 'warn-lizard': 300, 'warn-basilisk': 250, 'warn-rattler': 350, 'warn-scorpion': 300, whoosh: 120, sandBurst: 120, storm: 3000,
  flameShot: 80, fireSpit: 80, sparkShot: 45, steamShot: 90, zap: 90, shock: 200, ribbit: 130, fuse: 150, acidPuff: 90, slide: 120, 'die-frog': 40, 'warn-salamander': 300, 'warn-beetle': 250, 'warn-toad': 300, 'warn-eel': 300, 'warn-otter': 250,
  blowerShot: 60, whirlShot: 90, clack: 120, squirt: 120, fizz: 200, buzz: 140, rollSnow: 200, snowBurst: 90, inflate: 150, freeze: 80, thaw: 80, 'die-jellyfish': 40, 'die-wasp': 40, 'warn-hare': 300, 'warn-tahr': 300, 'warn-crab': 300, 'warn-octopus': 300, 'warn-wasp': 200, 'warn-weasel': 300,
  leafShot: 45, glowShot: 45, emberShot: 45, rockfall: 70, leaves: 90, lava: 400, mudShot: 45, waveShot: 45, bubble: 250, geyser: 120, thunder: 90, plop: 60, splash: 120,
};

/** Tunes and signals keep their pitch; everything else varies a little each time. */
const FIXED_PITCH = new Set<SfxName>([
  'waveStart', 'waveClear', 'bossIntro', 'bossDie', 'gameOver', 'victory', 'pickup', 'callReady', 'powerUp', 'powerDown', 'portalOpen', 'portalEnter', 'click',
]);

/** Each map's echo: length (s), how dark it is (Hz), its level, and separate echoes [delay s, level]. */
const ROOMS: Record<Biome, { secs: number; dark: number; level: number; echoes: [number, number][] }> = {
  bush: { secs: 1.1, dark: 2600, level: 0.55, echoes: [[0.021, 0.5], [0.037, 0.4], [0.058, 0.3]] }, // close trunks and soft leaves
  winter: { secs: 2.6, dark: 3400, level: 0.6, echoes: [[0.29, 0.5], [0.52, 0.35], [0.83, 0.22]] }, // off the mountainsides
  coast: { secs: 0.7, dark: 4200, level: 0.3, echoes: [[0.09, 0.2]] }, // open sky
  autumn: { secs: 1.0, dark: 3000, level: 0.5, echoes: [[0.026, 0.4], [0.049, 0.3]] }, // tall trunks, bare branches
  caves: { secs: 4.2, dark: 3000, level: 0.95, echoes: [[0.11, 0.6], [0.23, 0.5], [0.37, 0.4], [0.61, 0.25]] }, // stone all round
  volcano: { secs: 1.5, dark: 1900, level: 0.45, echoes: [[0.17, 0.35], [0.34, 0.2]] }, // the crater's walls, dulled by ash
  geysers: { secs: 0.9, dark: 2200, level: 0.35, echoes: [[0.13, 0.2]] }, // open ground, muffled by steam
  fiord: { secs: 3.0, dark: 2800, level: 0.6, echoes: [[0.21, 0.5], [0.39, 0.4], [0.66, 0.25]] }, // rock walls a mile high
  swamp: { secs: 1.2, dark: 1700, level: 0.4, echoes: [[0.033, 0.35], [0.071, 0.25]] }, // thick air, and moss on everything
  desert: { secs: 0.8, dark: 3800, level: 0.28, echoes: [[0.31, 0.22]] }, // nothing to come back from but the far rocks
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

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  /** Everything in the world; darkened while the game is paused. */
  world: BiquadFilterNode;
  /** Signals and interface sounds: straight to the listener. */
  front: GainNode;
  echo: ConvolverNode;
  echoLevel: GainNode;
  background: GainNode;
}

export class Sfx {
  muted: boolean;
  private graph?: Graph;
  private files = new Map<string, Promise<ArrayBuffer | null>>();
  private clips = new Map<string, AudioBuffer>();
  private lastVersion = new Map<string, number>();
  private voices = 0;
  private limiter = new RateLimiter();
  private ears = { x: 0, y: 0 };
  private biome: Biome | null = null;
  private loop?: { biome: Biome; source: AudioBufferSourceNode; gain: GainNode };
  private hushed = false;

  constructor(private storage: Storage | undefined = safeLocalStorage()) {
    this.muted = loadMuted(storage);
  }

  /** Starts downloading the sounds, so they are ready by the first click. */
  preload(): void {
    for (const [name, count] of Object.entries(LIBRARY)) {
      if (name.startsWith('amb-')) continue; // one long file per map: fetched when that map is entered
      for (let i = 0; i < count; i++) void this.fetchFile(fileName(name, count, i));
    }
  }

  /** Browsers only allow audio after a user gesture: call this from a click or key press. */
  unlock(): void {
    try {
      if (!this.graph) {
        const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.graph = this.build(new AC());
        this.preload();
        for (const [file, data] of this.files) void data.then((d) => d && this.decode(file, d));
        document.addEventListener('visibilitychange', () => {
          const ctx = this.graph?.ctx;
          if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
        });
        this.setBiome(this.biome);
      }
      if (this.graph.ctx.state === 'suspended') void this.graph.ctx.resume().catch(() => {});
    } catch {
      this.graph = undefined; // no audio available
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    saveMuted(this.storage, this.muted);
    const g = this.graph;
    if (g) g.master.gain.setTargetAtTime(this.muted ? 0 : VOLUME, g.ctx.currentTime, 0.02);
    return this.muted;
  }

  /** Where the kiwi is (world pixels). Sounds are placed around it. */
  listen(x: number, y: number): void {
    this.ears.x = x;
    this.ears.y = y;
  }

  /** The map being played: sets its echo and its background sound. null: silence behind the menus. */
  setBiome(biome: Biome | null): void {
    this.biome = biome;
    const g = this.graph;
    if (!g) return;
    try {
      if (biome) {
        g.echo.buffer = room(g.ctx, biome);
        g.echoLevel.gain.value = ROOMS[biome].level;
      }
      if (this.loop?.biome === biome) return;
      const now = g.ctx.currentTime;
      if (this.loop) {
        this.loop.gain.gain.setTargetAtTime(0, now, 0.5);
        this.loop.source.stop(now + 3);
        this.loop = undefined;
      }
      if (biome) void this.startLoop(g, biome);
    } catch {
      /* the game goes on without it */
    }
  }

  /** Muffles the world while the game is paused or over. */
  hush(on: boolean): void {
    this.hushed = on;
    const g = this.graph;
    if (!g) return;
    g.world.frequency.setTargetAtTime(on ? 420 : 20000, g.ctx.currentTime, 0.12);
    g.background.gain.setTargetAtTime(on ? 0.45 : 1, g.ctx.currentTime, 0.2);
  }

  /** Plays a sound: at a point of the world, or (without one) straight to the listener. */
  play(name: SfxName, at?: { x: number; y: number }, gain = 1): void {
    const g = this.graph;
    if (this.muted || !g || g.ctx.state !== 'running') return;
    if (!this.limiter.allow(name, g.ctx.currentTime * 1000, MIN_GAP_MS[name] ?? 0)) return;
    if (this.voices >= MAX_VOICES && at) return; // the swarm is loud enough already
    try {
      const count = LIBRARY[name];
      const version = pickVersion(count, this.lastVersion.get(name), Math.random());
      const clip = this.clips.get(fileName(name, count, version));
      if (!clip) return; // still downloading
      this.lastVersion.set(name, version);
      const source = g.ctx.createBufferSource();
      source.buffer = clip;
      if (!FIXED_PITCH.has(name)) source.playbackRate.value = 0.95 + Math.random() * 0.1;
      const level = g.ctx.createGain();
      level.gain.value = gain;
      source.connect(level);
      const nodes: AudioNode[] = [source, level];
      if (at) nodes.push(...this.putInWorld(g, level, at));
      else level.connect(g.front);
      this.voices++;
      source.onended = () => {
        this.voices--;
        for (const n of nodes) n.disconnect();
      };
      source.start();
    } catch {
      /* a failed sound must never break the game */
    }
  }

  private putInWorld(g: Graph, from: AudioNode, at: { x: number; y: number }): AudioNode[] {
    const p = place(this.ears, at);
    const air = g.ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.Q.value = 0.3;
    air.frequency.value = p.cutoffHz;
    // Head-related: on headphones you hear whether it is ahead, behind or beside you.
    const pan = g.ctx.createPanner();
    pan.panningModel = 'HRTF';
    pan.distanceModel = 'inverse';
    pan.refDistance = 7;
    pan.rolloffFactor = 0.8;
    pan.positionX.value = p.x;
    pan.positionY.value = 0;
    pan.positionZ.value = p.z;
    const send = g.ctx.createGain();
    send.gain.value = p.send;
    from.connect(air).connect(pan);
    pan.connect(g.world);
    pan.connect(send).connect(g.echo);
    return [air, pan, send];
  }

  private build(ctx: AudioContext): Graph {
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : VOLUME;
    // Holds the peaks when many things happen at once, instead of distorting.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    limiter.connect(master).connect(ctx.destination);
    const world = ctx.createBiquadFilter();
    world.type = 'lowpass';
    world.Q.value = 0.3;
    world.frequency.value = this.hushed ? 420 : 20000;
    world.connect(limiter);
    const front = ctx.createGain();
    front.connect(limiter);
    const background = ctx.createGain();
    background.connect(world);
    const echo = ctx.createConvolver();
    const echoLevel = ctx.createGain();
    echoLevel.gain.value = 0;
    echo.connect(echoLevel).connect(world);
    return { ctx, master, world, front, echo, echoLevel, background };
  }

  private async startLoop(g: Graph, biome: Biome): Promise<void> {
    const file = `amb-${biome}`;
    const data = this.clips.has(file) ? null : await this.fetchFile(file);
    if (data) await this.decode(file, data);
    const clip = this.clips.get(file);
    if (!clip || this.biome !== biome || this.loop?.biome === biome) return; // moved on while it loaded
    const source = g.ctx.createBufferSource();
    source.buffer = clip;
    source.loop = true;
    // MP3 adds a sliver of silence at both ends: loop inside it.
    source.loopStart = 0.06;
    source.loopEnd = Math.max(1, clip.duration - 0.06);
    const gain = g.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, g.ctx.currentTime, 1.2);
    source.connect(gain).connect(g.background);
    source.start(0, Math.random() * clip.duration * 0.8);
    this.loop = { biome, source, gain };
  }

  private fetchFile(file: string): Promise<ArrayBuffer | null> {
    let p = this.files.get(file);
    if (!p) {
      p = fetch(`${import.meta.env.BASE_URL}audio/${file}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null);
      this.files.set(file, p);
    }
    return p;
  }

  private async decode(file: string, data: ArrayBuffer): Promise<void> {
    if (!this.graph || this.clips.has(file)) return;
    try {
      this.clips.set(file, await this.graph.ctx.decodeAudioData(data.slice(0)));
    } catch {
      /* unreadable: that sound stays silent */
    }
  }
}

function fileName(name: string, count: number, version: number): string {
  return count === 1 ? name : `${name}-${version + 1}`;
}

/** The echo of a place: a few separate reflections, then a tail that dies away and gets darker. */
function room(ctx: AudioContext, biome: Biome): AudioBuffer {
  const { secs, dark, echoes } = ROOMS[biome];
  const n = Math.floor((secs + 0.1) * ctx.sampleRate);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const out = buf.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      const k = 1 - Math.exp((-2 * Math.PI * dark * (1 - 0.7 * Math.min(1, t / secs))) / ctx.sampleRate);
      low += k * (Math.random() * 2 - 1 - low);
      out[i] = low * Math.exp((-6.9 * t) / secs) * Math.min(1, t / 0.02);
    }
    for (const [delay, level] of echoes) {
      const from = Math.floor((delay + (c ? 0.004 : 0)) * ctx.sampleRate);
      const len = Math.floor(0.012 * ctx.sampleRate); // smeared, as off bark or rock
      for (let i = 0; i < len && from + i < n; i++) out[from + i] += (Math.random() * 2 - 1) * level * (1 - i / len) * 0.5;
    }
  }
  return buf;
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
