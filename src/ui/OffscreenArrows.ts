import Phaser from 'phaser';
import { edgeMarker } from '../systems/offscreen';

const MARGIN = 28;

/** Edge-of-screen arrows pointing at the last few enemies of a wave, so stragglers are easy to find. */
export class OffscreenArrows {
  private arrows: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    private maxShown: number,
    private texture = 'arrow',
  ) {}

  /** `targets` in world coordinates. Pass [] to hide all arrows. */
  update(targets: { x: number; y: number }[], now: number): void {
    const cam = this.scene.cameras.main;
    const view = cam.worldView;
    let used = 0;
    for (const t of targets.slice(0, this.maxShown)) {
      const m = edgeMarker(view, t, MARGIN);
      if (!m) continue;
      const arrow = this.arrows[used] ?? (this.arrows[used] = this.scene.add.image(0, 0, this.texture).setScrollFactor(0).setDepth(95));
      const bob = Math.sin(now / 150) * 3;
      arrow
        .setVisible(true)
        .setPosition(m.x - view.x + Math.cos(m.angle) * bob, m.y - view.y + Math.sin(m.angle) * bob)
        .setRotation(m.angle);
      used++;
    }
    for (let i = used; i < this.arrows.length; i++) this.arrows[i].setVisible(false);
  }
}
