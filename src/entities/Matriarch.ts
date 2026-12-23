import Phaser from 'phaser';
import { ENEMIES, MATRIARCH, type MatriarchAttack } from '../config/balance';
import { easeBoss } from '../config/difficulty';
import { BossBrain, weightedPick, type BossPhase } from '../systems/boss';
import { matriarchWeights } from '../systems/terrain';
import { Enemy, type Target } from './Enemy';
import { idOf } from '../view/ids';

type Sub = 'none' | 'tunnel' | 'surfacing' | 'aim' | 'pounce';

/**
 * The Stoat Warlord, boss of the Winter Alps (`matriarch` in the code and the art, after its first name).
 * Every attack has a warning:
 * - burrow: dives under the snow (can't be hit), a moving bump heads for the kiwi,
 *   a red ring shows where it'll burst out, then it erupts
 * - lunge: three quick pounces, each re-aimed, each with a short "!" first
 * - pack: calls stoats
 * Below 40% health it enrages: quicker, faster, bigger packs.
 */
export class Matriarch extends Enemy {
  private brain = new BossBrain<MatriarchAttack>(easeBoss<MatriarchAttack, typeof MATRIARCH>(MATRIARCH, this.host.difficulty), (ctx, last, rng) =>
    weightedPick(matriarchWeights(ctx.distance, ctx.canSummon, MATRIARCH.lungeMaxRange), last, rng, 'burrow'),
  );
  private sub: Sub = 'none';
  private subUntil = 0;
  private lungesLeft = 0;
  private lungeAngle = 0;
  private lungeFrom = { x: 0, y: 0 };
  private bump?: Phaser.GameObjects.Image;
  private ring?: Phaser.GameObjects.Arc;
  private vulnerableUntil = 0;
  onEnrage?: () => void;

  constructor(scene: Phaser.Scene) {
    super(scene, 'matriarch', ENEMIES.matriarch);
  }

  get enraged(): boolean {
    return this.brain.enraged;
  }

  get phase(): BossPhase {
    return this.brain.phase;
  }

  get contactDamage(): number {
    return this.sub === 'pounce' ? MATRIARCH.lungeDamage : this.stats.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.brain.reset(now);
    this.sub = 'none';
    this.vulnerableUntil = 0;
    this.setDepth(9);
    this.cleanup();
  }

  protected onDeath(): void {
    this.cleanup();
    this.scene.cameras.main.shake(300, 0.012);
  }

  knock(): void {}

  daze(ms: number, now: number): void {
    super.daze(ms * MATRIARCH.dazeTaken, now);
  }

  protected onKnocked(now: number): void {
    if (this.brain.phase === 'windup' || this.brain.phase === 'act') {
      this.surface(); // a Kiwi Call digs it out
      this.brain.interrupt(now, MATRIARCH.recoverMs.lunge);
      this.sub = 'none';
      this.showAlert(false);
      this.setScale(1);
    }
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    if (this.untargetable) return false;
    const mul = now < this.vulnerableUntil ? MATRIARCH.surfaceDazeDamageMul : 1;
    const died = super.takeHit(damage * mul, now, fromAngle);
    if (!died && !this.brain.enraged && this.health.fraction < MATRIARCH.enrageAt) {
      this.brain.enrage();
      this.speed *= MATRIARCH.enrageSpeedMul;
      this.onEnrage?.();
    }
    return died;
  }

  protected think(target: Target, now: number): void {
    const dist = this.distanceTo(target);
    const canSummon = this.brain.summonReady(now) && this.host.ratsAlive('stoat') < MATRIARCH.maxStoatsForPack;
    const changed = this.brain.update(now, { distance: dist, canSummon }, Math.random);
    if (changed) this.enterPhase(changed, target, now);

    switch (this.brain.phase) {
      case 'roam':
        this.chaseToward(target, this.speed, now);
        break;
      case 'windup':
        this.halt();
        break;
      case 'act':
        this.act(target, now);
        break;
      case 'recover':
        this.moveAt(this.angleTo(target), this.speed * 0.3);
        break;
    }
  }

