import Phaser from 'phaser';

/** Pooled projectile. Deactivates itself after travelling its range. */
export class Bullet extends Phaser.Physics.Arcade.Image {
  damage = 0;
  /** Ricochets left (Pāua Disc). */
  bouncesLeft = 0;
  slowMul = 1;
  slowMs = 0;
  /** Fire it leaves behind (Ember Blaster). */
  burnDamage = 0;
  burnMs = 0;
  /** Sparks jump on from the first enemy it hits (Glow-worm Beam). */
  chain = 0;
  chainRange = 0;
  chainMul = 0;
  /** Bursts on the first thing it hits (Mud Popper). */
  splashRadius = 0;
  splashMul = 0;
  /** Poison instead of fire, adding up over this many hits (Blowgun). */
  venom = 0;
  /** Knocks enemy shots out of the air (Flax Whip). */
  parry = false;
  /** So many hits freeze an enemy solid (Snow Blower). */
  freeze: { hits: number; ms: number } | null = null;
  /** Gets under shells and spines (Pincers). */
  crack = false;
  /** Sends whoever it hits spinning (Leaf Whirl), and hits again every so often. */
  dizzyMs = 0;
  rehitMs = 0;
  private rehitIn = 0;
  /** Needles it bursts into where it ends (Cactus Gun). */
  shards: { count: number; mul: number; rangePx: number } | null = null;
  /** Called with where it ended, for those. */
  onBurst: ((b: Bullet) => void) | null = null;
  /** Extra enemies this shot may still pass through. */
  pierceLeft = 0;
  /** Enemies already hit, so a piercing shot never hits the same one twice. */
  readonly hits = new Set<object>();
  knockback = 0;
  stunMs = 0;
  private travelled = 0;
  private range = 0;
  private speed = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'seed');
  }

  fire(x: number, y: number, angle: number, speed: number, range: number, damage: number, texture = 'seed', knockback = 0, stunMs = 0, pierce = 0, slowMul = 1, slowMs = 0, bounces = 0): void {
    this.bouncesLeft = bounces;
    this.burnMs = this.chain = this.splashRadius = this.venom = 0;
    this.parry = this.crack = false;
    this.freeze = null;
    this.dizzyMs = this.rehitMs = this.rehitIn = 0;
    this.shards = this.onBurst = null;
    this.slowMul = slowMul;
    this.slowMs = slowMs;
    this.pierceLeft = pierce;
    this.hits.clear();
    this.knockback = knockback;
    this.stunMs = stunMs;
    this.setTexture(texture);
    this.enableBody(true, x, y, true, true);
    // Pooled bullets are reused across weapons: fit the hitbox to the current texture.
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.isCircle = false;
    body.setSize(this.frame.width, this.frame.height, true);
    body.setBounce(bounces > 0 ? 1 : 0); // physics reflects it off obstacles
    this.setRotation(angle);
    this.setDepth(9);
    this.speed = speed;
    this.range = range;
    this.damage = damage;
    this.travelled = 0;
    this.scene.physics.velocityFromRotation(angle, speed, (this.body as Phaser.Physics.Arcade.Body).velocity);
  }

  /** Hits this far to all sides, whatever its picture. */
  widen(radius: number): void {
    (this.body as Phaser.Physics.Arcade.Body).setCircle(radius, this.width / 2 - radius, this.height / 2 - radius);
  }

  preUpdate(_time: number, delta: number): void {
    if (!this.active) return;
    this.travelled += (this.speed * delta) / 1000;
    if (this.rehitMs > 0 && (this.rehitIn -= delta) <= 0) {
      this.rehitIn = this.rehitMs;
      this.hits.clear();
    }
    if (this.travelled >= this.range) this.end();
    else if ((this.body as Phaser.Physics.Arcade.Body).bounce.x > 0) {
      const v = (this.body as Phaser.Physics.Arcade.Body).velocity;
      this.setRotation(Math.atan2(v.y, v.x)); // face the way it flies after a ricochet
    }
  }

  /** Over: bursts, if it is that kind. */
  end(): void {
    const { onBurst } = this;
    this.kill();
    this.onBurst = null;
    onBurst?.(this);
  }

  kill(): void {
    this.disableBody(true, true);
  }
}
