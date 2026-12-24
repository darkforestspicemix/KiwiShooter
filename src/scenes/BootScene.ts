import Phaser from 'phaser';
import { worldTextures } from './worldTextures';

const PORTRAITS = ['kiwi', 'rat', 'cat', 'possum', 'dog', 'stoat', 'matriarch', 'hedgehog', 'bighog', 'boar', 'stag', 'whitepossum', 'goat', 'ferret', 'wallaby', 'skitter', 'spider', 'centipede', 'leech', 'lizard', 'basilisk', 'croc', 'rattler', 'viper', 'scorpion', 'cobra', 'salamander', 'beetle', 'toad', 'dartfrog', 'eel', 'otter', 'hare', 'tahr', 'crab', 'octopus', 'jellyfish', 'wasp', 'weasel'];
/** On the menus from the start. */
const FIRST = ['kiwi', 'rat', 'boar'];
const ICONS = ['fern', 'frost', 'paua', 'kauri', 'mortar', 'hail', 'boomerang', 'huhu', 'dodge', 'call', 'trophy', 'grub', 'egg', 'nest', 'burrow', 'leaf', 'glow', 'ember', 'mud', 'wave', 'echo', 'lantern', 'dart', 'whip', 'pot', 'cactus', 'sand', 'vortex', 'flame', 'lavaball', 'steam', 'pocketgeyser', 'zap', 'buoy', 'blower', 'snowball', 'pincers', 'puffer', 'whirl', 'hive'];

