import Phaser from 'phaser';
import { DODGE, FEEL, KIWI } from '../config/balance';
import { Health } from '../systems/health';
import { Dash, dashDirection } from '../systems/abilities';
import { aimAngle, velocityFromKeys, type Vec2 } from '../systems/movement';
import { slide } from '../systems/terrain';

export interface KiwiControls {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
}

export class Kiwi extends Phaser.Physics.Arcade.Sprite {
  readonly health: Health;
  readonly dash: Dash;
  private invulnerableUntil = 0;
  private moveDir: Vec2 = { x: 0, y: 0 };
  private nextGhostAt = 0;
  /** Set by the touch controls: where to walk, length 0 to 1. The keys win if any is pressed. */
  stick: Vec2 = { x: 0, y: 0 };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private controls: KiwiControls,
    maxHealth = KIWI.maxHealth,
    dashCharges = 1,
  ) {
    super(scene, x, y, 'kiwi');
    this.health = new Health(maxHealth);
    this.dash = new Dash(DODGE.distancePx, DODGE.maxDurationMs, DODGE.cooldownMs, dashCharges);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(10);
    this.setCollideWorldBounds(true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(KIWI.radius, 22 - KIWI.radius, 22 - KIWI.radius);
  }

  /**
   * Moves from keys (or the current dash) and turns to face the aim point (world coordinates).
   * `iceGrip` set: on ice, so velocity eases toward the keys instead of snapping (sliding).
   */
  updateControl(aimX: number, aimY: number, now: number, iceGrip: number | null = null, dtMs = 16, speedMul = 1): void {
    const full = KIWI.speed * speedMul;
    let v = velocityFromKeys(
      {
        up: this.controls.up.isDown,
        down: this.controls.down.isDown,
        left: this.controls.left.isDown,
        right: this.controls.right.isDown,
      },
      full,
    );
    if (!v.x && !v.y) v = { x: this.stick.x * full, y: this.stick.y * full };
    this.moveDir = v;

    this.dash.travelled(this);
    if (this.dash.isActive(now)) {
      const d = this.dash.direction;
      this.setVelocity(d.x * DODGE.speed, d.y * DODGE.speed);
      if (now >= this.nextGhostAt) {
        this.nextGhostAt = now + DODGE.ghostEveryMs;
        this.leaveGhost();
      }
    } else if (iceGrip !== null) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      const s = slide(body.velocity, v, iceGrip, dtMs);
      this.setVelocity(s.x, s.y);
    } else {
      this.setVelocity(v.x, v.y);
    }

    const angle = aimAngle({ x: this.x, y: this.y }, { x: aimX, y: aimY });
    this.setRotation(angle);
    // Keep the kiwi upright-ish: flip instead of drawing it upside down when aiming left.
    this.setFlipY(Math.abs(angle) > Math.PI / 2);

    // Blink while invulnerable after a hit.
    this.setAlpha(now < this.invulnerableUntil && Math.floor(now / 60) % 2 === 0 ? 0.4 : 1);
  }

  /** Dashes where the kiwi is moving, or toward the crosshair if standing still. */
  tryDodge(now: number): boolean {
    return this.dash.tryStart(now, this, dashDirection(this.moveDir, this.rotation));
  }

  isInvulnerable(now: number): boolean {
    return now < this.invulnerableUntil || this.dash.isActive(now);
  }

  grantInvulnerability(ms: number, now: number): void {
    this.invulnerableUntil = Math.max(this.invulnerableUntil, now + ms);
  }

  /** Applies damage unless dashing or in the post-hit grace window. Returns true if the kiwi died. */
  takeHit(damage: number, now: number): boolean {
    if (this.isInvulnerable(now) || this.health.isDead) return false;
    this.invulnerableUntil = now + FEEL.kiwiInvulnerableMs;
    this.scene.cameras.main.shake(FEEL.kiwiHitShakeMs, FEEL.kiwiHitShakeIntensity);
    return this.health.damage(damage);
  }

  /** Where bullets leave: the tip of the beak. */
  muzzle(): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      this.x + Math.cos(this.rotation) * 30,
      this.y + Math.sin(this.rotation) * 30,
    );
  }

  private leaveGhost(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, 'kiwi')
      .setRotation(this.rotation)
      .setFlipY(this.flipY)
      .setDepth(9)
      .setAlpha(0.45)
      .setTint(0xcfe8ff);
    this.scene.tweens.add({ targets: ghost, alpha: 0, duration: 220, onComplete: () => ghost.destroy() });
  }
}
