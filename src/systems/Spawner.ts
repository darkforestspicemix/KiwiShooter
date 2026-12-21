import Phaser from 'phaser';
import { SPAWNER, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { Cooldown } from './cooldown';
import { pickSpawnPoint } from './spawnPoint';

/** Drops enemies into the world on a timer, away from the kiwi and out of obstacles. */
export class Spawner {
  private timer = new Cooldown(SPAWNER.intervalMs);

  constructor(
    private group: Phaser.Physics.Arcade.Group,
    private obstacles: Phaser.Physics.Arcade.StaticGroup,
    private rng: () => number,
  ) {}

  update(now: number, kiwi: { x: number; y: number }): void {
    if (this.group.countActive(true) >= SPAWNER.maxAlive) return;
    if (!this.timer.tryUse(now)) return;
    const p = pickSpawnPoint(
      this.rng,
      { width: WORLD.width, height: WORLD.height, margin: 40 },
      kiwi,
      SPAWNER.minDistanceFromKiwi,
      (pt) => this.isClear(pt.x, pt.y),
    );
    if (!p) return;
    const enemy = this.group.get(p.x, p.y) as Enemy | null;
    enemy?.spawn(p.x, p.y);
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
