import Phaser from 'phaser';
import { ENEMIES, WHITE_POSSUM as W, type WhitePossumAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/** Height of the ceiling in the 3D view. */
const CEILING = 9;

/**
 * The White Possum, boss of the Glow-worm Caves:
 * - ceiling: climbs out of reach and knocks stones loose over the kiwi, then drops down itself, and lands dizzy
 * - spores: rings of glowing spores with gaps to slip through
 * - screech: calls possums, and the lights shrink back for a moment
 */
export class WhitePossum extends Boss<WhitePossumAttack, typeof W> {
  private sub: 'none' | 'climb' | 'crawl' | 'drop' = 'none';
  private until = 0;
  private nextAt = 0;
  private volley = 0;
  /** Its shadow on the cave floor while it is above. */
  private shade?: Phaser.GameObjects.Ellipse;

  constructor(scene: Phaser.Scene) {
    super(scene, 'whitepossum', ENEMIES.whitepossum, W, (ctx, last, rng) => weightedPick({ ceiling: 3, spores: ctx.distance < 520 ? 2.5 : 1, screech: ctx.canSummon ? 2 : 0 }, last, rng, 'ceiling'));
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive('possum') < W.maxPossumsForCall;
  }

  protected tidy(): void {
    this.sub = 'none';
    this.shade?.destroy();
    this.shade = undefined;
  }

  protected windUp(attack: WhitePossumAttack, target: Target): void {
    this.setRotation(this.angleTo(target));
    if (attack === 'ceiling') this.setScale(0.9, 1.1);
    else this.setScale(1.12);
  }

  protected begin(attack: WhitePossumAttack, _target: Target, now: number): void {
    if (attack === 'ceiling') {
      this.sub = 'climb';
      this.until = now + W.climbMs;
      this.untargetable = true;
      this.passThrough(true);
      this.setScale(1.1, 0.9);
    } else if (attack === 'spores') {
      this.volley = 0;
      this.nextAt = now;
      this.setScale(1.12);
    } else {
      this.host.dimLights(W.dimMs);
      this.host.bossSummon(this.x, this.y, this.enraged ? W.enrageCallCount : W.callCount, 'possum');
    }
  }

  protected act(attack: WhitePossumAttack, target: Target, now: number): void {
    if (attack === 'ceiling') return this.above(target, now);
    this.halt();
    if (attack !== 'spores' || now < this.nextAt) return;
    this.nextAt = now + W.sporeEveryMs;
    const turn = ((this.volley++ % 2) * Math.PI) / W.sporeCount + 0.2;
    for (let i = 0; i < W.sporeCount; i++) this.host.fireEnemyShot(this.x, this.y, turn + (i / W.sporeCount) * Math.PI * 2, W.sporeSpeed, W.sporeRange, W.sporeDamage, 'spore');
  }

  private above(target: Target, now: number): void {
    switch (this.sub) {
      case 'climb': {
        this.halt();
        const t = 1 - Math.max(0, (this.until - now) / W.climbMs);
        this.lift = CEILING * t * t;
        if (t < 1) break;
        this.sub = 'crawl';
        this.setVisible(false);
        this.shade = this.scene.add.ellipse(this.x, this.y, 70, 44, 0x000000, 0.5).setDepth(23);
        this.until = now + W.crawlMs;
        this.nextAt = now + 300;
        break;
      }
      case 'crawl':
        if (this.distanceTo(target) > 14) this.moveAt(this.angleTo(target), W.crawlSpeed * (this.enraged ? 1.2 : 1));
        else this.halt();
        this.shade?.setPosition(this.x, this.y);
        if (now >= this.nextAt) {
          this.nextAt = now + W.stoneEveryMs * (this.enraged ? 0.8 : 1);
          this.host.dropRocks(1);
        }
        if (now < this.until) break;
        this.halt();
        this.sub = 'drop';
        this.until = now + this.warnMs(W.dropWarnMs);
        this.warnCircle(this.x, this.y, W.dropRadius, now, this.until);
        break;
      case 'drop': {
        this.halt();
        const left = this.until - now;
        if (left < 260) {
          this.setVisible(true);
          this.lift = CEILING * Math.max(0, left / 260);
        }
        if (left > 0) break;
        this.finish(now);
        this.host.bossStomp(this.x, this.y, W.dropRadius, W.dropDamage);
        if (this.active) this.exposed(W.dropDazeMs, W.dropDazeDamageMul, now);
        break;
      }
      default:
        this.finish(now);
    }
  }
}
