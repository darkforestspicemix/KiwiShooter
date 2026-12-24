import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { TAHR, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { PropView } from '../view/types';

/** How one kind of ball rolls. */
export interface RollPlan {
  speed: number;
  fromRadius: number;
  toRadius: number;
  growPx: number;
  /** What it does to a predator in its way, and how hard it pushes. */
  damage: number;
  push: number;
}

interface Ball extends Vec2 {
  img: Phaser.GameObjects.Image;
  plan: RollPlan;
  angle: number;
  went: number;
  far: number;
  r: number;
  /** Set off by a tahr: it goes for the kiwi, and can be shot apart. */
  hostile: boolean;
  health: number;
  hits: Set<object>;
  done?: (at: Vec2) => void;
}

export interface RollersHost {
  readonly kiwi: Vec2;
  hurtEnemy(e: Enemy, damage: number, charges: boolean): void;
  /** False while nothing can hurt the kiwi. */
  hitKiwi(damage: number, from: Vec2, push: number): boolean;
  /** A tree, a rock or a snowdrift right here? */
  blocked(x: number, y: number, r: number): boolean;
  puff(at: Vec2, r: number): void;
}

const TAHR_PLAN: RollPlan = { speed: TAHR.ballSpeed, fromRadius: TAHR.ballFrom, toRadius: TAHR.ballTo, growPx: TAHR.ballGrowPx, damage: TAHR.ballEnemyDamage, push: 340 };

/** Snowballs that roll along the ground and grow: the kiwi's own, and those of the tahrs. */
export class Rollers {
  private balls: Ball[] = [];

  constructor(
    private scene: Phaser.Scene,
    private host: RollersHost,
  ) {}

  /** The kiwi's: rolls `far` px, or until something solid is in the way. */
  roll(from: Vec2, angle: number, far: number, plan: RollPlan, done: (at: Vec2) => void): void {
    this.add(from, angle, far, plan, false, done);
  }

  /** A tahr's. */
  butt(from: Vec2, angle: number): void {
    this.add(from, angle, TAHR.ballFar, TAHR_PLAN, true);
  }

  private add({ x, y }: Vec2, angle: number, far: number, plan: RollPlan, hostile: boolean, done?: (at: Vec2) => void): void {
    const img = this.scene.add.image(x, y, 'bigsnowball').setDepth(9).setScale(plan.fromRadius / 32);
    if (hostile) img.setTint(0xc8dcf4);
    this.balls.push({ x, y, img, plan, angle, went: 0, far, r: plan.fromRadius, hostile, health: TAHR.ballHealth, hits: new Set(), done });
    sfx.play('rollSnow', { x, y });
  }

  update(dtMs: number, enemies: readonly Enemy[], now: number): void {
    for (const b of this.balls) {
      const step = (b.plan.speed * dtMs) / 1000;
      b.x += Math.cos(b.angle) * step;
      b.y += Math.sin(b.angle) * step;
      b.went += step;
      b.r = b.plan.fromRadius + (b.plan.toRadius - b.plan.fromRadius) * Math.min(1, b.went / b.plan.growPx);
      b.img.setPosition(b.x, b.y).setScale(b.r / 32).setRotation(b.angle + Math.sin(b.went / 26) * 0.25);
      for (const e of enemies) {
        if (!e.active || e.untargetable || e.lift > 0.9 || b.hits.has(e) || Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.stats.radius) continue;
        if (b.hostile && b.went < 60) {
          b.hits.add(e); // whoever sent it
          continue;
        }
        b.hits.add(e);
        this.host.hurtEnemy(e, b.plan.damage, !b.hostile);
        if (!e.active) continue;
        // Out of the way to the side it stood on, and along.
        const side = Math.sin(Math.atan2(e.y - b.y, e.x - b.x) - b.angle) >= 0 ? 1 : -1;
        e.knock(b.angle + side * 0.6, b.plan.push, 260, now);
        if (b.hostile && e.stats.knockbackTaken > 0) e.daze(TAHR.ballEnemyDazeMs, now);
      }
      const { kiwi } = this.host;
      if (b.hostile && !b.hits.has(kiwi) && Math.hypot(kiwi.x - b.x, kiwi.y - b.y) < b.r + 14 && this.host.hitKiwi(TAHR.ballDamage, b, TAHR.ballShove)) {
        b.hits.add(kiwi);
        b.health = 0;
      }
      const off = b.x < b.r || b.y < b.r || b.x > WORLD.width - b.r || b.y > WORLD.height - b.r;
      if (b.went >= b.far || off || b.health <= 0 || (b.went > 24 && this.host.blocked(b.x, b.y, b.r * 0.55))) this.end(b);
    }
    this.balls = this.balls.filter((b) => b.img.active);
  }

  /** The kiwi's shots wear a tahr's ball down. True if one was hit. */
  shoot(at: Vec2, damage: number, reach = 0): boolean {
    const b = this.balls.find((q) => q.hostile && q.img.active && Math.hypot(q.x - at.x, q.y - at.y) < q.r + 6 + reach);
    if (!b) return false;
    b.health -= damage;
    return true;
  }

  private end(b: Ball): void {
    b.img.destroy();
    this.host.puff(b, b.r);
    b.done?.({ x: b.x, y: b.y });
  }

  /** The wave is over: they fall to bits. */
  clear(): void {
    for (const b of this.balls) if (b.hostile) b.health = 0;
  }

  views(): PropView[] {
    return this.balls.map((b): PropView => ({ id: idOf(b.img), kind: 'snowball', x: b.x, y: b.y, rotation: b.angle, lift: 0, held: false, visible: true, size: b.r, spin: b.went }));
  }
}
