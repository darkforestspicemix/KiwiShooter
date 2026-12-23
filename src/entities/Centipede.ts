import Phaser from 'phaser';
import { CENTIPEDE as C, ENEMIES } from '../config/balance';
import { ropeStep } from '../systems/behaviours';
import { Enemy, type Target } from './Enemy';

type Mode = 'circle' | 'warn' | 'lunge' | 'rest';

/**
 * A chain of pieces, each an enemy of its own. The head thinks; the others are pulled along behind it.
 * Lose one from the middle and what was behind it grows a head, a quicker one the shorter it is.
 */
export class Centipede extends Enemy {
  private ahead: Centipede | null = null;
  private behind: Centipede | null = null;
  private mode: Mode = 'circle';
  private until = 0;
  private heading = 0;
  private side = 1;
  private last = 0;
  /** Turning away from a rock until then, in this direction. */
  private shyUntil = 0;
  private shyAngle = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'centipede', ENEMIES.centipede);
  }

  protected onSpawn(now: number): void {
    this.ahead = this.behind = null;
    this.takeOver(now, this.host.difficulty.rest * 1200);
  }

  /** Becomes the next piece of `ahead`'s chain. */
  follow(ahead: Centipede, angle: number): void {
    this.ahead = ahead;
    ahead.behind = this;
    this.setPosition(ahead.x - Math.cos(angle) * C.gapPx, ahead.y - Math.sin(angle) * C.gapPx);
    this.setRotation(angle).setDepth(ahead.depth - 0.001);
    this.dress();
    ahead.dress();
  }

  /** How many go before it. */
  get link(): number {
    let n = 0;
    for (let p = this.ahead; p; p = p.ahead) n++;
    return n;
  }

  get piece(): boolean {
    return !!this.ahead;
  }

  /** The last one left of its chain. */
  get wholeKill(): boolean {
    return !this.ahead && !this.behind;
  }

  get worth(): number {
    return this.wholeKill ? this.stats.score : C.pieceScore;
  }

  get contactDamage(): number {
    return this.mode === 'lunge' ? C.lungeDamage : this.ahead ? C.pieceDamage : this.stats.contactDamage;
  }

  /** Pieces behind the head can't be pushed about: they hang on to the one ahead. */
  knock(angle: number, speed: number, stunMs: number, now: number, minTaken = 0): void {
    if (!this.ahead) super.knock(angle, speed, stunMs, now, minTaken);
  }

  daze(ms: number, now: number): void {
    if (this.ahead?.active) this.ahead.daze(ms, now); // the head sees the stars
    else super.daze(ms, now);
  }

  tick(target: Target, now: number): void {
    if (this.ahead && !this.ahead.active) {
      this.ahead = null;
      this.takeOver(now, 400);
    }
    super.tick(target, now);
    if (!this.active || !this.ahead) return;
    this.halt();
    const p = ropeStep(this, this.ahead, C.gapPx);
    this.setPosition(p.x, p.y).setRotation(p.angle);
  }

  protected onDeath(): void {
    const { ahead, behind } = this;
    this.ahead = this.behind = null;
    if (ahead) {
      ahead.behind = null;
      ahead.dress();
    }
    if (behind) {
      behind.ahead = null;
      behind.takeOver(this.last || behind.last, 700);
    }
  }

  protected onKnocked(now: number): void {
    if (this.mode === 'warn' || this.mode === 'lunge') this.enter('rest', now, C.recoverMs);
  }

  onHitObstacle(now: number, obstacle?: Target): void {
    super.onHitObstacle(now, obstacle);
    if (this.mode === 'lunge') return this.enter('rest', now, C.recoverMs);
    if (now < this.shyUntil || !obstacle) return;
    this.shyUntil = now + 420;
    this.shyAngle = Phaser.Math.Angle.Between(obstacle.x, obstacle.y, this.x, this.y) + this.side * 0.8;
  }

  /** The head's part; the others only follow. */
  protected think(target: Target, now: number): void {
    const dt = Math.min(50, now - this.last) / 1000;
    this.last = now;
    if (this.ahead) return;
    const d = this.distanceTo(target);
    const at = this.angleTo(target);
    switch (this.mode) {
      case 'circle': {
        const weave = Math.sin((now / C.weaveMs) * Math.PI * 2) * C.weave;
        // Rings round the kiwi, a little closer or farther as needed; straight for it from afar.
        const round = Math.PI / 2 + Phaser.Math.Clamp((C.circlePx - d) / C.circlePx, -1, 1) * 1.1;
        const want = now < this.shyUntil ? this.shyAngle : d > C.circlePx * 1.7 ? at + weave : at + this.side * round + weave * 0.5;
        this.steer(want, dt);
        this.moveAt(this.heading, this.quick);
        if (now >= this.until && d < C.circlePx * 1.5) {
          this.enter('warn', now, C.warnMs * this.host.difficulty.warn);
          this.showAlert(true);
          this.setScale(1.12);
        }
        return;
      }
      case 'warn':
        this.halt();
        this.steer(at, dt * 2.5);
        this.setRotation(this.heading);
        if (now >= this.until) {
          this.enter('lunge', now, C.lungeMs);
          this.setScale(1.12, 0.92);
        }
        return;
      case 'lunge':
        this.moveAt(this.heading, C.lungeSpeed);
        if (now >= this.until) this.enter('rest', now, C.recoverMs);
        return;
      case 'rest':
        this.moveAt(this.heading, this.quick * 0.35);
        if (now >= this.until) this.circleAgain(now);
    }
  }

  protected runErrand(errand: { to: Target; speedMul: number }, now: number): void {
    if (this.ahead) return;
    const dt = Math.min(50, now - this.last) / 1000;
    this.last = now;
    this.steer(this.angleTo(errand.to), dt);
    this.moveAt(this.heading, this.speed * errand.speedMul);
  }

  /** Its speed now: the fewer pieces it drags along, the quicker. */
  private get quick(): number {
    let n = 0;
    for (let p = this.behind; p; p = p.behind) n++;
    return this.speed * (1 + C.shortSpeedMul * (1 - n / C.pieces));
  }

  private steer(want: number, dt: number): void {
    this.heading = Phaser.Math.Angle.RotateTo(this.heading, want, C.turnRate * dt);
  }

  private enter(mode: Mode, now: number, ms: number): void {
    this.showAlert(false);
    this.setScale(1);
    this.mode = mode;
    this.until = now + ms;
  }

  private circleAgain(now: number): void {
    const [a, b] = C.circleMs;
    this.enter('circle', now, (a + Math.random() * (b - a)) * this.host.difficulty.rest);
  }

  /** A head of its own from now on. */
  private takeOver(now: number, extraMs: number): void {
    this.heading = this.rotation;
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.last = now;
    this.shyUntil = 0;
    this.circleAgain(now);
    this.until += extraMs;
    this.dress();
  }

  /** Looks the part: a head in front, a tail at the end. */
  private dress(): void {
    const key = !this.ahead ? 'centipede' : this.behind ? 'centipede-seg' : 'centipede-tail';
    if (this.texture.key === key) return;
    this.setTexture(key);
    const r = this.stats.radius;
    (this.body as Phaser.Physics.Arcade.Body | null)?.setCircle(r, this.width / 2 - r, this.height / 2 - r);
  }
}
