import Phaser from 'phaser';
import { BUSH_MIX, CENTIPEDE, ENEMIES, MOST_AT_ONCE, PACK_KINDS, SKITTER, SPAWNER, WORLD, type EnemyKind, type EnemyMixEntry } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { Rat } from '../entities/Rat';
import { Cat } from '../entities/Cat';
import { Possum } from '../entities/Possum';
import { Dog } from '../entities/Dog';
import { Boar } from '../entities/Boar';
import { Stoat } from '../entities/Stoat';
import { Matriarch } from '../entities/Matriarch';
import { Hedgehog } from '../entities/Hedgehog';
import { Bighog } from '../entities/Bighog';
import { Goat } from '../entities/Goat';
import { Ferret } from '../entities/Ferret';
import { Wallaby } from '../entities/Wallaby';
import { Centipede } from '../entities/Centipede';
import { Skitter } from '../entities/Skitter';
import { Spider } from '../entities/Spider';
import { Leech } from '../entities/Leech';
import { Lizard } from '../entities/Lizard';
import { Basilisk } from '../entities/Basilisk';
import { Croc } from '../entities/Croc';
import { Rattler } from '../entities/Rattler';
import { Viper } from '../entities/Viper';
import { Scorpion } from '../entities/Scorpion';
import { Cobra } from '../entities/Cobra';
import { Salamander } from '../entities/Salamander';
import { Beetle } from '../entities/Beetle';
import { Toad } from '../entities/Toad';
import { Dartfrog } from '../entities/Dartfrog';
import { Eel } from '../entities/Eel';
import { Otter } from '../entities/Otter';
import { Hare } from '../entities/Hare';
import { Tahr } from '../entities/Tahr';
import { Crab } from '../entities/Crab';
import { Octopus } from '../entities/Octopus';
import { Jellyfish } from '../entities/Jellyfish';
import { Wasp } from '../entities/Wasp';
import { Weasel } from '../entities/Weasel';
import { Stag } from '../entities/Stag';
import { WhitePossum } from '../entities/WhitePossum';
import type { Vec2 } from './movement';
import { pickSpawnPoint } from './spawnPoint';
import { pickEnemyKind } from './behaviours';
import type { WaveSpec } from './waves';

const FACTORIES: Record<EnemyKind, (scene: Phaser.Scene) => Enemy> = {
  rat: (s) => new Rat(s),
  cat: (s) => new Cat(s),
  possum: (s) => new Possum(s),
  dog: (s) => new Dog(s),
  boar: (s) => new Boar(s),
  stoat: (s) => new Stoat(s),
  matriarch: (s) => new Matriarch(s),
  hedgehog: (s) => new Hedgehog(s),
  bighog: (s) => new Bighog(s),
  stag: (s) => new Stag(s),
  whitepossum: (s) => new WhitePossum(s),
  goat: (s) => new Goat(s),
  ferret: (s) => new Ferret(s),
  wallaby: (s) => new Wallaby(s),
  skitter: (s) => new Skitter(s),
  spider: (s) => new Spider(s),
  centipede: (s) => new Centipede(s),
  leech: (s) => new Leech(s),
  lizard: (s) => new Lizard(s),
  basilisk: (s) => new Basilisk(s),
  croc: (s) => new Croc(s),
  rattler: (s) => new Rattler(s),
  viper: (s) => new Viper(s),
  scorpion: (s) => new Scorpion(s),
  cobra: (s) => new Cobra(s),
  salamander: (s) => new Salamander(s),
  beetle: (s) => new Beetle(s),
  toad: (s) => new Toad(s),
  dartfrog: (s) => new Dartfrog(s),
  eel: (s) => new Eel(s),
  otter: (s) => new Otter(s),
  hare: (s) => new Hare(s),
  tahr: (s) => new Tahr(s),
  crab: (s) => new Crab(s),
  octopus: (s) => new Octopus(s),
  jellyfish: (s) => new Jellyfish(s),
  wasp: (s) => new Wasp(s),
  weasel: (s) => new Weasel(s),
};

/** Places enemies away from the kiwi and clear of obstacles, reusing pooled ones per kind. */
export class Spawner {
  private pools = new Map<EnemyKind, Enemy[]>();
  /** Told of everyone who arrives with a wave or is called in by a boss. */
  onArrival?: (e: Enemy, called: boolean) => void;
  /** Which predators the current chapter draws from. */
  mix: EnemyMixEntry[] = BUSH_MIX;
  /** Something else to stay away from, besides the kiwi: the nest. */
  avoid: { at: Vec2; px: number } | null = null;

  constructor(
    private scene: Phaser.Scene,
    private group: Phaser.Physics.Arcade.Group,
    private obstacles: Phaser.Physics.Arcade.StaticGroup,
    private rng: () => number,
    private clock: () => number,
  ) {}

