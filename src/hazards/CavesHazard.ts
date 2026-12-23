import type Phaser from 'phaser';
import { CAVES, WORLD } from '../config/balance';
import { t } from '../i18n';
import { DARK_HOLE_PX } from '../scenes/worldTextures';
import type { Light } from '../systems/behaviours';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';
import { RockFall } from './RockFall';

/** The Glow-worm Caves: dark but for the kiwi's lamp, its shots and the lantern mushrooms; stalactites come loose. */
export class CavesHazard extends Hazard {
  private lamps: Vec2[] = [];
  private pools: Light[];
  private rocks: RockFall;
  private light = 1;
  private dimUntil = 0;
  private dark: Phaser.GameObjects.Image;
  private glows: Phaser.GameObjects.Image[] = [];
  private eyes: Phaser.GameObjects.Image[] = [];

  constructor(host: HazardHost, { rng, spawn, clear }: Ground) {
    super(host);
    this.rocks = new RockFall(host, CAVES.rocks, 'stalactite');
    for (let tries = 0; tries < 600 && this.lamps.length < CAVES.mushrooms; tries++) {
      const p = { x: 80 + rng() * (WORLD.width - 160), y: 80 + rng() * (WORLD.height - 160) };
      if (clear(p.x, p.y, -20) && Math.hypot(p.x - spawn.x, p.y - spawn.y) > 150 && this.lamps.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 260)) this.lamps.push(p);
    }
    this.pools = this.lamps.map((p) => ({ ...p, r: CAVES.mushroomPoolPx }));
    const { scene } = host;
    this.dark = scene.add.image(0, 0, 'darkness').setDepth(22);
    for (const p of this.lamps) {
      scene.add.image(p.x, p.y, 'lantern-mushrooms').setDepth(3);
      const glow = scene.add.image(p.x, p.y, 'soft-light').setDepth(22.5).setTint(0x2fb8ff).setBlendMode('ADD').setAlpha(0.45);
      glow.setScale((CAVES.mushroomLightPx * 2) / glow.width);
    }
  }

  describe(): Partial<MapDescription> {
    return { lamps: this.lamps };
  }

  lights(): readonly Light[] {
    return this.pools;
  }

  view(): TerrainView {
    return { light: this.light };
  }

  dropRocks(n: number): void {
    this.rocks.drop(n);
  }

  dim(ms: number): void {
    this.dimUntil = this.host.now + ms;
  }

  update(now: number): void {
    const { host } = this;
    this.light += ((now < this.dimUntil ? CAVES.dimmedTo : 1) - this.light) * 0.06;
    if (this.rocks.update(now)) {
      this.tell(t('Falling stone!'), t('Keep out of the circles. Your shots light the way'));
      host.play('crumble', host.kiwi, 0.8);
    }
    // The 2D view: darkness with a hole round the kiwi; shots and eyes shine through it.
    this.dark.setPosition(host.kiwi.x, host.kiwi.y).setScale((CAVES.lightPx * this.light) / DARK_HOLE_PX);
    this.shine(this.glows, host.shots(), 'soft-light', 0x8fe0ff, 0.6);
    this.shine(this.eyes, host.enemies().filter((e) => e.visible && !e.piece), 'eyes', 0xffffff, 1);
  }

  private shine(pool: Phaser.GameObjects.Image[], at: readonly { x: number; y: number; rotation: number }[], texture: string, tint: number, alpha: number): void {
    at.forEach((p, i) => {
      const o = (pool[i] ??= this.host.scene.add.image(0, 0, texture).setDepth(22.6).setTint(tint).setBlendMode('ADD').setAlpha(alpha));
      o.setVisible(true).setPosition(p.x, p.y).setRotation(p.rotation);
    });
    for (let i = at.length; i < pool.length; i++) pool[i].setVisible(false);
  }
}
