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

    // Cat (faces right): orange tabby with stripes, ears, tail.
    g.clear();
    g.lineStyle(4, 0xd9822b).beginPath().moveTo(2, 12).lineTo(12, 16).strokePath();
    g.fillStyle(0xe08a2e).fillEllipse(24, 16, 28, 18);
    g.fillStyle(0xb8651c).fillRect(16, 8, 3, 16).fillRect(23, 7, 3, 18);
    g.fillStyle(0xe8963a).fillCircle(37, 16, 8);
    g.fillStyle(0xe08a2e).fillTriangle(36, 6, 42, 9, 37, 11).fillTriangle(36, 26, 42, 23, 37, 21);
    g.fillStyle(0x2a5d1a).fillCircle(41, 13, 1.8).fillCircle(41, 19, 1.8);
    g.generateTexture('cat', 46, 32);

    // Possum (faces right): grey-brown, big dark eyes, bushy dark tail.
    g.clear();
    g.fillStyle(0x3b302a).fillEllipse(8, 16, 16, 12);
    g.fillStyle(0x6d5f55).fillEllipse(22, 16, 24, 20);
    g.fillStyle(0x857568).fillCircle(34, 16, 8);
    g.fillStyle(0x5a4c43).fillCircle(32, 8, 4).fillCircle(32, 24, 4);
    g.fillStyle(0x000000).fillCircle(38, 12, 2.5).fillCircle(38, 20, 2.5);
    g.fillStyle(0xe8b4b8).fillCircle(42, 16, 2);
    g.generateTexture('possum', 46, 32);

    // Dog (faces right): big brown body, floppy ears, collar.
    g.clear();
    g.lineStyle(5, 0x7a4d24).beginPath().moveTo(2, 20).lineTo(12, 20).strokePath();
    g.fillStyle(0x8b5a2b).fillEllipse(26, 20, 36, 26);
    g.fillStyle(0xc0392b).fillRect(38, 11, 4, 18);
    g.fillStyle(0x9c6a35).fillEllipse(48, 20, 18, 16);
    g.fillStyle(0x5e3a18).fillEllipse(44, 8, 10, 6).fillEllipse(44, 32, 10, 6);
    g.fillStyle(0x1a1a1a).fillCircle(56, 20, 3);
    g.fillStyle(0x000000).fillCircle(50, 15, 1.8).fillCircle(50, 25, 1.8);
    g.generateTexture('dog', 60, 40);

    // Wild Boar (faces right): big, dark and bristly, with tusks and a mane.
    g.clear();
    g.fillStyle(0x2b1d14).fillEllipse(40, 32, 70, 50);
    g.fillStyle(0x3d2a1c).fillEllipse(38, 32, 56, 38);
    g.fillStyle(0x1c120c);
    for (let i = 0; i < 6; i++) g.fillTriangle(14 + i * 9, 10, 20 + i * 9, 10, 17 + i * 9, 2); // bristles
    g.fillStyle(0x4a3322).fillEllipse(72, 32, 26, 30);
    g.fillStyle(0x6b4a33).fillEllipse(84, 32, 12, 16); // snout
    g.fillStyle(0x1a1a1a).fillCircle(88, 29, 1.8).fillCircle(88, 35, 1.8);
    g.fillStyle(0xf2ead8).fillTriangle(78, 20, 92, 16, 82, 24).fillTriangle(78, 44, 92, 48, 82, 40); // tusks
    g.fillStyle(0xd04a2a).fillCircle(74, 24, 2.4).fillCircle(74, 40, 2.4); // eyes
    g.fillStyle(0x2b1d14).fillTriangle(62, 14, 70, 8, 70, 20).fillTriangle(62, 50, 70, 56, 70, 44); // ears
    g.generateTexture('boar', 96, 64);

    // Possum shot (a thrown pebble).
    g.clear();
    g.fillStyle(0x9a948c).fillCircle(6, 6, 6);
    g.fillStyle(0x6f6a64).fillCircle(4, 4, 2.5);
    g.generateTexture('pebble', 12, 12);

    // Telegraph marker shown over an enemy about to attack.
    g.clear();
    g.fillStyle(0xffd23f).fillTriangle(10, 0, 20, 18, 0, 18);
    g.fillStyle(0x000000).fillRect(9, 5, 2, 7).fillRect(9, 14, 2, 2);
    g.generateTexture('alert', 20, 18);

    // Off-screen enemy arrow (points right).
    g.clear();
    g.fillStyle(0x000000, 0.5).fillTriangle(2, 2, 26, 13, 2, 24);
    g.fillStyle(0xff6b4a).fillTriangle(4, 5, 22, 13, 4, 21);
    g.generateTexture('arrow', 28, 26);

    // Dazed stars.
    g.clear();
    g.fillStyle(0xffe27a);
    for (const [x, y] of [[5, 9], [15, 3], [25, 9]]) g.fillCircle(x, y, 3.2);
    g.fillStyle(0xfff6c8);
    for (const [x, y] of [[5, 9], [15, 3], [25, 9]]) g.fillCircle(x, y, 1.4);
    g.generateTexture('dizzy', 30, 13);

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

    // Upright log: its own texture, because static physics bodies don't rotate with the sprite.
    g.clear();
    g.fillStyle(0x5a3a1e).fillRoundedRect(0, 0, 36, 140, 14);
    g.fillStyle(0x7b5530).fillRoundedRect(20, 6, 10, 128, 5);
    g.fillStyle(0xa77b4a).fillCircle(18, 128, 12);
    g.fillStyle(0x7b5530).fillCircle(18, 128, 6);
    g.generateTexture('logV', 36, 140);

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

    // Collectibles: a glowing disc behind each so they stand out from the ground.
    const glow = (c: number) => {
      g.fillStyle(c, 0.25).fillCircle(24, 24, 23);
      g.lineStyle(2, c, 0.9).strokeCircle(24, 24, 22);
    };
    g.clear();
    glow(0xffd23f);
    g.fillStyle(0xe8a317).fillRoundedRect(13, 16, 22, 22, 5); // honey jar
    g.fillStyle(0xf6c445).fillRoundedRect(16, 19, 8, 14, 3);
    g.fillStyle(0xf4ecd8).fillRect(12, 11, 24, 6); // lid
    g.generateTexture('pickup-honey', 48, 48);

    g.clear();
    glow(0x6fd0ff);
    g.fillStyle(0x7a5230).fillEllipse(24, 24, 12, 30); // feather
    g.fillStyle(0x9c6a3d).fillEllipse(22, 22, 6, 24);
    g.lineStyle(2, 0x3b2615).beginPath().moveTo(24, 40).lineTo(24, 10).strokePath();
    g.generateTexture('pickup-feather', 48, 48);

    g.clear();
    glow(0xff7a3a);
    g.fillStyle(0x8a5a2b).fillRect(12, 12, 24, 24); // crate
    g.lineStyle(2, 0x5a3a1e).strokeRect(12, 12, 24, 24).beginPath().moveTo(12, 12).lineTo(36, 36).strokePath();
    g.fillStyle(0xffd23f).fillCircle(24, 24, 5);
    g.generateTexture('pickup-crate', 48, 48);

    // Arrow toward off-screen collectibles (green).
    g.clear();
    g.fillStyle(0x000000, 0.5).fillTriangle(2, 2, 26, 13, 2, 24);
    g.fillStyle(0x6fd04a).fillTriangle(4, 5, 22, 13, 4, 21);
    g.generateTexture('arrow-pickup', 28, 26);

    // Power weapon projectiles.
    g.clear();
    g.fillStyle(0xdff4ff).fillCircle(4, 4, 4); // hail
    g.fillStyle(0xffffff).fillCircle(3, 3, 1.5);
    g.generateTexture('hail', 8, 8);
    g.clear();
    g.fillStyle(0x6b8e23).fillTriangle(0, 4, 22, 0, 12, 10).fillTriangle(0, 18, 22, 22, 12, 12); // flax boomerang
    g.fillStyle(0x8fbc3a).fillCircle(12, 11, 4);
    g.generateTexture('boomerang', 22, 22);
    g.clear();
    g.fillStyle(0x3b2a1a).fillEllipse(8, 5, 14, 8); // huhu beetle
    g.fillStyle(0x6b4a2a).fillEllipse(10, 5, 6, 6);
    g.lineStyle(1, 0x3b2a1a).beginPath().moveTo(14, 3).lineTo(17, 0).moveTo(14, 7).lineTo(17, 10).strokePath();
    g.generateTexture('huhu', 18, 10);

    // Portal: rings of teal and violet around a bright core.
    g.clear();
    for (const [r, c, a] of [[46, 0x7a4cff, 0.35], [38, 0x3fd0c8, 0.6], [30, 0x7a4cff, 0.8], [21, 0x3fd0c8, 0.9], [12, 0xe8fbff, 1]] as const) {
      g.fillStyle(c, a).fillCircle(48, 48, r);
    }
    g.lineStyle(3, 0xe8fbff, 0.9).beginPath().arc(48, 48, 34, 0, Math.PI * 1.2).strokePath();
    g.lineStyle(3, 0xe8fbff, 0.6).beginPath().arc(48, 48, 26, Math.PI, Math.PI * 2.1).strokePath();
    g.generateTexture('portal', 96, 96);
    g.clear();
    g.fillStyle(0x000000, 0.5).fillTriangle(2, 2, 26, 13, 2, 24);
    g.fillStyle(0x9b7aff).fillTriangle(4, 5, 22, 13, 4, 21);
    g.generateTexture('arrow-portal', 28, 26);

    // Trophy: a golden kiwi on a pedestal.
    g.clear();
    g.fillStyle(0x8a6a1a).fillRect(14, 56, 52, 12);
    g.fillStyle(0xb8901f).fillRect(22, 46, 36, 12);
    g.fillStyle(0xffd23f).fillEllipse(38, 30, 40, 30);
    g.fillStyle(0xfff0a0).fillEllipse(32, 24, 14, 9);
    g.fillStyle(0xffd23f).fillTriangle(56, 26, 56, 32, 78, 30);
    g.fillStyle(0x3b2a00).fillCircle(50, 24, 2.5);
    g.fillStyle(0xffd23f).fillRect(30, 42, 4, 6).fillRect(42, 42, 4, 6);
    g.generateTexture('trophy', 80, 70);

    // Small soft dot for particles.
    g.clear();
    g.fillStyle(0xffffff).fillCircle(4, 4, 4);
    g.generateTexture('spark', 8, 8);

    g.destroy();
    // ?play skips the menu (handy when testing).
    const skipMenu = new URLSearchParams(window.location.search).has('play');
    this.scene.start(skipMenu ? 'Game' : 'Menu');
  }
}