  /**
   * Spawns the next arrival: a pack of up to `size` rats, or a single other predator.
   * Returns how many of the wave's count they stand for.
   */
  spawnPack(size: number, spec: WaveSpec, kiwi: Vec2): number {
    const kind = pickEnemyKind(spec.wave, this.rng, this.mix.filter((m) => this.roomFor(m.kind)));
    const count = !PACK_KINDS.includes(kind) ? 1 : kind === 'skitter' ? size + SKITTER.packBonus : size;
    const centre = pickSpawnPoint(
      this.rng,
      { width: WORLD.width, height: WORLD.height, margin: 40 },
      kiwi,
      SPAWNER.minDistanceFromKiwi,
      (pt) => this.isClear(pt.x, pt.y) && (!this.avoid || Math.hypot(pt.x - this.avoid.at.x, pt.y - this.avoid.at.y) >= this.avoid.px),
    );
    if (!centre) return 0;

    let placed = 0;
    for (let i = 0; i < count; i++) {
      const p = i === 0 ? centre : this.nearby(centre);
      if (!p) continue;
      const e = this.place(kind, p.x, p.y, spec.healthMul, spec.speedMul);
      this.onArrival?.(e, false);
      placed++;
    }
    return Math.min(placed, size); // skitters are small: a few more of them come for the same price
  }

  /** Places the wave's boss well away from the kiwi, with extra room around it. Returns it, or null to retry. */
  spawnBoss(spec: WaveSpec, kiwi: Vec2, kind: EnemyKind = 'boar', bossSpeed = 1): Enemy | null {
    const p = pickSpawnPoint(
      this.rng,
      { width: WORLD.width, height: WORLD.height, margin: 80 },
      kiwi,
      SPAWNER.minDistanceFromKiwi,
      (pt) => this.isClear(pt.x, pt.y, 40),
    );
    if (!p) return null;
    const boss = this.obtain(kind);
    boss.spawn(p.x, p.y, spec.bossHealthMul, bossSpeed, this.clock());
    return boss;
  }

  /** Places a single predator with this much health, away from the kiwi. Returns it, or null if there was no room. */
  spawnOne(kind: EnemyKind, kiwi: Vec2, health: number, speedMul: number): Enemy | null {
    const p = pickSpawnPoint(this.rng, { width: WORLD.width, height: WORLD.height, margin: 80 }, kiwi, SPAWNER.minDistanceFromKiwi, (pt) => this.isClear(pt.x, pt.y, 10));
    if (!p) return null;
    return this.place(kind, p.x, p.y, health / ENEMIES[kind].maxHealth, speedMul);
  }

  /** Spawns `count` of `kind` in a ring around a point (boss summons). Returns how many were placed. */
  spawnAround(kind: EnemyKind, centre: Vec2, count: number, spec: WaveSpec): number {
    let placed = 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.rng() * 0.5;
      const x = Phaser.Math.Clamp(centre.x + Math.cos(a) * 75, 40, WORLD.width - 40);
      const y = Phaser.Math.Clamp(centre.y + Math.sin(a) * 75, 40, WORLD.height - 40);
      if (!this.isClear(x, y, -40)) continue; // summons may land close to trees
      // Called-in minions are weaker than wave enemies: only part of the wave's extra health.
      const healthMul = 1 + (spec.healthMul - 1) * SPAWNER.summonHealthShare;
      const e = this.place(kind, x, y, healthMul, spec.speedMul);
      this.onArrival?.(e, true);
      placed++;
    }
    return placed;
  }

  /** Some kinds take so much watching that only a few may be about at once. */
  private roomFor(kind: EnemyKind): boolean {
    const most = MOST_AT_ONCE[kind];
    return most === undefined || (this.pools.get(kind) ?? []).filter((e) => e.active && !e.piece).length < most;
  }

  /** Puts one on the map, with all it brings along. */
  private place(kind: EnemyKind, x: number, y: number, healthMul: number, speedMul: number): Enemy {
    const now = this.clock();
    const first = this.obtain(kind);
    first.spawn(x, y, healthMul, speedMul, now);
    if (first instanceof Centipede) {
      let ahead = first;
      const angle = this.rng() * Math.PI * 2;
      first.setRotation(angle);
      for (let i = 0; i < CENTIPEDE.pieces; i++) {
        const next = this.obtain(kind) as Centipede;
        next.spawn(x, y, (healthMul * CENTIPEDE.pieceHealth) / next.stats.maxHealth, speedMul, now);
        next.follow(ahead, angle);
        ahead = next;
      }
    }
    return first;
  }

  private obtain(kind: EnemyKind): Enemy {
    let pool = this.pools.get(kind);
    if (!pool) this.pools.set(kind, (pool = []));
    const free = pool.find((e) => !e.active);
    if (free) return free;
    const enemy = FACTORIES[kind](this.scene);
    this.group.add(enemy, true);
    pool.push(enemy);
    return enemy;
  }

  private nearby(c: Vec2): Vec2 | null {
    const spread = SPAWNER.packSpreadPx;
    for (let t = 0; t < 6; t++) {
      const x = Phaser.Math.Clamp(c.x + (this.rng() * 2 - 1) * spread, 40, WORLD.width - 40);
      const y = Phaser.Math.Clamp(c.y + (this.rng() * 2 - 1) * spread, 40, WORLD.height - 40);
      if (this.isClear(x, y)) return { x, y };
    }
    return null;
  }

  /** True if (x, y) is at least the spawn clearance (plus `extra`) away from every obstacle. */
  isClear(x: number, y: number, extra = 0): boolean {
    const min = SPAWNER.clearanceFromObstacles + extra;
    // Use collision bodies, not sprite bounds: tree canopies are walk-under decoration.
    return !this.obstacles.getChildren().some((o) => {
      const b = (o as Phaser.Physics.Arcade.Image).body as Phaser.Physics.Arcade.StaticBody;
      return x > b.x - min && x < b.right + min && y > b.y - min && y < b.bottom + min;
    });
  }
}
