import Phaser from 'phaser';
import { KIWI } from '../config/balance';
import { aimAngle, velocityFromKeys } from '../systems/movement';

export interface KiwiControls {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
}

export class Kiwi extends Phaser.Physics.Arcade.Sprite {
  health = KIWI.maxHealth;
  readonly maxHealth = KIWI.maxHealth;

  constructor(scene: Phaser.Scene, x: number, y: number, private controls: KiwiControls) {
    super(scene, x, y, 'kiwi');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(10);
    this.setCollideWorldBounds(true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(KIWI.radius, 22 - KIWI.radius, 22 - KIWI.radius);
  }

  /** Moves from keys and turns to face the aim point (world coordinates). */
  updateControl(aimX: number, aimY: number): void {
    const v = velocityFromKeys(
      {
        up: this.controls.up.isDown,
        down: this.controls.down.isDown,
        left: this.controls.left.isDown,
        right: this.controls.right.isDown,
      },
      KIWI.speed,
    );
    this.setVelocity(v.x, v.y);

    const angle = aimAngle({ x: this.x, y: this.y }, { x: aimX, y: aimY });
    this.setRotation(angle);
    // Keep the kiwi upright-ish: flip instead of drawing it upside down when aiming left.
    this.setFlipY(Math.abs(angle) > Math.PI / 2);
  }

  /** Where bullets leave: the tip of the beak. */
  muzzle(): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      this.x + Math.cos(this.rotation) * 30,
      this.y + Math.sin(this.rotation) * 30,
    );
  }
}
