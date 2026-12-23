import Phaser from 'phaser';

const R = 15;

/**
 * The aim point, drawn on the HUD so no light, mist or colour grade can swallow it.
 * Red inside a white line inside a dark edge: whatever is behind it, at least one of the three stands out.
 */
export class Crosshair {
  /** The aim point in the world (pixels). */
  x = 0;
  y = 0;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(400);
    const layers: [number, number, number][] = [[8, 0x0a0505, 0.75], [5, 0xffffff, 0.95], [3, 0xff1f2e, 1]];
    for (const [w, color, alpha] of layers) {
      this.g.lineStyle(w, color, alpha);
      // Four arcs, open where the ticks point in. The wider lines also reach a little further at each end.
      const over = (w - 3) * 0.028;
      for (let i = 0; i < 4; i++) {
        const mid = Math.PI / 4 + (i * Math.PI) / 2;
        this.g.beginPath();
        this.g.arc(0, 0, R, mid - 0.5 - over, mid + 0.5 + over);
        this.g.strokePath();
      }
      this.g.fillStyle(color, alpha).fillCircle(0, 0, 1.6 + (w - 3) * 0.5);
    }
  }

  /** `screen` is where the mouse is; `world` is the point it aims at. */
  setPosition(screen: { x: number; y: number }, world: { x: number; y: number }): void {
    this.g.setPosition(screen.x, screen.y);
    this.x = world.x;
    this.y = world.y;
  }

  setVisible(on: boolean): void {
    this.g.setVisible(on);
  }
}
