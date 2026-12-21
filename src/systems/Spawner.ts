import Phaser from 'phaser';
import { SPAWNER, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import type { Vec2 } from './movement';
import { pickSpawnPoint } from './spawnPoint';
import type { WaveSpec } from './waves';

/** Places packs of enemies away from the kiwi and clear of obstacles. Timing is the WaveManager's job. */
export class Spawner {
  constructor(
    private group: Phaser.Physics.Arcade.Group,
    private obstacles: Phaser.Physics.Arcade.StaticGroup,
    private rng: () => number,
  ) {}

  /** Spawns up to `size` enemies around one point. Returns how many were placed. */
  spawnPack(size: number, spec: WaveSpec, kiwi: Vec2): number {
    const centre = pickSpawnPoint(
      this.rng,
      { width: WORLD.width, height: WORLD.height, margin: 40 },
      kiwi,
      SPAWNER.minDistanceFromKiwi,
      (pt) => this.isClear(pt.x, pt.y),
    );
    if (!centre) return 0;

    let placed = 0;
    for (let i = 0; i < size; i++) {
      const p = i === 0 ? centre : this.nearby(centre);
      if (!p) continue;
      const enemy = this.group.get(p.x, p.y) as Enemy | null;
      if (!enemy) break; // pool exhausted
      enemy.spawn(p.x, p.y, spec.healthMul, spec.speedMul);
      placed++;
    }
    return placed;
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
