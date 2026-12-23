import { GOALS, WAVES } from '../config/balance';
import { BASELINE, type Difficulty } from '../config/difficulty';

export interface WaveSpec {
  wave: number;
  count: number; // total enemies in the wave
  spawnIntervalMs: number; // time between packs
  packSize: number; // enemies per pack
  maxAlive: number; // never more than this on the map at once
  speedMul: number;
  healthMul: number;
  bossHealthMul: number;
  boss: boolean; // a boss wave: just the boss (it calls in its own rats)
  open: boolean; // a goal wave: predators keep coming until finish() is called
}

/** Difficulty curve: everything a wave needs, from its number (1-based). */
export function waveSpec(wave: number, cfg = WAVES, d: Difficulty = BASELINE, open = false): WaveSpec {
  const i = Math.max(0, wave - 1);
  const boss = wave > 0 && wave % cfg.bossEvery === 0;
  const ease = open ? GOALS.pressure : { alive: 1, interval: 1 };
  const steps = cfg.healthStepMul * Math.floor(i / cfg.healthStepEveryWaves);
  return {
    wave,
    boss,
    open,
    count: boss ? 1 : Math.max(3, Math.round((cfg.baseCount + cfg.countPerWave * i) * d.count)),
    spawnIntervalMs: Math.max(cfg.minSpawnIntervalMs, cfg.baseSpawnIntervalMs - cfg.spawnIntervalStepMs * i) * ease.interval,
    packSize: Math.min(cfg.maxPackSize, 1 + Math.floor(i / 2)),
    maxAlive: Math.max(6, Math.round(Math.min(cfg.maxAliveCap, cfg.baseMaxAlive + cfg.maxAlivePerWave * i) * d.count * ease.alive)),
    speedMul: Math.min(cfg.maxSpeedMul, 1 + cfg.speedPerWave * i) * d.speed,
    healthMul: 1 + steps * d.healthGrowth,
    bossHealthMul: (1 + steps) * d.bossHealth,
  };
}

export type WaveState = 'idle' | 'intermission' | 'active';

export type WaveEvent = { type: 'waveStarted'; wave: number } | { type: 'waveCleared'; wave: number };

export interface WaveHooks {
  /** Try to spawn up to `size` enemies; return how many actually spawned. */
  spawnPack(size: number, spec: WaveSpec): number;
  /** Try to place the boss of a boss wave; return 1 if placed, 0 to retry soon. */
  spawnBoss(spec: WaveSpec): number;
  aliveCount(): number;
  /** True for waves that a goal decides, not the last predator standing. */
  isOpen?(wave: number): boolean;
}

/**
 * Runs the wave loop: intermission → active (spawn packs until the wave's count is used up)
 * → cleared once nothing is left alive → intermission → next wave.
 * Time is passed in, so it can be tested without Phaser.
 */
export class WaveManager {
  wave = 0;
  state: WaveState = 'idle';
  spec: WaveSpec | null = null;
  private nextWaveAt = 0;
  private nextSpawnAt = 0;
  private toSpawn = 0;
  private finished = false;

  constructor(
    private hooks: WaveHooks,
    private cfg = WAVES,
    private difficulty: Difficulty = BASELINE,
  ) {}

  /** Starts the loop; the first wave started is `firstWave` (chapters continue the numbering). */
  start(now: number, firstWave = 1): void {
    this.wave = firstWave - 1;
    this.state = 'intermission';
    this.nextWaveAt = now + this.cfg.firstDelayMs;
  }

  /** Stops the loop (after a boss: upgrade cards and portal come next). */
  halt(): void {
    this.state = 'idle';
  }

  /** The goal of an open wave is settled: it ends with the next update, whoever is still out there. */
  finish(): void {
    this.finished = true;
  }

  /** Enemies of this wave still to come or still alive (just those on the map in an open wave). */
  get remaining(): number {
    if (this.state === 'active' && this.spec?.open) return this.hooks.aliveCount();
    return this.state === 'active' ? this.toSpawn + this.hooks.aliveCount() : 0;
  }

  /** Milliseconds until the next wave starts (0 when not in intermission). */
  timeToNextWave(now: number): number {
    return this.state === 'intermission' ? Math.max(0, this.nextWaveAt - now) : 0;
  }

  update(now: number): WaveEvent[] {
    const events: WaveEvent[] = [];
    if (this.state === 'intermission' && now >= this.nextWaveAt) {
      this.wave++;
      this.spec = waveSpec(this.wave, this.cfg, this.difficulty, this.hooks.isOpen?.(this.wave) ?? false);
      this.finished = false;
      this.toSpawn = this.spec.count;
      this.nextSpawnAt = now;
      this.state = 'active';
      events.push({ type: 'waveStarted', wave: this.wave });
    }

    if (this.state === 'active' && this.spec) {
      if (this.toSpawn > 0 && now >= this.nextSpawnAt) {
        const room = this.spec.maxAlive - this.hooks.aliveCount();
        const size = Math.min(this.spec.packSize, this.toSpawn, room);
        if (size > 0) {
          const spawned = this.spec.boss ? this.hooks.spawnBoss(this.spec) : this.hooks.spawnPack(size, this.spec);
          if (!this.spec.open) this.toSpawn -= spawned;
          // If nothing could be placed, retry soon rather than waiting a full interval.
          this.nextSpawnAt = now + (spawned > 0 ? this.spec.spawnIntervalMs : 200);
        }
      }
      if (this.spec.open ? this.finished : this.toSpawn === 0 && this.hooks.aliveCount() === 0) {
        this.state = 'intermission';
        this.nextWaveAt = now + this.cfg.intermissionMs;
        events.push({ type: 'waveCleared', wave: this.wave });
      }
    }
    return events;
  }
}
