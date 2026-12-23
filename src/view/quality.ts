export type Quality = 'high' | 'low';

const KEY = 'kiwi-shooter.quality';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The saved 3D quality, High by default. Never throws. */
export function loadQuality(st: Storage | undefined = storage()): Quality {
  try {
    return st?.getItem(KEY) === 'low' ? 'low' : 'high';
  } catch {
    return 'high';
  }
}

export function saveQuality(q: Quality, st: Storage | undefined = storage()): void {
  try {
    st?.setItem(KEY, q);
  } catch {
    /* storage blocked */
  }
}

/**
 * Watches frame times and says when the game has been too slow for too long, so 3D can drop to Low.
 * Time is passed in (frame durations), so it can be tested.
 */
export class FpsMonitor {
  private slowFor = 0;
  private avg = 1000 / 60;

  constructor(
    private minFps = 26, // below the 30 fps that some browsers cap at to save power
    private graceMs = 5000,
  ) {}

  /** Feed one frame's duration (ms). */
  push(frameMs: number): void {
    const ms = Math.min(250, Math.max(1, frameMs)); // ignore tab-switch spikes beyond 250 ms
    this.avg += (ms - this.avg) * 0.05; // smoothed
    this.slowFor = 1000 / this.avg < this.minFps ? this.slowFor + ms : 0;
  }

  get fps(): number {
    return 1000 / this.avg;
  }

  /** True once frames have been slow for the whole grace period. */
  get tooSlow(): boolean {
    return this.slowFor >= this.graceMs;
  }

  reset(): void {
    this.slowFor = 0;
    this.avg = 1000 / 60;
  }
}

/** The most pixels High draws per frame: about 2880 × 1620. A 4K window gets this, scaled up. */
export const MAX_PIXELS = 4_700_000;

/** Pixels per CSS pixel for a window: up to `cap`, never more than the pixel budget, never below 0.5. */
export function pixelRatio(w: number, h: number, dpr: number, cap: number, budget = MAX_PIXELS): number {
  return Math.max(0.5, Math.min(dpr, cap, Math.sqrt(budget / Math.max(1, w * h))));
}

const STEPS = [1, 0.85, 0.7];

/**
 * Lowers the 3D resolution a step at a time while the frame rate is below target, and keeps a step only if it
 * helped. Browsers can cap the frame rate (Chrome's Energy Saver: 30 fps); then fewer pixels change nothing,
 * so the picture goes back to sharp and stays there.
 */
export class ResolutionScaler {
  private step = 0;
  private time = 0;
  private frames = 0;
  private before = 0;
  private settling = true;
  private done = false;

  constructor(
    private targetFps = 50,
    private windowMs = 2500,
  ) {}

  get scale(): number {
    return STEPS[this.step];
  }

  /** Feed one frame's duration (ms). Returns true when `scale` changed. */
  push(frameMs: number): boolean {
    if (this.done || frameMs > 250) return false; // a tab switch or a loading pause says nothing about speed
    this.time += frameMs;
    this.frames++;
    if (this.time < this.windowMs) return false;
    const fps = (this.frames * 1000) / this.time;
    this.time = this.frames = 0;
    if (this.settling) {
      this.settling = false; // skip the first window after a start or a change
      return false;
    }
    if (this.before && fps < this.before * 1.08) {
      this.step--; // that didn't help: undo it and stop trying
      this.done = true;
      return true;
    }
    if (fps >= this.targetFps || this.step === STEPS.length - 1) return false;
    this.before = fps;
    this.step++;
    this.settling = true;
    return true;
  }
}
