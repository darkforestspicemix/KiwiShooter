import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { PropView } from '../view/types';

interface Standing {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  until: number;
  reach: number;
}

/** Glow-worm lanterns standing about, each drawing predators to it until it bursts (MortarWeapon sees to that). */
export class Lanterns {
  private all: Standing[] = [];

  constructor(private scene: Phaser.Scene) {}

  add(at: Vec2, until: number, reach: number): void {
    const img = this.scene.add.image(at.x, at.y - 10, 'lantern').setDepth(9);
    const glow = this.scene.add.image(at.x, at.y, 'soft-light').setDepth(22.7).setTint(0x9dffb0).setBlendMode('ADD').setAlpha(0.75);
    glow.setScale((reach * 0.9) / glow.width);
    this.all.push({ img, glow, until, reach });
    sfx.play('lantern', at);
  }

  update(now: number): void {
    this.all = this.all.filter((l) => {
      if (now < l.until) {
        const left = l.until - now;
        l.img.setScale(left < 500 ? 1 + 0.12 * Math.sin(now / 25) : 1); // about to burst
        return true;
      }
      l.img.destroy();
      l.glow.destroy();
      return false;
    });
  }

  /** The nearest one close enough to draw `from` to it. */
  lureFor(from: Vec2): Vec2 | null {
    let best: Vec2 | null = null;
    let bd = Infinity;
    for (const { img, reach } of this.all) {
      const d = Math.hypot(img.x - from.x, img.y - from.y);
      if (d < reach && d < bd) [best, bd] = [{ x: img.x, y: img.y + 10 }, d];
    }
    return best;
  }

  views(): PropView[] {
    return this.all.map(({ img }) => ({ id: idOf(img), kind: 'lantern', x: img.x, y: img.y + 10, rotation: 0, lift: 0, held: false, visible: true }));
  }
}
