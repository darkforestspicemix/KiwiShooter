import Phaser from 'phaser';
import type { EnemyKind } from '../config/balance';
import type { ViewBus } from '../view/ViewBus';

const FUR: Record<EnemyKind, number> = {
  rat: 0x8a857f,
  cat: 0xe08a2e,
  possum: 0x6d5f55,
  dog: 0x8b5a2b,
  boar: 0x3d2a1c,
  stoat: 0xc8a27a,
  matriarch: 0x6b4630,
  hedgehog: 0x7a5c3e,
  bighog: 0x5c4330,
};

/** Particles, the hurt flash and scorch marks. Purely visual: nothing here affects gameplay. */
export class Effects {
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private fur: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust: Phaser.GameObjects.Particles.ParticleEmitter;
  private hurt: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    private bus: ViewBus,
  ) {
    this.sparks = scene.add
      .particles(0, 0, 'spark', {
        speed: { min: 80, max: 220 },
        lifespan: { min: 120, max: 260 },
        scale: { start: 0.7, end: 0 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(28);
    this.fur = scene.add
      .particles(0, 0, 'spark', {
        speed: { min: 40, max: 170 },
        lifespan: { min: 300, max: 550 },
        scale: { start: 1.1, end: 0 },
        alpha: { start: 0.9, end: 0 },
        emitting: false,
      })
      .setDepth(27);
    this.dust = scene.add
      .particles(0, 0, 'spark', {
        speed: { min: 60, max: 280 },
        lifespan: { min: 400, max: 750 },
        scale: { start: 2, end: 0 },
        alpha: { start: 0.6, end: 0 },
        tint: 0xb8a07a,
        emitting: false,
      })
      .setDepth(26);
    this.hurt = scene.add.graphics().setScrollFactor(0).setDepth(150).setAlpha(0);
  }

  /** Small spark where a shot lands. */
  hit(x: number, y: number, tint = 0xd8f5a2): void {
    this.bus.emit({ type: 'hit', x, y, tint });
    this.sparks.particleTint = tint;
    this.sparks.emitParticleAt(x, y, 5);
  }

  /** Puff of fur in the predator's colour. */
  death(x: number, y: number, kind: EnemyKind): void {
    this.bus.emit({ type: 'death', x, y, kind });
    this.fur.particleTint = FUR[kind];
    this.fur.emitParticleAt(x, y, kind === 'boar' ? 60 : 14);
  }

  /** Dust burst plus a scorch mark that fades out (mortar, stomp). */
  blast(x: number, y: number, radius: number, scorch = true): void {
    this.bus.emit({ type: 'blast', x, y, radius, scorch });
    this.dust.emitParticleAt(x, y, Math.round(radius / 4));
    const flash = this.scene.add.circle(x, y, radius, 0xfff1c4, 0.55).setDepth(24);
    this.scene.tweens.add({ targets: flash, alpha: 0, scale: 1.15, duration: 200, onComplete: () => flash.destroy() });
    if (!scorch) return;
    const mark = this.scene.add.circle(x, y, radius * 0.55, 0x1b120a, 0.35).setDepth(2);
    this.scene.tweens.add({ targets: mark, alpha: 0, delay: 2500, duration: 1500, onComplete: () => mark.destroy() });
  }

  /** A snowdrift bursting. */
  snowPuff(x: number, y: number): void {
    this.bus.emit({ type: 'snowPuff', x, y });
    this.dust.particleTint = 0xffffff;
    this.dust.emitParticleAt(x, y, 22);
    this.dust.particleTint = 0xb8a07a;
  }

  /** Red flash around the screen edge when the kiwi is hurt. */
  kiwiHurt(): void {
    this.bus.emit({ type: 'kiwiHurt' });
    const { width, height } = this.scene.scale;
    const g = this.hurt;
    g.clear();
    // Four soft gradients, dark blood at the rim.
    const [r, t, a] = [0xb01a10, Math.min(width, height) * 0.2, 0.75];
    g.fillGradientStyle(r, r, r, r, a, a, 0, 0).fillRect(0, 0, width, t);
    g.fillGradientStyle(r, r, r, r, 0, 0, a, a).fillRect(0, height - t, width, t);
    g.fillGradientStyle(r, r, r, r, a, 0, a, 0).fillRect(0, 0, t, height);
    g.fillGradientStyle(r, r, r, r, 0, a, 0, a).fillRect(width - t, 0, t, height);
    this.scene.tweens.killTweensOf(g);
    g.setAlpha(1);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 380, ease: 'Cubic.Out' });
  }
}
