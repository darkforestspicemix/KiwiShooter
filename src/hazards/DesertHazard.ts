import type Phaser from 'phaser';
import { DESERT } from '../config/balance';
import { t } from '../i18n';
import { stormAt } from '../systems/hazards';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';
import { pools } from './SwampHazard';

const D = DESERT;

/** The Desert: quicksand that drags you to its middle, and storms that push everyone the way the wind blows. */
export class DesertHazard extends Hazard {
  private sinks: { x: number; y: number; r: number; kind: 'quicksand' }[];
  private stormFrom = -1;
  private wind = 0;
  private level = 0;
  private warned = false;
  private howled = false;
  private haze: Phaser.GameObjects.Rectangle;
  private sand: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(host: HazardHost, ground: Ground) {
    super(host);
    this.sinks = pools(ground, D.sinks, D.minRadius, D.maxRadius).map((p) => ({ ...p, kind: 'quicksand' }));
    const { scene } = host;
    const g = scene.add.graphics().setDepth(1);
    for (const p of this.sinks) {
      for (const [k, c] of [[1.06, 0xc79a5c], [0.95, 0xb4864a], [0.76, 0xa57840], [0.56, 0x946835], [0.36, 0x80572b], [0.17, 0x60401f]] as const) g.fillStyle(c, k > 1 ? 0.6 : 1).fillCircle(p.x, p.y, p.r * k);
      g.lineStyle(2, 0xd8ae70, 0.6);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        for (let k = 0; k <= 20; k++) {
          const a = i * 2.09 + k * 0.19;
          const r = p.r * (0.92 - k * 0.037);
          g[k ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        }
        g.strokePath();
      }
    }
    const { width, height } = scene.scale;
    this.haze = scene.add.rectangle(0, 0, width, height, 0xd6a35c, 1).setOrigin(0, 0).setScrollFactor(0).setDepth(88).setAlpha(0);
    this.sand = scene.add
      .particles(0, 0, 'spark', { x: { min: -100, max: width + 100 }, y: { min: -100, max: height + 100 }, speedX: { min: 420, max: 760 }, speedY: { min: -40, max: 40 }, lifespan: 700, scale: { min: 0.25, max: 0.8 }, alpha: { start: 0, end: 0.7 }, tint: 0xf2cf92, quantity: 3, frequency: 14, emitting: false })
      .setScrollFactor(0)
      .setDepth(89);
  }

  describe(): Partial<MapDescription> {
    return { pools: this.sinks };
  }

  view(): TerrainView {
    return { storm: this.level, wind: this.wind };
  }

  speedAt(at: Vec2): number {
    return this.sinkAt(at) ? D.speedMul : 1;
  }

  driftAt(at: Vec2, native: boolean): Vec2 | null {
    const sink = native ? null : this.sinkAt(at);
    const push = D.storm.push * this.level;
    if (!sink && !push) return null;
    const out = { x: Math.cos(this.wind) * push, y: Math.sin(this.wind) * push };
    if (sink) {
      const d = Math.hypot(sink.x - at.x, sink.y - at.y);
      const k = d > 6 ? D.dragSpeed / d : 0;
      out.x += (sink.x - at.x) * k;
      out.y += (sink.y - at.y) * k;
    }
    return out;
  }

  private sinkAt({ x, y }: Vec2) {
    return this.sinks.find((p) => Math.hypot(x - p.x, y - p.y) < p.r);
  }

  update(now: number): void {
    const { host } = this;
    if (this.sinkAt(host.kiwi)) this.tell(t('Quicksand!'), t('It drags you to the middle. Walk out against it, or dodge'));
    // A storm gathers only while there is a fight on; one that blows is blown out.
    if (this.stormFrom < 0) this.stormFrom = now + D.storm.firstMs;
    const { state, level } = stormAt(now - this.stormFrom, D.storm, host.difficulty.warn);
    if (state === 'calm' && now < this.stormFrom + 1 && !host.fighting) this.stormFrom = Math.max(this.stormFrom, now + 4000);
    this.level = level;
    if (state === 'warning' && !this.warned) {
      this.warned = true;
      this.howled = false;
      this.wind = Math.random() * Math.PI * 2;
      host.announce(t('Sandstorm!'), t('The wind pushes everyone. Keep away from the quicksand'));
      host.play('storm', undefined, 0.7);
    }
    if (state === 'blowing' && !this.howled) {
      this.howled = true;
      host.play('storm');
    }
    if (state === 'over') {
      this.stormFrom = now + D.storm.everyMs * (0.8 + Math.random() * 0.4);
      this.warned = false;
    }
    this.haze.setAlpha(level * 0.26);
    if (level > 0.2 !== this.sand.emitting) {
      if (level > 0.2) this.sand.start();
      else this.sand.stop();
    }
    this.sand.setAngle((this.wind * 180) / Math.PI);
  }
}
