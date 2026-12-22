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
    private minFps = 30,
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
