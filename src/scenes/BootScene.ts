import Phaser from 'phaser';

/** Draws placeholder textures in code, so the game runs with no asset files. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const g = this.make.graphics({ x: 0, y: 0 }, false);

    // Kiwi: brown body, long beak pointing right (angle 0), little eye.
    g.clear();
    g.fillStyle(0x7a5230).fillCircle(22, 22, 18);
    g.fillStyle(0x5e3d22).fillCircle(16, 26, 8);
    g.fillStyle(0xe8d9a8).fillTriangle(36, 19, 36, 25, 54, 22);
    g.fillStyle(0x000000).fillCircle(31, 17, 2.5);
    g.generateTexture('kiwi', 56, 44);

    // Rat (faces right): grey body, pink nose, ears and tail.
    g.clear();
    g.lineStyle(3, 0xd99aa0).beginPath().moveTo(4, 14).lineTo(12, 14).strokePath();
    g.fillStyle(0x6e6a66).fillEllipse(22, 14, 24, 16);
    g.fillStyle(0x86827d).fillEllipse(32, 14, 12, 10);
    g.fillStyle(0x8f8a85).fillCircle(28, 6, 4).fillCircle(28, 22, 4);
    g.fillStyle(0xe59aa3).fillCircle(39, 14, 2.5);
    g.fillStyle(0x000000).fillCircle(33, 11, 1.5).fillCircle(33, 17, 1.5);
    g.generateTexture('rat', 42, 28);

    // Fern seed bullet.
    g.clear();
    g.fillStyle(0xb6e36b).fillEllipse(8, 4, 16, 8);
    g.fillStyle(0x6a9a2a).fillEllipse(6, 4, 8, 4);
    g.generateTexture('seed', 16, 8);

    // Kauri seed pellet (scatter).
    g.clear();
    g.fillStyle(0xc89a58).fillCircle(5, 5, 5);
    g.fillStyle(0x8a6430).fillCircle(4, 4, 2);
    g.generateTexture('kauri', 10, 10);

    // Moa egg (mortar shell).
    g.clear();
    g.fillStyle(0xf4ecd8).fillEllipse(9, 12, 18, 24);
    g.fillStyle(0xd9cfb5).fillCircle(6, 9, 2).fillCircle(12, 15, 1.5).fillCircle(11, 6, 1.5);
    g.generateTexture('egg', 18, 24);

    // Tree (top-down canopy).
    g.clear();
    g.fillStyle(0x1f4d1a).fillCircle(40, 40, 38);
    g.fillStyle(0x2f6b25).fillCircle(32, 32, 24);
    g.fillStyle(0x3c8030).fillCircle(46, 28, 12);
    g.generateTexture('tree', 80, 80);

    // Fallen log.
    g.clear();
    g.fillStyle(0x5a3a1e).fillRoundedRect(0, 0, 140, 36, 14);
    g.fillStyle(0x7b5530).fillRoundedRect(6, 6, 128, 10, 5);
    g.fillStyle(0xa77b4a).fillCircle(128, 18, 12);
    g.fillStyle(0x7b5530).fillCircle(128, 18, 6);
    g.generateTexture('log', 140, 36);

    // Ground tile with some fern speckles.
    g.clear();
    g.fillStyle(0x2c4a22).fillRect(0, 0, 64, 64);
    g.fillStyle(0x34562a);
    for (const [x, y] of [[8, 10], [40, 6], [22, 34], [52, 44], [12, 52], [36, 56]]) {
      g.fillCircle(x, y, 3);
    }
    g.generateTexture('ground', 64, 64);

    // Crosshair.
    g.clear();
    g.lineStyle(2, 0xffffff, 0.9).strokeCircle(12, 12, 9);
    g.fillStyle(0xffffff).fillCircle(12, 12, 2);
    g.generateTexture('crosshair', 24, 24);

    g.destroy();
    this.scene.start('Game');
  }
}
