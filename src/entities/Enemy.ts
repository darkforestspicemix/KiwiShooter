import Phaser from 'phaser';
import { BURN_TICK_MS, FEEL, WORLD, type EnemyKind, type EnemyStats } from '../config/balance';
import type { Difficulty } from '../config/difficulty';
import type { SfxName } from '../audio/sfx';
import { Health } from '../systems/health';
import { Cooldown } from '../systems/cooldown';
import { Detour } from '../systems/detour';
import type { Light } from '../systems/behaviours';
import { idOf } from '../view/ids';
import type { StatusIcon, ViewEvent } from '../view/types';

export type Target = { x: number; y: number };

/** Somewhere a goal sends it, instead of after the kiwi. */
export interface Errand {
  to: Target;
  speedMul: number;
}

/** How much bigger the wanted ones are than the rest of their kind. */
const WANTED_SIZE: Partial<Record<EnemyKind, number>> = { rat: 1.75, stoat: 1.7, hedgehog: 1.65, cat: 1.5, dog: 1.35, spider: 1.4, skitter: 2.1, lizard: 1.45, basilisk: 1.6, rattler: 1.5, salamander: 1.45, beetle: 1.6, toad: 1.45, dartfrog: 2.1, eel: 1.45, otter: 1.5, hare: 1.7, tahr: 1.35, crab: 1.45, octopus: 1.45, jellyfish: 1.9, wasp: 2, weasel: 1.65 };

const WARNING = 0xe0583a;
const FROST = 0xa8dcff;

const WARN: Partial<Record<EnemyKind, [SfxName, number]>> = {
  cat: ['warn-cat', 1], dog: ['warn-dog', 1], spider: ['warn-spider', 0.8], centipede: ['warn-centipede', 1], lizard: ['warn-lizard', 0.9], basilisk: ['warn-basilisk', 0.8], rattler: ['warn-rattler', 1], scorpion: ['warn-scorpion', 0.9], salamander: ['warn-salamander', 0.9], beetle: ['warn-beetle', 0.8], toad: ['warn-toad', 1], eel: ['warn-eel', 0.9], otter: ['warn-otter', 0.9], hare: ['warn-hare', 0.8], tahr: ['warn-tahr', 1], crab: ['warn-crab', 0.9], octopus: ['warn-octopus', 0.9], wasp: ['warn-wasp', 0.7], weasel: ['warn-weasel', 0.9], croc: ['roar-croc', 0.45], cobra: ['roar-cobra', 0.45], boar: ['roar-boar', 0.45], matriarch: ['roar-matriarch', 0.4], bighog: ['roar-bighog', 0.45], stag: ['roar-stag', 0.4], whitepossum: ['roar-whitepossum', 0.4], goat: ['roar-goat', 0.45], ferret: ['roar-ferret', 0.4], wallaby: ['roar-wallaby', 0.45],
};

