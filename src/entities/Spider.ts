import Phaser from 'phaser';
import { ENEMIES, SPIDER as S } from '../config/balance';
import { Cooldown } from '../systems/cooldown';
import { rangeIntent } from '../systems/behaviours';
import { Enemy, type Errand, type Target } from './Enemy';

/** Height of the ceiling in the 3D view. */
const CEILING = 9;

type Mode = 'ceiling' | 'drop' | 'fall' | 'settle' | 'ground' | 'crouch' | 'climb';

/**
 * Creeps along the ceiling, out of reach, with only its shadow to be seen; drops onto a red circle; then keeps its
 * distance and spits webs that hold the kiwi back, until it climbs up again. A loud noise shakes it down early.
 */
export class Spider extends Enemy {
  private mode: Mode = 'ceiling';
  private until = 0;
  /** When it first came near the kiwi on this visit to the ceiling; 0: not yet. */
  private nearSince = 0;
  private web = new Cooldown(S.webEveryMs * this.host.difficulty.rest);
  /** > 0 while about to spit. */
  private webAt = 0;
  private strafeDir = 1;
  private nextFlip = 0;
  private shade?: Phaser.GameObjects.Ellipse;

  constructor(scene: Phaser.Scene) {
    super(scene, 'spider', ENEMIES.spider);
  }

  protected onSpawn(): void {
    this.toCeiling();
  }

  protected onDeath(): void {
    this.tidy();
  }

  protected onKnocked(now: number): void {
    this.webAt = 0;
    if (this.mode === 'crouch' || this.mode === 'climb') this.land(now); // loses its thread
    this.setScale(1);
  }

  /** A loud noise: whatever hangs up there comes down, legs in the air. */
  startle(now: number): boolean {
    if (this.leaving || (this.mode !== 'ceiling' && this.mode !== 'drop')) return false;
    this.tidy();
    this.mode = 'fall';
    this.until = now + 230;
    return true;
  }

  retreat(now: number, ms: number): void {
    if (!this.active) return;
    const above = this.mode !== 'ground' && this.mode !== 'settle' && this.mode !== 'crouch';
    this.tidy();
    if (above) this.disableBody(true, true); // it never came down
    else super.retreat(now, ms);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode === 'ground') super.runErrand(errand, now);
    else this.think(errand.to, now);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'ceiling':
        return this.creep(target, now);
      case 'drop':
      case 'fall': {
        this.halt();
        const left = this.until - now;
        if (left < S.dropMs) {
          this.setVisible(true);
          this.lift = CEILING * Math.max(0, left / S.dropMs);
          this.setScale(1 + this.lift * 0.05);
        }
        if (left > 0) return;
        const shaken = this.mode === 'fall';
        this.land(now);
        if (shaken) this.daze(S.startledDazeMs, now);
        else this.host.bossStomp(this.x, this.y, S.dropRadius, S.dropDamage);
        return;
      }
      case 'settle':
        this.halt();
        if (now >= this.until) this.settleDown(now);
        return;
      case 'ground':
        return this.hunt(target, now);
      case 'crouch':
        this.halt();
        this.setScale(1.1, 0.8);
        if (now < this.until) return;
        this.mode = 'climb';
        this.until = now + S.climbMs;
        this.untargetable = true;
        this.passThrough(true);
        this.setScale(1);
        return;
      case 'climb': {
        this.halt();
        const t = 1 - Math.max(0, (this.until - now) / S.climbMs);
        this.lift = CEILING * t * t;
        if (t >= 1) this.toCeiling();
      }
    }
  }

  private toCeiling(): void {
    this.tidy();
    this.mode = 'ceiling';
    this.nearSince = 0;
    this.lift = CEILING;
    this.hide();
    this.passThrough(true);
    this.shade = this.scene.add.ellipse(this.x, this.y, 48, 34, 0x000000, 0.5).setDepth(23);
  }

  private creep(target: Target, now: number): void {
    const d = this.distanceTo(target);
    if (d > 12) this.moveAt(this.angleTo(target), S.ceilingSpeed * Math.min(1, 0.35 + d / 120));
    else this.halt();
    this.shade?.setPosition(this.x, this.y);
    if (!this.nearSince && d < S.nearPx) this.nearSince = now;
    if (!this.nearSince) return;
    const waited = now - this.nearSince;
    // Right above the kiwi, or tired of waiting; but never onto a rock.
    if ((d < 22 && waited > 500) || waited > S.trackMs) if (this.host.clearAt(this.x, this.y)) this.letGo(now);
  }

  private letGo(now: number): void {
    this.halt();
    this.mode = 'drop';
    this.until = now + S.dropWarnMs * this.host.difficulty.warn;
    this.warnCircle(this.x, this.y, S.dropRadius, now, this.until);
    this.host.playAt('warn-spider', this.x, this.y);
  }

  /** On the floor again, from wherever it was. */
  private land(now: number): void {
    this.tidy();
    this.lift = 0;
    this.setScale(1);
    this.reveal();
    this.passThrough(false);
    this.mode = 'settle';
    this.until = now + S.settleMs;
  }

  private settleDown(now: number): void {
    this.mode = 'ground';
    const [a, b] = S.groundMs;
    this.until = now + a + Math.random() * (b - a);
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.nextFlip = now + S.strafeFlipMs;
    this.web.tryUse(now); // not straight away
  }

  private hunt(target: Target, now: number): void {
    const angle = this.angleTo(target);
    const dist = this.distanceTo(target);
    if (this.webAt > 0) {
      this.halt();
      this.setRotation(angle);
      if (now < this.webAt) return;
      this.webAt = 0;
      this.showAlert(false);
      this.setScale(1);
      this.host.fireEnemyShot(this.x, this.y, angle, S.webSpeed, S.webShotRange, S.webDamage, 'web');
      return;
    }
    if (now >= this.until) {
      this.mode = 'crouch';
      this.until = now + S.climbWarnMs;
      return;
    }
    if (dist <= S.webRange && this.web.tryUse(now)) {
      this.webAt = now + S.webWindupMs * this.host.difficulty.warn;
      this.showAlert(true);
      this.setScale(1.15); // front legs up
      this.halt();
      return;
    }
    if (now >= this.nextFlip) {
      this.strafeDir *= -1;
      this.nextFlip = now + S.strafeFlipMs;
    }
    switch (rangeIntent(dist, S.minRange, S.maxRange)) {
      case 'approach':
        return this.chaseToward(target, this.speed, now);
      case 'retreat':
        this.moveAt(angle + Math.PI, this.speed * 0.9, false);
        break;
      case 'hold':
        this.moveAt(angle + (Math.PI / 2) * this.strafeDir, this.speed * S.strafeSpeedMul, false);
    }
    this.setRotation(angle);
  }

  private passThrough(on: boolean): void {
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = on;
  }

  private tidy(): void {
    this.clearCircle();
    this.shade?.destroy();
    this.shade = undefined;
    this.webAt = 0;
  }
}
