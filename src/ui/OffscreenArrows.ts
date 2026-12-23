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

  /**
   * `targets` in world coordinates. Pass [] to hide all arrows.
   * `project` maps a world point to the screen; by default the 2D camera's, the 3D view passes its own.
   */
  update(targets: { x: number; y: number; color?: number }[], now: number, project?: (x: number, y: number) => { x: number; y: number }): void {
    const { worldView: view, zoom } = this.scene.cameras.main;
    const toScreen = project ?? ((x: number, y: number) => ({ x: (x - view.x) * zoom, y: (y - view.y) * zoom }));
    const screen = { x: 0, y: 0, width: this.scene.scale.width, height: this.scene.scale.height };
    let used = 0;
    for (const t of targets.slice(0, this.maxShown)) {
      const m = edgeMarker(screen, toScreen(t.x, t.y), MARGIN);
      if (!m) continue;
      const arrow = this.arrows[used] ?? (this.arrows[used] = this.scene.add.image(0, 0, this.texture).setScrollFactor(0).setDepth(95));
      const bob = Math.sin(now / 150) * 3;
      arrow
        .setVisible(true)
        .setTint(t.color ?? 0xffffff)
        .setPosition(m.x + Math.cos(m.angle) * bob, m.y + Math.sin(m.angle) * bob)
        .setRotation(m.angle);
      used++;
    }
    for (let i = used; i < this.arrows.length; i++) this.arrows[i].setVisible(false);
  }
}
