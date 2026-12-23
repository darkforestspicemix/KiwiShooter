import type Phaser from 'phaser';
import { DARTFROG as D, ENEMIES } from '../config/balance';
import type { Errand, Target } from './Enemy';
import { Leaper } from './Leaper';

/** Dart frogs come in troops, leap clean over the kiwi's shots, and take a geyser for a ride. */
export class Dartfrog extends Leaper {
  private mode: 'hop' | 'tense' | 'leap' | 'sit' = 'hop';
  private until = 0;
  private again = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'dartfrog', ENEMIES.dartfrog);
  }

  get native(): boolean {
    return true;
  }

  get ridesGeysers(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.mode = 'hop';
    this.again = now + this.pause();
    this.resetLeap(now);
  }

  protected onKnocked(now: number): void {
    this.land();
    this.resetLeap(now);
    this.mode = 'hop';
    this.setScale(1);
  }

  /** It meant to do that: lands on its feet. */
  launch(to: Target, ms: number, _dazeMs: number, now: number): void {
    super.launch(to, ms, 120, now);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.leaping) return void this.flyOn(now);
    this.hopOn(errand.to, now, D.hopMs, this.speed * errand.speedMul * 1.5, [60, 120], 0.6);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'hop': {
        const sits = this.hopOn(target, now, D.hopMs, (D.hopPx * 1000 * (this.speed / this.stats.speed)) / D.hopMs, D.sitMs, 0.6, 0.5);
        const d = this.distanceTo(target);
        if (!sits || now < this.again || d > D.leapRange || d < 40) return;
        this.mode = 'tense';
        this.until = now + D.leapWaitMs * this.host.difficulty.warn;
        this.setScale(0.88, 1.1);
        return;
      }
      case 'tense':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (now < this.until) return;
        this.jump(target, now);
        return;
      case 'leap':
        if (!this.flyOn(now)) return;
        this.mode = 'sit';
        this.until = now + D.daze * this.host.difficulty.rest;
        this.setScale(0.9, 1.08);
        return;
      case 'sit':
        this.halt();
        if (now < this.until) return;
        this.setScale(1);
        this.mode = 'hop';
        this.again = now + this.pause();
    }
  }

  private jump(target: Target, now: number): void {
    const a = this.angleTo(target);
    const d = this.distanceTo(target);
    // A little past the kiwi, or short of it if there is a tree in the way.
    for (const past of [D.leapPastPx, 0, -40]) {
      const to = { x: this.x + Math.cos(a) * (d + past), y: this.y + Math.sin(a) * (d + past) };
      if (!this.host.clearAt(to.x, to.y)) continue;
      this.mode = 'leap';
      this.leapTo(to, D.leapMs, 2.6, now);
      this.host.playAt('ribbit', this.x, this.y);
      return;
    }
    this.mode = 'hop';
    this.setScale(1);
    this.again = now + 500;
  }

  private pause(): number {
    const [a, b] = D.againMs;
    return (a + Math.random() * (b - a)) * this.host.difficulty.rest;
  }
}
