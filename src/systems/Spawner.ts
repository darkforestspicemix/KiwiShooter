import Phaser from 'phaser';
import { ENEMY_MIX, SPAWNER, WORLD, type EnemyKind } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { Rat } from '../entities/Rat';
import { Cat } from '../entities/Cat';
import { Possum } from '../entities/Possum';
import { Dog } from '../entities/Dog';
import type { Vec2 } from './movement';
import { pickSpawnPoint } from './spawnPoint';
import { pickEnemyKind } from './behaviours';
import type { WaveSpec } from './waves';

const FACTORIES: Record<EnemyKind, (scene: Phaser.Scene) => Enemy> = {
  rat: (s) => new Rat(s),
  cat: (s) => new Cat(s),
  possum: (s) => new Possum(s),
  dog: (s) => new Dog(s),
};

/** Places enemies away from the kiwi and clear of obstacles, reusing pooled ones per kind. */
export class Spawner {
  private pools: Record<EnemyKind, Enemy[]> = { rat: [], cat: [], possum: [], dog: [] };

  constructor(
    private scene: Phaser.Scene,
    private group: Phaser.Physics.Arcade.Group,
    private obstacles: Phaser.Physics.Arcade.StaticGroup,
    private rng: () => number,
  ) {}

  /**
   * Spawns the next arrival: a pack of up to `size` rats, or a single other predator.
   * Returns how many enemies were placed.
   */
  spawnPack(size: number, spec: WaveSpec, kiwi: Vec2): number {
    const kind = pickEnemyKind(spec.wave, this.rng, ENEMY_MIX);
    const count = kind === 'rat' ? size : 1;
    const centre = pickSpawnPoint(
      this.rng,
      { width: WORLD.width, height: WORLD.height, margin: 40 },
      kiwi,
      SPAWNER.minDistanceFromKiwi,
      (pt) => this.isClear(pt.x, pt.y),
    );
    if (!centre) return 0;

    let placed = 0;
    for (let i = 0; i < count; i++) {
      const p = i === 0 ? centre : this.nearby(centre);
      if (!p) continue;
      this.obtain(kind).spawn(p.x, p.y, spec.healthMul, spec.speedMul, this.scene.time.now);
      placed++;
    }
    return placed;
  }

  private obtain(kind: EnemyKind): Enemy {
    const pool = this.pools[kind];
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

  private isClear(x: number, y: number): boolean {
    const min = SPAWNER.clearanceFromObstacles;
    // Use collision bodies, not sprite bounds: tree canopies are walk-under decoration.
    return !this.obstacles.getChildren().some((o) => {
      const b = (o as Phaser.Physics.Arcade.Image).body as Phaser.Physics.Arcade.StaticBody;
      return x > b.x - min && x < b.right + min && y > b.y - min && y < b.bottom + min;
    });
  }
}