/** What enemies may ask of the game scene. */
export interface EnemyHost {
  /** How hard this run is. Fixed for as long as the scene lives. */
  readonly difficulty: Difficulty;
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number, texture?: string): void;
  /** A hit was mostly blocked (spines): show it. */
  blocked(x: number, y: number): void;
  /** Boss ground-pound: hurts the kiwi if inside the radius, and says whether it did. `light`: not a boss, so the earth doesn't shake. */
  bossStomp(x: number, y: number, radius: number, damage: number, light?: boolean): boolean;
  /** Pushes the kiwi away from a point, about this far. */
  shoveKiwi(from: Target, px: number): void;
  /** In the middle of a dodge? */
  kiwiDodging(): boolean;
  /** How many leeches hang on to the kiwi. */
  grips(): number;
  /** Boss calls in minions (rats by default) around a point; returns how many came. */
  bossSummon(x: number, y: number, count: number, kind?: EnemyKind): number;
  /** Rocks come down around the kiwi, the first one close. */
  dropRocks(count: number): void;
  /** The light shrinks back for a while (only where it is dark). */
  dimLights(ms: number): void;
  /** The geyser closest to a point, if this map has any. */
  nearestVent(to: Target): Target | null;
  /** The `n` geysers around the kiwi start to bubble and go off in `ms`; returns where they are. */
  wakeVents(n: number, ms: number): Target[];
  /** A ring of water rolls out from here. */
  ringWave(x: number, y: number): void;
  /** How many of `kind` (rats by default) are on the map right now. */
  ratsAlive(kind?: EnemyKind): number;
  /** Pools of light on the map: some fear them. */
  poolsOfLight(): readonly Light[];
  /** Nothing solid at this spot? */
  clearAt(x: number, y: number): boolean;
  /** Puddles on this map, if it has any. */
  puddles(): readonly { x: number; y: number; r: number }[];
  /** A shock through everything in this circle. Says whether the kiwi got it. */
  electrify(x: number, y: number, radius: number, damage: number): boolean;
  /** Its feet have gone to sleep. */
  numbKiwi(mul: number, ms: number): void;
  /** Got hold of it: it hardly moves until a dodge breaks it free. */
  holdKiwi(mul: number, ms: number): void;
  /** A snowball starts to roll, and flattens whoever is in the way. */
  rollBall(from: Target, angle: number): void;
  /** Ink flies to `to`, in `ms`, and leaves a puddle there. */
  throwInk(from: Target, to: Target, ms: number): void;
  /** A puddle of ink that slows the kiwi. */
  inkPool(x: number, y: number, radius: number, ms: number): void;
  /** The way a shot of the kiwi's is flying that is about to hit this one, if there is any this close. */
  shotComing(at: Target, px: number): number | null;
  /** The nearest pile of leaves with room in it. */
  pileNear(at: Target, px: number): Target | null;
  /** Into the pile it stands at. */
  hideInPile(e: Enemy): boolean;
  /** Hurts the kiwi if it is this close to the line, and says whether it was. */
  hitAlong(from: Target, to: Target, reach: number, damage: number): boolean;
  /** A tongue shoots out to `to` and back, in `ms`. */
  emitTongue(from: Target, to: Target, ms: number): void;
  /** Something is about to go off here, friend or foe. */
  fuse(x: number, y: number, radius: number, ms: number, damage: number, enemyDamage: number): void;
  /** Plays a sound where the enemy is. */
  playAt(name: SfxName, x: number, y: number, gain?: number): void;
  /** Announces a visual effect (warning rings) so every view can show it. */
  emitView(e: ViewEvent): void;
}