  private enterPhase(phase: BossPhase, target: Target, now: number): void {
    const attack = this.brain.attack;
    // Whatever ended the last phase (its own finish or the brain's time cap), start clean.
    if (this.untargetable) this.surface();
    this.sub = 'none';
    this.cleanup();
    if (phase === 'windup') {
      this.showAlert(true);
      if (attack === 'burrow') this.setScale(1.1, 0.8); // digging in
      else if (attack === 'lunge') this.setScale(0.85, 1.15);
      else this.setScale(1.12);
      return;
    }
    this.showAlert(false);
    this.setScale(1);
    if (phase !== 'act') return;
    if (attack === 'burrow') {
      this.sub = 'tunnel';
      this.host.playAt('burrow', this.x, this.y);
      this.subUntil = now + MATRIARCH.burrowMaxMs;
      this.untargetable = true;
      this.setVisible(false);
      (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = true; // tunnels under obstacles
      this.bump = this.scene.add.image(this.x, this.y, 'snow-bump').setDepth(6);
    } else if (attack === 'lunge') {
      this.lungesLeft = MATRIARCH.lunges;
      this.startAim(target, now);
    } else {
      this.host.bossSummon(this.x, this.y, this.enraged ? MATRIARCH.enragePackCount : MATRIARCH.packCount, 'stoat');
    }
  }

  private act(target: Target, now: number): void {
    const enr = this.enraged ? 1.2 : 1;
    switch (this.sub) {
      case 'tunnel': {
        this.moveAt(this.angleTo(target), MATRIARCH.burrowSpeed * enr, false);
        this.bump?.setPosition(this.x, this.y).setRotation(Math.sin(now / 60) * 0.15);
        if (this.distanceTo(target) < 30 || now >= this.subUntil) {
          // Stop and warn where it'll come up.
          this.halt();
          this.sub = 'surfacing';
          this.subUntil = now + MATRIARCH.surfaceWarnMs * this.host.difficulty.warn * (this.enraged ? MATRIARCH.enrageWindupMul : 1);
          this.ring = this.scene.add.circle(this.x, this.y, MATRIARCH.surfaceRadius, 0xe0583a, 0.18).setStrokeStyle(3, 0xe0583a, 0.9).setDepth(6);
          this.host.emitView({ type: 'ring', id: idOf(this.ring), x: this.x, y: this.y, radius: MATRIARCH.surfaceRadius, color: 0xe0583a, grow: false, untilMs: this.subUntil });
          this.showAlert(true);
        }
        break;
      }
      case 'surfacing':
        this.halt();
        if (now >= this.subUntil) {
          this.showAlert(false);
          this.surface();
          this.host.bossStomp(this.x, this.y, MATRIARCH.surfaceRadius, MATRIARCH.surfaceDamage);
          this.sub = 'none';
          this.brain.endAct(now);
          // Dazed after bursting out (full length: skips the boss daze reduction), and vulnerable.
          const ms = MATRIARCH.surfaceDazeMs * this.host.difficulty.rest;
          this.brain.interrupt(now, ms);
          super.daze(ms, now);
          this.vulnerableUntil = now + ms;
        }
        break;
      case 'aim':
        this.halt();
        this.setRotation(this.lungeAngle);
        if (now >= this.subUntil) {
          this.showAlert(false);
          this.sub = 'pounce';
          this.lungeFrom = { x: this.x, y: this.y };
          this.setScale(1.1, 0.9);
        }
        break;
      case 'pounce':
        this.moveAt(this.lungeAngle, MATRIARCH.lungeSpeed * enr);
        if (Phaser.Math.Distance.Between(this.lungeFrom.x, this.lungeFrom.y, this.x, this.y) >= MATRIARCH.lungePx || now >= this.subUntil + 900) {
          this.setScale(1);
          this.lungesLeft--;
          if (this.lungesLeft > 0) this.startAim(target, now);
          else {
            this.sub = 'none';
            this.brain.endAct(now);
          }
        }
        break;
      default:
        this.halt(); // pack: the brain ends it on its own
    }
  }

  private startAim(target: Target, now: number): void {
    this.sub = 'aim';
    this.lungeAngle = this.angleTo(target);
    this.subUntil = now + MATRIARCH.lungeWindupMs * this.host.difficulty.warn * (this.enraged ? MATRIARCH.enrageWindupMul : 1);
    this.setScale(0.85, 1.15);
    this.showAlert(true);
  }

  private surface(): void {
    this.untargetable = false;
    this.setVisible(true);
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = false;
    this.cleanup();
  }

  private cleanup(): void {
    this.bump?.destroy();
    this.bump = undefined;
    if (this.ring) this.host.emitView({ type: 'ringEnd', id: idOf(this.ring) });
    this.ring?.destroy();
    this.ring = undefined;
  }
}
