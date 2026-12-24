import type Phaser from 'phaser';
import type { GoalHome } from '../goals/GoalRun';
import { homeMarker } from '../systems/offscreen';
import { isTouch } from '../view/stage';

const RADIUS = 27;
/** With the kiwi this close (world pixels) the sign has done its job. */
const HIDE_PX = 130;

/** A round sign with a picture of home and a pointer on its rim: which way back, always in view. */
export class HomeSign {
  private box: Phaser.GameObjects.Container;
  private rim: Phaser.GameObjects.Graphics;
  private pointer: Phaser.GameObjects.Graphics;
  private picture: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.rim = scene.add.graphics();
    this.pointer = scene.add.graphics();
    this.pointer.fillStyle(0x1c130a, 0.9).fillTriangle(RADIUS - 1, -15, RADIUS + 23, 0, RADIUS - 1, 15);
    this.pointer.fillStyle(0xffc23a).fillTriangle(RADIUS + 1, -10, RADIUS + 18, 0, RADIUS + 1, 10);
    this.picture = scene.add.image(0, 0, '__DEFAULT');
    this.box = scene.add.container(0, 0, [this.pointer, this.rim, this.picture]).setScrollFactor(0).setDepth(96).setVisible(false);
  }

  /** `home` null: nothing to come back to. `project` maps a world point to the screen (the 3D view passes its own). */
  update(home: GoalHome | null, kiwi: { x: number; y: number }, now: number, project?: (x: number, y: number) => { x: number; y: number }): void {
    this.box.setVisible(!!home);
    if (!home) return;
    const { scene } = this.box;
    const { worldView: view, zoom } = scene.cameras.main;
    const at = project ? project(home.at.x, home.at.y) : { x: (home.at.x - view.x) * zoom, y: (home.at.y - view.y) * zoom };
    const m = homeMarker({ x: 0, y: 0, width: scene.scale.width, height: scene.scale.height }, at, isTouch() ? 1.5 : 1.9);
    const away = Math.hypot(home.at.x - kiwi.x, home.at.y - kiwi.y);
    const bob = Math.sin(now / (home.call ? 110 : 260)) * (home.call ? 5 : 2);
    this.box
      .setPosition(m.x + Math.cos(m.angle) * bob, m.y + Math.sin(m.angle) * bob)
      .setScale(home.call ? 1.28 + Math.sin(now / 110) * 0.06 : 1.05)
      .setAlpha(Math.min(1, Math.max(0, (away - HIDE_PX) / 60)) * (home.call ? 1 : 0.92));
    this.pointer.setRotation(m.angle);
    if (this.picture.texture.key !== home.picture) {
      this.picture.setTexture(home.picture);
      this.picture.setScale(((RADIUS - 5) * 2) / Math.max(this.picture.width, this.picture.height));
    }
    this.rim.clear().fillStyle(0x0b1413, 0.88).fillCircle(0, 0, RADIUS).lineStyle(3, home.call ? 0xffc23a : 0xc79a5b).strokeCircle(0, 0, RADIUS);
  }
}