/**
 * Base predator. Pooled: create once, then spawn() to reuse.
 * Subclasses override think() for their behaviour; the base handles hit flash, knockback stun and death.
 */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  health: Health;
  readonly contact: Cooldown;
  /** Current speed, after the wave's multiplier. */
  speed: number;
  private flashUntil = 0;
  protected stunnedUntil = 0;
  /** Shows "!" before an attack, or stars while dazed. */
  private statusIcon: Phaser.GameObjects.Image;
  private dazedUntil = 0;
  private detour = new Detour();
  /** True while it can't be hit or touched (the Stoat Warlord underground). */
  untargetable = false;
  /** Set by the scene each frame: 1 normally, lower while wading through the tide. */
  terrainMul = 1;
  private errand: Errand | null = null;
  /** Set for a wanted one: its own name, shown over its health. */
  alias: string | null = null;
  /** 1 for most; a wanted predator is bigger than its kind. */
  size = 1;
  /** Share of the damage that gets through (guards shield their leader). */
  shield = 1;
  /** Running off now that the goal is settled: harmless, and out of reach. */
  leaving = false;
  /** Height above the ground, in 3D units: leaping, climbing. */
  lift = 0;
  /** Thrown into the air: where from and to, and since when. */
  private flight: { from: Target; to: Target; start: number; end: number; dazeMs: number; spin: number } | null = null;
  /** Waiting out of sight in a pile of leaves. */
  stowed = false;
  /** After a lantern instead of the kiwi just now. */
  lured = false;
  private warnRing?: Phaser.GameObjects.Arc;
  /** On fire: hurt by this much every BURN_TICK_MS. */
  private burn = { damage: 0, until: 0, next: 0, stacks: 0 };
  private chillUntil = 0;
  private chillMul = 1;
  private chillFactor = 1;
  private chillTinted = false;
  private chillTint = FROST;
  /** Snow on it: at so many hits it freezes solid. */
  private rime = { hits: 0, last: 0, safeUntil: 0 };
  private frozenUntil = 0;

  constructor(scene: Phaser.Scene, texture: string, readonly stats: EnemyStats) {
    super(scene, 0, 0, texture);
    this.health = new Health(stats.maxHealth);
    this.contact = new Cooldown(stats.contactIntervalMs);
    this.speed = stats.speed;
    this.statusIcon = scene.add.image(0, 0, 'alert').setDepth(40).setVisible(false);
  }

  get kind() {
    return this.stats.kind;
  }

  /** The icon over its head, for views: "!" before an attack, stars while dazed. */
  get status(): StatusIcon {
    if (!this.statusIcon.visible) return null;
    return this.statusIcon.texture.key === 'dizzy' ? 'dizzy' : 'alert';
  }

  /** True while winding up an attack (the "!" is showing). */
  get telegraphing(): boolean {
    return this.statusIcon.visible && this.statusIcon.texture.key === 'alert';
  }

  /** Born to this kind of ground: bog and quicksand don't hold it. */
  get native(): boolean {
    return false;
  }

  /** Neither lava nor flames do anything to it. */
  get fireproof(): boolean {
    return false;
  }

  /** Lightning doesn't hurt it: quite the opposite. */
  get livewire(): boolean {
    return false;
  }

  /** A geyser is its idea of fun: goes up unhurt, and comes down by the kiwi. */
  get ridesGeysers(): boolean {
    return false;
  }

  /** In the air, over trees and rocks. */
  get flies(): boolean {
    return false;
  }

  /** How it gets on in the tide, where most wade: this many times its usual speed. 0: it wades. */
  get swims(): number {
    return 0;
  }

  /** Hanging on to the kiwi right now (leeches). */
  get gripping(): boolean {
    return false;
  }

  /** Hangs on behind another, and doesn't count by itself. */
  get piece(): boolean {
    return false;
  }

  /** How many go before it in a chain. */
  get link(): number {
    return 0;
  }

  /** Does beating it now finish a whole animal? */
  get wholeKill(): boolean {
    return true;
  }

  /** Points for beating it. */
  get worth(): number {
    return this.stats.score;
  }

  /** A loud noise. Returns true if it brought something down from the ceiling. */
  startle(_now: number): boolean {
    return false;
  }

  /** Something got under its shell, or a blast hit it. */
  crack(_now: number): void {}

  /** It touched the kiwi, and it hurt. */
  onTouch(_now: number): void {}

  /** Damage dealt on touching the kiwi; lunging enemies hit harder. */
  get contactDamage(): number {
    return this.stats.contactDamage;
  }

  /** Activates a pooled enemy. Multipliers come from the current wave. */
  spawn(x: number, y: number, healthMul: number, speedMul: number, now: number): void {
    this.enableBody(true, x, y, true, true);
    this.health = new Health(Math.round(this.stats.maxHealth * healthMul));
    this.speed = this.stats.speed * speedMul;
    this.stunnedUntil = 0;
    this.flashUntil = 0;
    this.dazedUntil = 0;
    this.detour.reset();
    this.untargetable = false;
    this.lift = 0;
    this.flight = null;
    this.stowed = false;
    this.burn.until = 0;
    this.errand = null;
    this.alias = null;
    this.size = 1;
    this.shield = 1;
    this.leaving = false;
    this.scene.tweens.killTweensOf(this);
    this.setAlpha(1);
    this.chillUntil = 0;
    this.rime = { hits: 0, last: 0, safeUntil: 0 };
    this.frozenUntil = 0;
    this.chillFactor = 1;
    this.chillTinted = false;
    this.clearTint();
    this.setScale(1);
    this.setDepth(8);
    this.showAlert(false);
    const body = this.body as Phaser.Physics.Arcade.Body;
    const r = this.stats.radius;
    body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    body.setCollideWorldBounds(true);
    body.checkCollision.none = false;
    this.onSpawn(now);
  }

  /** Called once per frame by the scene. */
  tick(target: Target, now: number): void {
    if (!this.active) return;
    if (this.stowed) return this.halt();
    if (this.flashUntil && now >= this.flashUntil) {
      this.clearTint();
      this.chillTinted = false;
      this.flashUntil = 0;
    }
    // Frost: slower, and tinted icy blue while it lasts.
    const chilled = now < this.chillUntil;
    this.chillFactor = chilled ? this.chillMul : 1;
    if (!this.flashUntil && chilled !== this.chillTinted) {
      if (chilled) this.setTint(this.chillTint);
      else this.clearTint();
      this.chillTinted = chilled;
    }
    if (this.dazedUntil && now >= this.dazedUntil) {
      this.dazedUntil = 0;
      this.statusIcon.setVisible(false);
    }
    if (this.statusIcon.visible) {
      this.statusIcon.setPosition(this.x, this.y - this.stats.radius - 16);
      if (this.dazedUntil) this.statusIcon.setRotation(now / 150);
    }
    if (this.flight) return this.fly(this.flight, now);
    if (now < this.frozenUntil) return this.halt();
    if (now < this.stunnedUntil) return; // keep sliding from the knockback
    if (this.errand) this.runErrand(this.errand, now);
    else this.think(target, now);
  }

  /** A geyser throws it: up, over everything, and down at `to`, where it needs a moment. */
  launch(to: Target, ms: number, dazeMs: number, now: number): void {
    if (!this.active || this.leaving || this.flight) return;
    this.onKnocked(now);
    this.flight = { from: { x: this.x, y: this.y }, to, start: now, end: now + ms, dazeMs, spin: this.rotation };
    this.untargetable = true;
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = true;
  }

  private fly(f: NonNullable<typeof this.flight>, now: number): void {
    this.halt();
    const t = Math.min(1, (now - f.start) / (f.end - f.start));
    const up = Math.sin(t * Math.PI);
    this.setPosition(f.from.x + (f.to.x - f.from.x) * t, f.from.y + (f.to.y - f.from.y) * t);
    this.lift = up * 5;
    this.setScale(1 + up * 0.3);
    this.setRotation(f.spin + t * Math.PI * 2);
    if (t < 1) return;
    this.flight = null;
    this.lift = 0;
    this.setScale(1);
    this.untargetable = this.leaving;
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = false;
    this.daze(f.dazeMs, now);
  }

  /** Struck by lightning. */
  shock(ms: number, now: number): void {
    this.daze(ms, now);
  }

  /** Sends it somewhere else, or back to hunting (null). */
  send(errand: Errand | null, now: number): void {
    if (this.leaving) return;
    if (errand && !this.errand) this.onKnocked(now); // forgets about an attack it was winding up
    this.errand = errand;
  }

  /** Makes it the wanted one: bigger, under its own name. */
  promote(name: string): void {
    this.alias = name;
    this.size = WANTED_SIZE[this.kind] ?? 1.5;
    this.setScale(1);
  }

  /** Can't be seen, hit or touched until reveal(). */
  hide(): void {
    this.untargetable = true;
    this.setVisible(false);
    this.dazedUntil = 0;
    this.statusIcon.setVisible(false);
  }

  reveal(): void {
    this.untargetable = false;
    this.setVisible(true);
  }

  /** Hides it at a spot, where it waits without moving until unstow(). */
  stow(x: number, y: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.reset(x, y);
    body.checkCollision.none = true;
    this.hide();
    this.stowed = true;
  }

  unstow(): void {
    if (!this.stowed) return;
    this.stowed = false;
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = false;
    this.reveal();
  }

  /** Ember Blaster: burns for `ms`. Hit again, it only burns on for longer. */
  ignite(damage: number, ms: number, now: number): void {
    if (this.fireproof) return;
    if (now >= this.burn.until) this.burn.next = now + BURN_TICK_MS;
    this.burn.damage = Math.max(now < this.burn.until ? this.burn.damage : 0, damage);
    this.burn.until = now + ms;
    this.burn.stacks = 0;
  }

  /** Blowgun: every dart adds its share, up to `most` of them. */
  poison(damage: number, ms: number, most: number, now: number): void {
    const had = now < this.burn.until ? this.burn.stacks : 0;
    if (!had) this.burn.next = now + BURN_TICK_MS;
    this.burn.stacks = Math.min(most, had + 1);
    this.burn.damage = damage * this.burn.stacks;
    this.burn.until = now + ms;
  }

  get poisoned(): boolean {
    return this.burning && this.burn.stacks > 0;
  }

  get burning(): boolean {
    return this.burn.until > 0;
  }

  /** What the fire costs it this frame: usually nothing. */
  burnNow(now: number): number {
    if (!this.burn.until || now < this.burn.next) return 0;
    if (now > this.burn.until + 1) {
      this.burn.until = 0;
      return 0;
    }
    this.burn.next += BURN_TICK_MS;
    return this.burn.damage;
  }

  /** The goal is settled: it runs for the nearest edge and is gone. */
  retreat(now: number, ms: number): void {
    if (!this.active || this.leaving) return;
    this.unstow();
    const toEdge = [{ x: -200, y: this.y }, { x: WORLD.width + 200, y: this.y }, { x: this.x, y: -200 }, { x: this.x, y: WORLD.height + 200 }];
    const gap = [this.x, WORLD.width - this.x, this.y, WORLD.height - this.y];
    this.send({ to: toEdge[gap.indexOf(Math.min(...gap))], speedMul: 1.6 }, now);
    this.leaving = true;
    this.untargetable = true;
    this.setVisible(true);
    this.statusIcon.setVisible(false);
    this.scene.tweens.add({ targets: this, alpha: 0, delay: ms * 0.6, duration: ms * 0.4, onComplete: () => this.disableBody(true, true) });
  }

  /** Sizes are written for its kind; a wanted one is bigger throughout. */
  setScale(x: number, y = x): this {
    return super.setScale(x * (this.size ?? 1), y * (this.size ?? 1));
  }

  /** Shoves the enemy along `angle`; it stops acting for `stunMs` (both scaled by knockback resistance). */
  knock(angle: number, speed: number, stunMs: number, now: number, minTaken = 0): void {
    const push = speed * Math.max(this.stats.knockbackTaken, minTaken);
    if (!this.active || push <= 0) return;
    this.scene.physics.velocityFromRotation(angle, push, this.velocity);
    this.stunnedUntil = Math.max(this.stunnedUntil, now + stunMs * this.stats.knockbackTaken);
    this.onKnocked(now);
  }

  /** Frost Flinger: move at `mul` of normal speed for `ms`. Immovable enemies (bosses) feel half of it. */
  chill(mul: number, ms: number, now: number, tint = FROST): void {
    this.chillTint = tint;
    const resist = this.stats.knockbackTaken === 0 ? 0.5 : 1;
    this.chillMul = 1 - (1 - mul) * resist;
    this.chillUntil = Math.max(this.chillUntil, now + ms);
  }

  /** Snow Blower: enough of it in a row, and it stands there like a block of ice. True when that happens. */
  frost(hits: number, ms: number, now: number): boolean {
    if (!this.active || this.stats.knockbackTaken <= 0 || now < this.rime.safeUntil) return false;
    this.rime.hits = now - this.rime.last < 700 ? this.rime.hits + 1 : 1;
    this.rime.last = now;
    if (this.rime.hits < hits) return false;
    this.rime = { hits: 0, last: 0, safeUntil: now + ms + 2200 };
    this.stunnedUntil = Math.max(this.stunnedUntil, now + ms);
    this.frozenUntil = now + ms;
    this.chill(0.6, ms + 500, now);
    this.halt();
    this.onKnocked(now);
    return true;
  }

  isFrozen(now: number): boolean {
    return this.active && now < this.frozenUntil;
  }

  /** Carried along by the wind, the ground or a whirl of sand. */
  drag(dx: number, dy: number): void {
    if (this.active && !this.untargetable && !this.flight) this.setPosition(this.x + dx, this.y + dy);
  }

  /** Stops the enemy for `ms` regardless of resistance, with stars over its head. */
  daze(ms: number, now: number): void {
    if (!this.active) return;
    this.stunnedUntil = Math.max(this.stunnedUntil, now + ms);
    this.dazedUntil = Math.max(this.dazedUntil, now + ms);
    this.statusIcon.setTexture('dizzy').setRotation(0).setVisible(true).setPosition(this.x, this.y - this.stats.radius - 16);
    this.onKnocked(now);
  }

  /**
   * Returns true if this hit killed the enemy. `fromAngle` is the direction the shot was travelling,
   * when known (used by enemies that block hits from the front).
   */
  takeHit(damage: number, now: number, _fromAngle?: number): boolean {
    if (this.shield < 1) this.host.blocked(this.x, this.y);
    const died = this.health.damage(damage * this.shield);
    if (died) {
      this.die();
    } else {
      this.setTintFill(0xffffff);
      this.flashUntil = now + FEEL.hitFlashMs;
    }
    return died;
  }

  /** The scene calls this every frame the enemy pushes against a tree, rock or log. */
  onHitObstacle(now: number, _obstacle?: { x: number; y: number }): void {
    this.detour.blocked(now);
  }

  // --- for subclasses ---

  protected onSpawn(_now: number): void {}
  protected onDeath(): void {}
  protected onKnocked(_now: number): void {}

  protected runErrand(errand: Errand, now: number): void {
    this.chaseToward(errand.to, this.speed * errand.speedMul, now);
  }

  /** Default behaviour: run at the target. */
  protected think(target: Target, now: number): void {
    this.chaseToward(target, this.speed, now);
  }

  /** Heads for the target, sliding round trees and logs on the way (see Detour). */
  protected chaseToward(target: Target, speed: number, now: number, extraAngle = 0): void {
    const r = this.stats.radius + 2;
    const atMapEdge = this.x <= r || this.y <= r || this.x >= WORLD.width - r || this.y >= WORLD.height - r;
    const detour = this.detour.offset(now, this, atMapEdge);
    this.moveAt(this.angleTo(target) + (detour !== 0 ? detour : extraAngle), speed);
  }

  protected get velocity(): Phaser.Math.Vector2 {
    return (this.body as Phaser.Physics.Arcade.Body).velocity;
  }

  protected angleTo(t: Target): number {
    return Phaser.Math.Angle.Between(this.x, this.y, t.x, t.y);
  }

  /** Where something will be in so many seconds, if it keeps going the way it goes. */
  protected aheadOf(t: Target & { body?: unknown }, seconds: number): Target {
    const v = (t.body as { velocity?: Target } | null | undefined)?.velocity;
    return { x: t.x + (v?.x ?? 0) * seconds, y: t.y + (v?.y ?? 0) * seconds };
  }

  protected distanceTo(t: Target): number {
    return Phaser.Math.Distance.Between(this.x, this.y, t.x, t.y);
  }

  protected moveAt(angle: number, speed: number, face = true): void {
    this.scene.physics.velocityFromRotation(angle, speed * this.chillFactor * this.terrainMul, this.velocity);
    if (face) this.setRotation(angle);
  }

  protected halt(): void {
    this.velocity.set(0, 0);
  }

  protected showAlert(on: boolean): void {
    if (this.dazedUntil) return; // stars win over "!"
    if (on && !this.statusIcon.visible) this.warnSound();
    this.statusIcon.setTexture('alert').setRotation(0).setVisible(on).setPosition(this.x, this.y - this.stats.radius - 16);
  }

  /** Heard when the "!" appears, so an attack from off the screen gives itself away. */
  protected warnSound(): void {
    const name = WARN[this.kind];
    if (name) this.host.playAt(name[0], this.x, this.y, name[1]);
  }

  protected get host(): EnemyHost {
    return this.scene as unknown as EnemyHost;
  }

  /** A red circle on the ground: be elsewhere by `until`. */
  protected warnCircle(x: number, y: number, radius: number, now: number, until: number): void {
    this.clearCircle();
    const ring = this.scene.add.circle(x, y, radius, WARNING, 0.18).setStrokeStyle(3, WARNING, 0.9).setDepth(6);
    ring.setScale(0.1);
    this.scene.tweens.add({ targets: ring, scale: 1, duration: until - now, ease: 'Sine.Out' });
    this.warnRing = ring;
    this.host.emitView({ type: 'ring', id: idOf(ring), x, y, radius, color: WARNING, grow: true, untilMs: until });
  }

  protected clearCircle(): void {
    if (!this.warnRing) return;
    this.host.emitView({ type: 'ringEnd', id: idOf(this.warnRing) });
    this.scene.tweens.killTweensOf(this.warnRing);
    this.warnRing.destroy();
    this.warnRing = undefined;
  }

  private die(): void {
    this.onDeath();
    this.dazedUntil = 0;
    this.statusIcon.setVisible(false);
    const puff = this.scene.add.circle(this.x, this.y, this.stats.radius, 0xdddddd, 0.7).setDepth(7);
    this.scene.tweens.add({ targets: puff, scale: 2, alpha: 0, duration: 220, onComplete: () => puff.destroy() });
    this.disableBody(true, true);
  }
}
