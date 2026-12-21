import Phaser from 'phaser';
import { PICKUPS, type PickupKind } from '../config/balance';

/** A collectible lying on the map. Bobs, blinks before it disappears, collected by walking over it. */
export class Pickup extends Phaser.Physics.Arcade.Image {
  private expiresAt = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly kind: PickupKind,
    now: number,
  ) {
    super(scene, x, y, `pickup-${kind}`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.expiresAt = now + PICKUPS.lifetimeMs;
    this.setDepth(7);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(PICKUPS.radius, this.width / 2 - PICKUPS.radius, this.height / 2 - PICKUPS.radius);
    body.setAllowGravity(false);
    scene.tweens.add({ targets: this, scale: 1.12, yoyo: true, repeat: -1, duration: 450, ease: 'Sine.InOut' });
    // Pop in.
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 250 });
  }

  /** Returns false once it has expired (and destroys itself). */
  tick(now: number): boolean {
    const left = this.expiresAt - now;
    if (left <= 0) {
      this.destroy();
      return false;
    }
    if (left < PICKUPS.blinkMs) this.setVisible(Math.floor(now / 120) % 2 === 0);
    return true;
  }
}
