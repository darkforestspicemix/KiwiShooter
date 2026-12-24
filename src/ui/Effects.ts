import Phaser from 'phaser';
import type { EnemyKind } from '../config/balance';
import type { SoftBlast } from '../view/types';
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
  stag: 0x8a4a22,
  whitepossum: 0xd8d4d0,
  goat: 0x2a2422,
  ferret: 0xe6d8b8,
  wallaby: 0x8a6248,
  skitter: 0x8a6a42,
  spider: 0x4a2f2c,
  centipede: 0xb23a1a,
  leech: 0x5a2436,
  lizard: 0x6a7a3a,
  basilisk: 0x2fae5a,
  croc: 0x4a5a30,
  rattler: 0xb8864a,
  viper: 0xd8a860,
  scorpion: 0x5a2e18,
  cobra: 0xc89a3a,
  salamander: 0xff9a1e,
  beetle: 0xd8621e,
  toad: 0x8a6a3a,
  dartfrog: 0x2f8aff,
  eel: 0x4a6a78,
  otter: 0x7a5232,
  hare: 0xdce8f4,
  tahr: 0xc49a58,
  crab: 0xe04a20,
  octopus: 0x8a2c80,
  jellyfish: 0xf070c0,
  wasp: 0xffc820,
  weasel: 0xc87a28,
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
  death(x: number, y: number, kind: EnemyKind, pose: string = kind): void {
    this.bus.emit({ type: 'death', x, y, kind, pose });
    this.fur.particleTint = FUR[kind];
    this.fur.emitParticleAt(x, y, kind === 'boar' ? 60 : 14);
  }

  /** Dust burst plus a scorch mark that fades out (mortar, stomp). */
  blast(x: number, y: number, radius: number, scorch = true, look?: SoftBlast): void {
    this.bus.emit({ type: 'blast', x, y, radius, scorch, look });
    this.dust.emitParticleAt(x, y, Math.round(radius / 4));
    const flash = this.scene.add.circle(x, y, radius, 0xfff1c4, 0.55).setDepth(24);
    this.scene.tweens.add({ targets: flash, alpha: 0, scale: 1.15, duration: 200, onComplete: () => flash.destroy() });
    if (!scorch) return;
    const mark = this.scene.add.circle(x, y, radius * 0.55, 0x1b120a, 0.35).setDepth(2);
    this.scene.tweens.add({ targets: mark, alpha: 0, delay: 2500, duration: 1500, onComplete: () => mark.destroy() });
  }

  /** Dust from a rock hitting the ground (the 3D view shows its own when the rock lands). */
  rockDust(x: number, y: number, radius: number): void {
    this.dust.emitParticleAt(x, y, Math.round(radius / 3));
    const mark = this.scene.add.circle(x, y, radius * 0.5, 0x0c0806, 0.35).setDepth(2);
    this.scene.tweens.add({ targets: mark, alpha: 0, delay: 1200, duration: 900, onComplete: () => mark.destroy() });
  }

  /** The Glow-worm Beam's spark, jumping from one enemy to the next. */
  spark(path: { x: number; y: number }[], from?: number): void {
    this.bus.emit({ type: 'spark', path: path.map(({ x, y }) => ({ x, y })), from });
    const g = this.scene.add.graphics().setDepth(29);
    for (const [w, c] of [[7, 0x2f9dff], [2.5, 0xe8fbff]]) {
      g.lineStyle(w, c, w > 5 ? 0.5 : 1).beginPath().moveTo(path[0].x, path[0].y);
      for (let i = 1; i < path.length; i++)
        for (let k = 1; k <= 4; k++) {
          const off = k === 4 ? 0 : (Math.random() - 0.5) * 22;
          g.lineTo(path[i - 1].x + ((path[i].x - path[i - 1].x) * k) / 4 + off, path[i - 1].y + ((path[i].y - path[i - 1].y) * k) / 4 - off);
        }
      g.strokePath();
    }
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  /** Current through the whole circle. */
  zap(x: number, y: number, radius: number): void {
    this.bus.emit({ type: 'zap', x, y, radius });
    const g = this.scene.add.graphics().setDepth(24);
    g.fillStyle(0xbfeaff, 0.45).fillCircle(x, y, radius);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
      for (const [w, c] of [[6, 0x3aa8ff], [2, 0xf2fdff]]) {
        g.lineStyle(w, c, w > 5 ? 0.5 : 1).beginPath().moveTo(x, y);
        for (let k = 1; k <= 5; k++) g.lineTo(x + Math.cos(a + Math.sin(k * 3 + i) * 0.22) * radius * (k / 5), y + Math.sin(a + Math.sin(k * 3 + i) * 0.22) * radius * (k / 5));
        g.strokePath();
      }
    }
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 340, onComplete: () => g.destroy() });
  }

  /** A toad's tongue: out, and back in. */
  tongue(from: { x: number; y: number }, to: { x: number; y: number }, ms: number): void {
    const { x, y } = from;
    this.bus.emit({ type: 'tongue', x, y, toX: to.x, toY: to.y, ms });
    const g = this.scene.add.graphics().setDepth(9);
    const run = { t: 0 };
    this.scene.tweens.add({
      targets: run,
      t: 1,
      duration: ms,
      onUpdate: () => {
        const k = Math.min(1, 2.3 * Math.min(run.t, 1 - run.t));
        const [ex, ey] = [x + (to.x - x) * k, y + (to.y - y) * k];
        g.clear().lineStyle(11, 0xb83a52, 1).lineBetween(x, y, ex, ey).lineStyle(6, 0xf0708a, 1).lineBetween(x, y, ex, ey).fillStyle(0xf0708a, 1).fillCircle(ex, ey, 10);
      },
      onComplete: () => g.destroy(),
    });
  }

  /** A column of water that throws everyone on it up. */
  gush(x: number, y: number, radius: number): void {
    this.bus.emit({ type: 'gush', x, y, radius });
    for (const [r, c, a] of [[1, 0xbfeef5, 0.55], [0.7, 0xe2fbff, 0.8], [0.4, 0xffffff, 1]]) {
      const ring = this.scene.add.circle(x, y, radius * r, c, a).setDepth(24);
      this.scene.tweens.add({ targets: ring, alpha: 0, scale: { from: 0.7, to: 1.1 }, duration: 420, onComplete: () => ring.destroy() });
    }
  }

  /** A lick of flame on something burning. */
  flame(x: number, y: number): void {
    this.sparks.particleTint = 0xff7a26;
    this.sparks.emitParticleAt(x, y, 3);
  }

  /** A ball of mud bursting. */
  splat(x: number, y: number, radius: number): void {
    this.bus.emit({ type: 'splat', x, y, radius });
    this.sparks.particleTint = 0x7a4e2c;
    this.sparks.emitParticleAt(x, y, 12);
    const mark = this.scene.add.circle(x, y, radius, 0x6e4322, 0.55).setDepth(2);
    this.scene.tweens.add({ targets: mark, alpha: 0, scale: { from: 0.6, to: 1 }, duration: 500, ease: 'Cubic.Out', onComplete: () => mark.destroy() });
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
