import type Phaser from 'phaser';
import { GOALS, WORLD } from '../config/balance';
import type { Enemy, Errand } from '../entities/Enemy';
import { t } from '../i18n';
import { atEdge, exitPoint, Nest } from '../systems/goals';
import type { Vec2 } from '../systems/movement';
import { GoalRun, type GoalArrows, type GoalHost, type GoalHud } from './GoalRun';

const N = GOALS.nest;
/** Where each egg lies in the nest. */
const PLACE = [{ x: -11, y: 5 }, { x: 11, y: 5 }, { x: 0, y: -8 }];

interface Egg {
  img: Phaser.GameObjects.Image;
  thief: Enemy | null;
  /** Can't be snatched again before this. */
  safeUntil: number;
}

/** Nest Guard: rats, stoats and hedgehogs are after three eggs. Stop the thief and the egg can be won back. */
export class NestRun extends GoalRun {
  readonly kind = 'nest';
  private rules = new Nest(N.eggs);
  private at: Vec2;
  private eggs: Egg[];
  private raiders = new Set<Enemy>();
  /** Everyone who lives here, and just the thieves among them. */
  private everyone;
  private thieves;

  constructor(host: GoalHost) {
    super(host, N.seconds * 1000 * host.difficulty.goalNeed, GOALS.readyMs);
    this.at = this.centralSpot(20);
    this.prop('nest', this.at.x, this.at.y, 4);
    this.eggs = PLACE.slice(0, N.eggs).map((p) => ({ img: this.prop('egg', this.at.x + p.x, this.at.y + p.y, 6, 0.16), thief: null, safeUntil: 0 }));
    this.everyone = host.spawner.mix;
    this.thieves = this.everyone.filter((m) => N.raiders.includes(m.kind));
    host.spawner.avoid = { at: this.at, px: N.minSpawnFromNest };
  }

  update(now: number): void {
    const { host } = this;
    for (const e of this.raiders) if (!e.active) this.raiders.delete(e);
    for (const e of host.enemies()) {
      if (this.raiders.size >= Math.round(N.maxRaiders * host.difficulty.goalNeed)) break;
      if (N.raiders.includes(e.kind) && !e.leaving) this.raiders.add(e);
    }
    const others = host.enemies().filter((e) => !N.raiders.includes(e.kind)).length;
    host.spawner.mix = others >= host.spec.maxAlive * N.othersShare ? this.thieves : this.everyone;
    this.eggs.forEach((egg, i) => {
      const state = this.rules.eggs[i];
      if (state === 'home' || state === 'dropped') {
        if (state === 'dropped' && this.near(egg.img, host.kiwi, N.reachPx)) return this.rescue(egg, i);
        if (now < egg.safeUntil) return;
        for (const e of this.raiders) {
          if (this.carrying(e) || !this.near(e, egg.img, N.grabPx + e.stats.radius)) continue;
          this.rules.set(i, 'taken');
          egg.thief = e;
          this.exits.set(e, exitPoint(e, host.kiwi, { width: WORLD.width, height: WORLD.height, margin: 0 }));
          host.say(egg.img.x, egg.img.y - 40, t('Egg thief!'), '#ff7a5c', 24);
          host.play('callReady', egg.img, 1.4);
          break;
        }
      } else if (state === 'taken' && egg.thief) {
        const thief = egg.thief;
        egg.img.setPosition(thief.x, thief.y - 4).setDepth(9);
        this.lift(egg.img, 0.35 + thief.stats.radius * 0.055);
        if (!thief.active) this.dropped(egg, i, now);
        else if (atEdge(thief, { width: WORLD.width, height: WORLD.height, margin: thief.stats.radius + 12 })) this.gone(egg, i);
      }
    });
    this.marks = this.eggs.flatMap((e) => (e.thief ? [{ enemy: e.thief, kind: 'thief' as const }] : []));
    this.outcome = this.rules.outcome(this.timeUp(now));
    if (this.outcome === 'won') host.addScore(this.rules.left * N.scorePerEgg);
  }

  errand(e: Enemy): Errand | null {
    if (!this.raiders.has(e)) return null;
    const exit = this.carrying(e) ? this.exits.get(e) : undefined;
    if (exit) return { to: exit, speedMul: Math.min(0.7, N.thiefSpeed / e.stats.speed) };
    // The nearest egg nobody holds; with none to be had, it turns on the kiwi.
    let best: Vec2 | null = null;
    let bd = Infinity;
    this.eggs.forEach((egg, i) => {
      if (this.rules.eggs[i] !== 'home' && this.rules.eggs[i] !== 'dropped') return;
      const d = Math.hypot(egg.img.x - e.x, egg.img.y - e.y);
      if (d < bd) [best, bd] = [{ x: egg.img.x, y: egg.img.y }, d];
    });
    return best && { to: best, speedMul: 1 };
  }

  hud(): GoalHud {
    return { pips: this.rules.eggs.map((s) => ({ icon: 'icon-egg', state: s === 'home' ? 'on' : s === 'lost' ? 'gone' : 'alarm' })) };
  }

  arrows(): GoalArrows {
    const away = this.eggs.filter((_, i) => this.rules.eggs[i] === 'taken' || this.rules.eggs[i] === 'dropped').map((e) => e.img);
    return { go: [this.at], alarm: away };
  }

  get left(): number {
    return this.rules.left;
  }

  destroy(): void {
    this.host.spawner.avoid = null;
    this.host.spawner.mix = this.everyone;
    super.destroy();
  }

  private exits = new Map<Enemy, Vec2>();

  private carrying(e: Enemy): boolean {
    return this.eggs.some((egg) => egg.thief === e);
  }

  /** The thief fell: its egg rolls on the ground until someone picks it up. */
  private dropped(egg: Egg, i: number, now: number): void {
    this.rules.set(i, 'dropped');
    egg.thief = null;
    egg.safeUntil = now + N.graceMs;
    egg.img.setDepth(6);
    this.lift(egg.img, 0);
  }

  /** The kiwi touches a stray egg: it hops back into the nest. */
  private rescue(egg: Egg, i: number): void {
    this.rules.set(i, 'home');
    egg.safeUntil = this.host.now + N.graceMs;
    this.host.say(egg.img.x, egg.img.y - 40, t('Egg saved!'), '#9dff7a', 24);
    this.host.sparkle(egg.img.x, egg.img.y, 0x9dff7a);
    this.host.play('powerUp');
    const home = PLACE[i];
    this.lift(egg.img, 0.16);
    this.host.scene.tweens.add({ targets: egg.img, x: this.at.x + home.x, y: this.at.y + home.y, duration: 420, ease: 'Quad.InOut' });
  }

  private gone(egg: Egg, i: number): void {
    this.rules.set(i, 'lost');
    egg.img.setVisible(false);
    const thief = egg.thief!;
    egg.thief = null;
    this.raiders.delete(thief);
    thief.retreat(this.host.now, 200);
    this.host.play('powerDown');
    this.host.say(this.host.kiwi.x, this.host.kiwi.y - 50, t('An egg is gone!'), '#ff7a5c', 24);
  }
}