/** Loads the pictures (menus, icons) and draws the 2D view's sprites in code. A picture that fails to load is simply not shown. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.setPath(`${import.meta.env.BASE_URL}art/`);
    this.load.image('key', 'key.webp');
    for (const i of ICONS) this.load.image(`icon-${i}`, `icon-${i}.webp`);
    for (const p of FIRST) this.load.image(`portrait-${p}`, `portrait-${p}.webp`);
  }

  create(): void {
    // The other portraits are only needed later: fetch them without holding up the menu.
    for (const p of PORTRAITS) if (!FIRST.includes(p)) this.load.image(`portrait-${p}`, `portrait-${p}.webp`);
    this.load.start();
    const emberTex = this.textures.createCanvas('ember', 32, 32);
    if (emberTex) {
      const x = emberTex.getContext();
      const r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, 'rgba(255,236,190,1)');
      r.addColorStop(0.25, 'rgba(255,150,60,0.8)');
      r.addColorStop(1, 'rgba(255,90,20,0)');
      x.fillStyle = r;
      x.fillRect(0, 0, 32, 32);
      emberTex.refresh();
    }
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

    // Goals: grubs, eggs, the nest and the burrow, and arrows that show the way.
    g.clear();
    g.fillStyle(0x1c130a, 0.35).fillEllipse(17, 13, 32, 14);
    for (let i = 0; i < 6; i++) g.fillStyle(i % 2 ? 0xf0dcae : 0xe0c48c).fillEllipse(6 + i * 4.4, 11, 9, 11 + Math.sin((i / 5) * Math.PI) * 4);
    g.fillStyle(0x7a3b17).fillCircle(31, 11, 4);
    g.generateTexture('goal-grub', 36, 22);
    g.clear();
    g.fillStyle(0x1c130a, 0.3).fillEllipse(11, 15, 20, 16);
    g.fillStyle(0xe9ecd6).fillEllipse(11, 13, 17, 22);
    g.fillStyle(0xffffff, 0.8).fillEllipse(8, 9, 5, 8);
    g.generateTexture('goal-egg', 22, 26);
    g.clear();
    g.fillStyle(0x4a3018).fillCircle(36, 36, 35);
    g.fillStyle(0x24160b).fillCircle(36, 36, 23);
    for (let i = 0; i < 26; i++) {
      const a = i * 0.77;
      const b = a + 0.55;
      g.lineStyle(3, [0x8a6236, 0x6b4826, 0xa67c48][i % 3]).beginPath().moveTo(36 + Math.cos(a) * 31, 36 + Math.sin(a) * 31).lineTo(36 + Math.cos(b) * (25 + (i % 4) * 2), 36 + Math.sin(b) * (25 + (i % 4) * 2)).strokePath();
    }
    g.generateTexture('goal-nest', 72, 72);
    g.clear();
    g.fillStyle(0x2f4a1e).fillEllipse(48, 36, 94, 70);
    g.fillStyle(0x44662a).fillEllipse(46, 30, 78, 52);
    g.fillStyle(0x0a0705).fillEllipse(48, 50, 38, 34);
    g.lineStyle(5, 0x6b4826).beginPath().arc(48, 50, 21, Math.PI, Math.PI * 2).strokePath();
    g.generateTexture('goal-burrow', 96, 72);
    g.clear();
    g.fillStyle(0x000000, 0.5).fillTriangle(2, 2, 26, 13, 2, 24);
    g.fillStyle(0xffc23a).fillTriangle(4, 5, 22, 13, 4, 21);
    g.generateTexture('arrow-goal', 28, 26);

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

    // Portal: rings around a bright core, in white: each takes the colour of the map it leads to.
    g.clear();
    for (const [r, c, a] of [[46, 0xffffff, 0.3], [38, 0xb0b0b0, 0.6], [30, 0xffffff, 0.8], [21, 0xa0a0a0, 0.9], [12, 0xffffff, 1]] as const) {
      g.fillStyle(c, a).fillCircle(48, 48, r);
    }
    g.lineStyle(3, 0xe8fbff, 0.9).beginPath().arc(48, 48, 34, 0, Math.PI * 1.2).strokePath();
    g.lineStyle(3, 0xe8fbff, 0.6).beginPath().arc(48, 48, 26, Math.PI, Math.PI * 2.1).strokePath();
    g.generateTexture('portal', 96, 96);
    g.clear();
    g.fillStyle(0x000000, 0.5).fillTriangle(2, 2, 26, 13, 2, 24);
    g.fillStyle(0xffffff).fillTriangle(4, 5, 22, 13, 4, 21); // tinted with the portal's colour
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

    worldTextures(this, g);

    // --- Winter Alps ---
    g.clear();
    g.fillStyle(0xe6eef5).fillRect(0, 0, 64, 64);
    g.fillStyle(0xd3e0ea);
    for (const [x, y] of [[10, 12], [44, 8], [24, 36], [54, 46], [8, 54], [38, 58]]) g.fillCircle(x, y, 4);
    g.fillStyle(0xffffff);
    for (const [x, y] of [[30, 14], [50, 28], [16, 44]]) g.fillCircle(x, y, 1.5);
    g.generateTexture('ground-snow', 64, 64);

    g.clear(); // snowy pine from above
    g.fillStyle(0x1e4a35).fillCircle(40, 40, 36);
    g.fillStyle(0x2a5e45).fillCircle(40, 40, 26);
    g.fillStyle(0x3a7458).fillCircle(40, 40, 15);
    g.fillStyle(0xf4f8fb, 0.9).fillCircle(30, 28, 9).fillCircle(52, 36, 7).fillCircle(38, 54, 8).fillCircle(40, 40, 5);
    g.generateTexture('tree-snow', 80, 80);

    g.clear();
    g.fillStyle(0x5a3a1e).fillRoundedRect(0, 0, 140, 36, 14);
    g.fillStyle(0xf4f8fb).fillRoundedRect(4, 2, 132, 12, 6);
    g.fillStyle(0xa77b4a).fillCircle(128, 18, 12);
    g.fillStyle(0x7b5530).fillCircle(128, 18, 6);
    g.generateTexture('log-snow', 140, 36);
    g.clear();
    g.fillStyle(0x5a3a1e).fillRoundedRect(0, 0, 36, 140, 14);
    g.fillStyle(0xf4f8fb).fillRoundedRect(2, 4, 12, 124, 6);
    g.fillStyle(0xa77b4a).fillCircle(18, 128, 12);
    g.fillStyle(0x7b5530).fillCircle(18, 128, 6);
    g.generateTexture('logV-snow', 36, 140);

    g.clear(); // snowdrift, whole and cracked
    g.fillStyle(0xc9d8e4).fillEllipse(36, 26, 70, 40);
    g.fillStyle(0xffffff).fillEllipse(32, 22, 58, 28);
    g.generateTexture('drift', 72, 48);
    g.clear();
    g.fillStyle(0xc9d8e4).fillEllipse(36, 26, 70, 40);
    g.fillStyle(0xf2f6f9).fillEllipse(32, 22, 58, 28);
    g.lineStyle(2, 0x9fb3c4).beginPath().moveTo(18, 14).lineTo(30, 26).lineTo(26, 36).moveTo(44, 10).lineTo(40, 24).lineTo(52, 32).strokePath();
    g.generateTexture('drift-cracked', 72, 48);

    g.clear(); // stoat (faces right): brown back, cream belly, black tail tip
    g.lineStyle(4, 0x8a5a3a).beginPath().moveTo(2, 12).lineTo(12, 12).strokePath();
    g.fillStyle(0x111111).fillCircle(3, 12, 3);
    g.fillStyle(0x8a5a3a).fillEllipse(22, 12, 28, 12);
    g.fillStyle(0xf2e6cf).fillEllipse(24, 15, 20, 5);
    g.fillStyle(0x9c6a45).fillEllipse(37, 12, 12, 10);
    g.fillStyle(0x000000).fillCircle(40, 9, 1.4).fillCircle(40, 15, 1.4).fillCircle(43, 12, 1.6);
    g.generateTexture('stoat', 46, 24);

    g.clear(); // Stoat Warlord: big, darker, white ruff
    g.lineStyle(7, 0x5a3a24).beginPath().moveTo(2, 24).lineTo(18, 24).strokePath();
    g.fillStyle(0x111111).fillCircle(4, 24, 5);
    g.fillStyle(0x6b4630).fillEllipse(38, 24, 52, 30);
    g.fillStyle(0xf2e6cf).fillEllipse(52, 24, 14, 26);
    g.fillStyle(0x7c5238).fillEllipse(64, 24, 22, 20);
    g.fillStyle(0xd04a2a).fillCircle(68, 18, 2.4).fillCircle(68, 30, 2.4);
    g.fillStyle(0x000000).fillCircle(74, 24, 2.4);
    g.fillStyle(0x6b4630).fillCircle(60, 12, 4).fillCircle(60, 36, 4);
    g.generateTexture('matriarch', 78, 48);

    g.clear(); // moving bump in the snow while it tunnels
    g.fillStyle(0xb8c9d6).fillEllipse(30, 20, 56, 32);
    g.fillStyle(0xffffff).fillEllipse(26, 16, 40, 20);
    g.fillStyle(0x9fb3c4).fillCircle(12, 26, 4).fillCircle(46, 28, 3).fillCircle(30, 32, 3);
    g.generateTexture('snow-bump', 60, 40);

    g.clear(); // frost shard
    g.fillStyle(0xbfe9ff).fillTriangle(0, 4, 16, 0, 16, 8);
    g.fillStyle(0xffffff).fillTriangle(6, 4, 16, 2, 16, 6);
    g.generateTexture('frost', 16, 8);

    // --- Coast ---
    g.clear();
    g.fillStyle(0xe3cf98).fillRect(0, 0, 64, 64);
    g.fillStyle(0xd6bf84);
    for (const [x, y] of [[8, 10], [40, 6], [22, 34], [52, 44], [12, 52], [36, 56], [56, 20]]) g.fillCircle(x, y, 2.5);
    g.fillStyle(0xf2e2b4);
    for (const [x, y] of [[28, 16], [48, 34], [14, 26]]) g.fillCircle(x, y, 1.5);
    g.generateTexture('ground-sand', 64, 64);

    g.clear(); // boulder from above
    g.fillStyle(0x6f6a62).fillCircle(32, 32, 28);
    g.fillStyle(0x8a857c).fillCircle(26, 26, 18);
    g.fillStyle(0xa39d92).fillCircle(22, 21, 8);
    g.fillStyle(0x5a554e).fillCircle(42, 42, 6);
    g.generateTexture('rock', 64, 64);

    g.clear(); // driftwood, bleached
    g.fillStyle(0x9c8a72).fillRoundedRect(0, 4, 140, 28, 12);
    g.fillStyle(0xc9b89c).fillRoundedRect(6, 9, 128, 8, 4);
    g.fillStyle(0x8a7860).fillCircle(20, 26, 3).fillCircle(90, 24, 3);
    g.generateTexture('drift-log', 140, 36);
    g.clear();
    g.fillStyle(0x9c8a72).fillRoundedRect(4, 0, 28, 140, 12);
    g.fillStyle(0xc9b89c).fillRoundedRect(9, 6, 8, 128, 4);
    g.fillStyle(0x8a7860).fillCircle(26, 20, 3).fillCircle(24, 90, 3);
    g.generateTexture('drift-logV', 36, 140);

    g.clear(); // hedgehog (faces right): spiky back, pale face
    g.fillStyle(0x4a3828);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.55 + (i / 8) * Math.PI * 0.9;
      g.fillTriangle(15 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, 15 + Math.cos(a + 0.25) * 9, 16 + Math.sin(a + 0.25) * 9, 15 + Math.cos(a + 0.12) * 16, 16 + Math.sin(a + 0.12) * 16);
    }
    g.fillStyle(0x7a5c3e).fillEllipse(16, 16, 22, 20);
    g.fillStyle(0xd8c2a0).fillEllipse(26, 16, 10, 10);
    g.fillStyle(0x000000).fillCircle(31, 16, 1.8).fillCircle(27, 13, 1.2).fillCircle(27, 19, 1.2);
    g.generateTexture('hedgehog', 34, 32);
    g.clear(); // curled up
    g.fillStyle(0x4a3828);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.fillTriangle(17 + Math.cos(a) * 10, 16 + Math.sin(a) * 10, 17 + Math.cos(a + 0.3) * 10, 16 + Math.sin(a + 0.3) * 10, 17 + Math.cos(a + 0.15) * 16, 16 + Math.sin(a + 0.15) * 16);
    }
    g.fillStyle(0x6b4f34).fillCircle(17, 16, 11);
    g.generateTexture('hedgehog-curled', 34, 32);

    g.clear(); // Giant Hedgehog (faces right)
    g.fillStyle(0x3b2c1f);
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * 0.5 + (i / 15) * Math.PI;
      g.fillTriangle(36 + Math.cos(a) * 22, 34 + Math.sin(a) * 22, 36 + Math.cos(a + 0.2) * 22, 34 + Math.sin(a + 0.2) * 22, 36 + Math.cos(a + 0.1) * 36, 34 + Math.sin(a + 0.1) * 36);
    }
    g.fillStyle(0x5c4330).fillEllipse(38, 34, 50, 44);
    g.fillStyle(0xd8c2a0).fillEllipse(60, 34, 22, 22);
    g.fillStyle(0x000000).fillCircle(70, 34, 3.5);
    g.fillStyle(0xd04a2a).fillCircle(62, 27, 2.4).fillCircle(62, 41, 2.4);
    g.generateTexture('bighog', 76, 68);
    g.clear(); // rolled up
    g.fillStyle(0x3b2c1f);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.fillTriangle(38 + Math.cos(a) * 22, 34 + Math.sin(a) * 22, 38 + Math.cos(a + 0.25) * 22, 34 + Math.sin(a + 0.25) * 22, 38 + Math.cos(a + 0.12) * 34, 34 + Math.sin(a + 0.12) * 34);
    }
    g.fillStyle(0x4e3826).fillCircle(38, 34, 24);
    g.lineStyle(3, 0x3b2c1f).strokeCircle(38, 34, 14);
    g.generateTexture('bighog-ball', 76, 68);

    g.clear(); // quill
    g.fillStyle(0x3b2c1f).fillTriangle(0, 1, 16, 3, 0, 5);
    g.fillStyle(0xe8dcc4).fillRect(0, 2, 4, 2);
    g.generateTexture('quill', 16, 6);

    g.clear(); // pāua disc: iridescent blue-green
    g.fillStyle(0x1f6f8b).fillCircle(7, 7, 7);
    g.fillStyle(0x3fd0a8).fillCircle(6, 6, 5);
    g.fillStyle(0x7a4cff, 0.8).fillCircle(8, 5, 2.5);
    g.fillStyle(0xe8fbff).fillCircle(5, 5, 1.5);
    g.generateTexture('paua', 14, 14);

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
