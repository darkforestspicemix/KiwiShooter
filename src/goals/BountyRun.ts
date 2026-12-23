import { GOALS, WORLD } from '../config/balance';
import { CHAPTERS } from '../config/chapters';
import { TRICK_HINT, type Bounty } from '../config/modes';
import type { Enemy, Errand } from '../entities/Enemy';
import { t } from '../i18n';
import { fleePoint } from '../systems/goals';
import type { Vec2 } from '../systems/movement';
import { GoalRun, type GoalArrows, type GoalHost, type GoalHud } from './GoalRun';

const B = GOALS.bounty;
const FIELD = { width: WORLD.width, height: WORLD.height, margin: 110 };

/** Most Wanted: one marked predator with a trick, to be beaten before it gets away. */
export class BountyRun extends GoalRun {
  readonly kind = 'bounty';
  private target: Enemy | null = null;
  private beaten = false;
  private to: Vec2 | null = null;
  private replanAt = 0;
  private nextHoney: number;
  private hiddenUntil = 0;
  private nextPuff = 0;
  /** Health at which the ghost vanishes next. */
  private vanishAt = 0;
  private guards: Enemy[] = [];
  private recallAt = 0;

  constructor(
    host: GoalHost,
    private bounty: Bounty,
    private chapter: number,
  ) {
    super(host, B.seconds * 1000 * host.difficulty.goalTime, GOALS.readyMs);
    this.nextHoney = host.now + 2500;
  }

  get hint(): string {
    return TRICK_HINT[this.bounty.trick];
  }

  update(now: number): void {
    if (!this.target && !this.beaten) this.arrive(now);
    const e = this.target;
    if (e) {
      if (this.bounty.trick === 'thief') this.steal(e, now);
      if (this.bounty.trick === 'ghost') this.haunt(e, now);
      if (this.bounty.trick === 'pack') this.lead(e, now);
      this.marks = [{ enemy: e, kind: 'bounty' }, ...this.guards.map((g) => ({ enemy: g, kind: 'guard' as const }))];
    } else this.marks = [];
    this.outcome = this.beaten ? 'won' : this.timeUp(now) ? 'lost' : null;
  }

  onKill(e: Enemy): void {
    if (e !== this.target) return;
    this.beaten = true;
    this.target = null;
    this.host.addScore(B.score);
    this.host.play('bossDie', e);
  }

  errand(e: Enemy): Errand | null {
    if (e !== this.target) return null;
    if (this.bounty.trick === 'thief' && this.to) return { to: this.to, speedMul: B.thief.speedMul };
    if (this.hiddenUntil && this.to) return { to: this.to, speedMul: B.ghost.speedMul };
    return null; // the others come for the kiwi
  }

  hud(): GoalHud {
    return { target: this.target };
  }

  arrows(): GoalArrows {
    return { go: this.target?.visible ? [this.target] : [], alarm: [] };
  }

  private arrive(now: number): void {
    const { host, bounty } = this;
    const health = B.health * host.difficulty.bossHealth * (1 + B.healthPerMap * CHAPTERS[this.chapter].stage);
    const e = host.spawner.spawnOne(bounty.kind, host.kiwi, health, host.spec.speedMul);
    if (!e) return; // no room just now: next frame
    e.promote(t(bounty.name));
    this.target = e;
    this.vanishAt = e.health.max * (1 - B.ghost.everyHealth);
    this.recallAt = now;
  }

  /** The thief keeps away from the kiwi and goes for honey, which heals it. */
  private steal(e: Enemy, now: number): void {
    const { host } = this;
    const pots = host.honey();
    if (now >= this.nextHoney) {
      this.nextHoney = now + B.thief.honeyEveryMs;
      if (!pots.length) host.dropHoney();
    }
    const pot = pots.filter((p) => dist(p, host.kiwi) > 130).sort((a, b) => dist(a, e) - dist(b, e))[0];
    if (pot) {
      this.to = { x: pot.x, y: pot.y };
      this.replanAt = 0;
      if (this.near(pot, e, B.thief.reachPx + e.stats.radius)) {
        host.eat(pot);
        e.health.heal(e.health.max * B.thief.healShare);
        host.say(e.x, e.y - 44, t('Stole your honey!'), '#ffb43a', 22);
        host.play('pickup', e, 1.2);
        this.to = null;
      }
    } else if (!this.to || now >= this.replanAt || this.near(this.to, e, 40)) {
      this.to = fleePoint(e, host.kiwi, FIELD, host.rng);
      this.replanAt = now + 1600;
    }
  }

  /** The ghost vanishes each time it has lost a good part of its health, and turns up somewhere else. */
  private haunt(e: Enemy, now: number): void {
    const { host } = this;
    if (this.hiddenUntil) {
      if (now >= this.nextPuff) {
        this.nextPuff = now + B.ghost.puffMs;
        host.puff(e.x, e.y);
      }
      if (now < this.hiddenUntil) return;
      this.hiddenUntil = 0;
      this.to = null;
      e.reveal();
      host.puff(e.x, e.y);
      e.daze(B.ghost.dazeMs, now); // your chance
      return;
    }
    if (e.health.current > this.vanishAt) return;
    this.vanishAt = e.health.current - e.health.max * B.ghost.everyHealth;
    this.hiddenUntil = now + B.ghost.hiddenMs;
    this.nextPuff = now;
    this.to = fleePoint(e, host.kiwi, FIELD, host.rng);
    host.say(e.x, e.y - 44, t('Vanished!'), '#cfe8ff', 22);
    host.play('dash', e, 1.2);
    e.hide();
  }

  /** The leader is hard to hurt while its guards live, and calls new ones after a while. */
  private lead(e: Enemy, now: number): void {
    const { host } = this;
    const had = this.guards.length;
    this.guards = this.guards.filter((g) => g.active);
    if (had && !this.guards.length) {
      this.recallAt = now + B.pack.recallMs;
      host.say(e.x, e.y - 50, t('Unguarded!'), '#9dff7a', 24);
    }
    if (!this.guards.length && now >= this.recallAt) {
      const before = new Set(host.enemies());
      host.spawner.spawnAround(this.bounty.guard ?? 'rat', e, Math.max(2, Math.round(B.pack.guards * host.difficulty.minions)), host.spec);
      this.guards = host.enemies().filter((g) => !before.has(g));
      this.recallAt = now + B.pack.recallMs; // if there was no room, try again later
      if (this.guards.length) host.play('warn-dog', e, 1.2);
    }
    e.shield = this.guards.length ? B.pack.shield : 1;
  }
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
