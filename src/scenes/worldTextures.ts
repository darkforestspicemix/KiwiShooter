import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/** A picture painted with gradients, which Phaser's graphics can't do. */
function painted(scene: Phaser.Scene, key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** The 2D view's sprites for the Autumn Forest, the Glow-worm Caves and the Volcano. */
export function worldTextures(scene: Phaser.Scene, g: G): void {
  const speckled = (key: string, base: number, bits: [number, number][], r: number, colors: number[]) => {
    g.clear();
    g.fillStyle(base).fillRect(0, 0, 64, 64);
    bits.forEach(([x, y], i) => g.fillStyle(colors[i % colors.length]).fillEllipse(x, y, r * 2, r * 1.3));
    g.generateTexture(key, 64, 64);
  };
  const bits: [number, number][] = [[8, 10], [40, 6], [22, 34], [52, 44], [12, 52], [36, 56], [56, 20], [30, 18]];

  // --- Autumn Forest ---
  speckled('ground-leaves', 0x5a4322, bits, 3.2, [0xa8571c, 0x8a3c16, 0xb98324, 0x6e4c20]);
  g.clear();
  g.fillStyle(0x8f3f14).fillCircle(40, 40, 38);
  g.fillStyle(0xc4631a).fillCircle(33, 33, 26);
  g.fillStyle(0xe59a2a).fillCircle(46, 28, 13).fillCircle(26, 48, 8);
  g.fillStyle(0xf4c04a).fillCircle(34, 24, 6);
  g.generateTexture('tree-autumn', 80, 80);
  g.clear();
  g.fillStyle(0x3a2410, 0.4).fillEllipse(50, 56, 94, 76);
  for (let i = 0; i < 60; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt(i / 60) * 38;
    g.fillStyle([0xc8641a, 0xe08c22, 0x9c3a14, 0xd8a634, 0x7c4a1a][i % 5]).fillEllipse(50 + Math.cos(a) * d, 50 + Math.sin(a) * d * 0.85, 17, 10);
  }
  g.generateTexture('leaf-pile', 100, 100);
  g.clear();
  g.fillStyle(0xf08a1c).fillEllipse(8, 5, 15, 8);
  g.lineStyle(1.5, 0x8a3c10).beginPath().moveTo(0, 5).lineTo(15, 5).strokePath();
  g.generateTexture('leaf', 16, 10);

  // --- Glow-worm Caves ---
  speckled('ground-cave', 0x2a3340, bits, 3.5, [0x323d4c, 0x232b36, 0x3a4656]);
  const stone = (key: string, [dark, mid, light, spot]: number[]) => {
    g.clear();
    g.fillStyle(dark).fillCircle(32, 32, 28);
    g.fillStyle(mid).fillCircle(27, 27, 19);
    g.fillStyle(light).fillCircle(23, 22, 9);
    g.fillStyle(spot).fillCircle(43, 41, 5).fillCircle(36, 48, 3);
    g.generateTexture(key, 64, 64);
  };
  stone('rock-cave', [0x3a4658, 0x526176, 0x7488a0, 0x3fb8ff]);
  const ridge = (name: string, [dark, light, spot]: number[]) => {
    for (const upright of [false, true]) {
      const [w, h] = upright ? [36, 140] : [140, 36];
      g.clear();
      g.fillStyle(dark).fillRoundedRect(0, 0, w, h, 14);
      g.fillStyle(light);
      if (upright) g.fillRoundedRect(7, 6, 11, 128, 5);
      else g.fillRoundedRect(6, 7, 128, 11, 5);
      g.fillStyle(spot);
      for (const k of [24, 66, 112]) g.fillCircle(upright ? 25 : k, upright ? k : 25, 3);
      g.generateTexture(`${upright ? 'logV' : 'log'}-${name}`, w, h);
    }
  };
  ridge('ridge', [0x36424f, 0x5a6a7e, 0x3fb8ff]);
  g.clear();
  for (const [x, y, r] of [[18, 26, 10], [34, 18, 13], [44, 34, 8], [28, 40, 7]]) {
    g.fillStyle(0x1f6fb0).fillCircle(x, y, r);
    g.fillStyle(0x7fe0ff).fillCircle(x - r * 0.2, y - r * 0.2, r * 0.62);
  }
  g.generateTexture('lantern-mushrooms', 56, 50);
  g.clear(); // seen from below, so to speak: the point comes first
  g.fillStyle(0x5a6a7e).fillTriangle(4, 0, 32, 0, 18, 62);
  g.fillStyle(0x8296ac).fillTriangle(8, 0, 18, 0, 17, 50);
  g.generateTexture('falling-stalactite', 36, 62);
  g.clear();
  g.fillStyle(0xff4030).fillCircle(4, 4, 3).fillCircle(4, 14, 3);
  g.fillStyle(0xffd0b0).fillCircle(5, 4, 1.4).fillCircle(5, 14, 1.4);
  g.generateTexture('eyes', 10, 18);
  g.clear();
  g.fillStyle(0xe8fbff).fillEllipse(8, 5, 16, 7);
  g.fillStyle(0x3fc4ff).fillEllipse(6, 5, 9, 4);
  g.generateTexture('glowbolt', 16, 10);
  g.clear();
  g.fillStyle(0xb04ae0).fillCircle(8, 8, 8);
  g.fillStyle(0xf0b8ff).fillCircle(7, 6, 4);
  g.generateTexture('spore', 16, 16);
  // Darkness with a soft hole in the middle; its radius here is what CavesHazard scales by.
  painted(scene, 'darkness', 512, 512, (x) => {
    const r = x.createRadialGradient(256, 256, 0, 256, 256, DARK_HOLE_PX * 1.25);
    r.addColorStop(0, 'rgba(2,5,12,0)');
    r.addColorStop(0.5, 'rgba(2,5,12,0.12)');
    r.addColorStop(1, 'rgba(2,5,12,0.93)');
    x.fillStyle = r;
    x.fillRect(0, 0, 512, 512);
  });
  painted(scene, 'soft-light', 128, 128, (x) => {
    const r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.3, 'rgba(255,255,255,0.4)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r;
    x.fillRect(0, 0, 128, 128);
  });

  // --- The Volcano ---
  speckled('ground-ash', 0x352c2a, bits, 3.5, [0x2a2220, 0x40352f, 0x4a2c20]);
  stone('rock-lava', [0x1e1816, 0x362c29, 0x544743, 0xff6a1c]);
  ridge('burnt', [0x15100e, 0x2e2420, 0xd8481a]);
  g.clear();
  g.fillStyle(0x2a201d).fillCircle(26, 26, 24);
  g.fillStyle(0x453631).fillCircle(21, 20, 14);
  g.fillStyle(0xff7a26).fillCircle(34, 34, 5).fillCircle(20, 38, 3).fillCircle(38, 20, 2.5);
  g.generateTexture('falling-boulder', 52, 52);
  g.clear();
  g.fillStyle(0xff5a14, 0.55).fillEllipse(9, 8, 18, 16);
  g.fillStyle(0xff9a2a).fillCircle(12, 8, 6);
  g.fillStyle(0xfff0b8).fillCircle(13, 8, 3);
  g.generateTexture('fireball', 20, 16);

  // --- Their bosses, all facing right ---
  g.clear(); // The Stag
  g.fillStyle(0x5e2f14).fillEllipse(34, 40, 58, 36);
  g.fillStyle(0x8a4a22).fillEllipse(34, 38, 48, 26);
  g.fillStyle(0x6e3a1a).fillEllipse(58, 40, 18, 28);
  g.fillStyle(0xa05c2c).fillEllipse(72, 40, 24, 15);
  g.fillStyle(0x1a1210).fillCircle(83, 40, 3);
  g.fillStyle(0xd04a2a).fillCircle(74, 35, 2).fillCircle(74, 45, 2);
  g.lineStyle(4, 0xe4d4b4);
  for (const s of [-1, 1]) {
    const y = (d: number) => 40 + s * d;
    g.beginPath().moveTo(66, y(6)).lineTo(58, y(20)).lineTo(66, y(34)).moveTo(60, y(16)).lineTo(74, y(20)).moveTo(60, y(25)).lineTo(76, y(29)).strokePath();
  }
  g.generateTexture('stag', 90, 80);
  g.clear(); // White Possum
  g.fillStyle(0xe0a8a0).fillEllipse(8, 28, 18, 9);
  g.fillStyle(0xb4b0ac).fillEllipse(36, 28, 48, 40);
  g.fillStyle(0xe6e2de).fillEllipse(35, 27, 40, 30);
  for (const [x, y, r] of [[24, 18, 5], [32, 28, 6], [22, 34, 4], [40, 18, 4]]) {
    g.fillStyle(0x2f8fd0).fillCircle(x, y, r);
    g.fillStyle(0x9ff0ff).fillCircle(x, y, r * 0.55);
  }
  g.fillStyle(0xf2efec).fillCircle(60, 28, 14);
  g.fillStyle(0xe0a8a0).fillCircle(55, 14, 6).fillCircle(55, 42, 6).fillCircle(74, 28, 2.5);
  g.fillStyle(0xff3050).fillCircle(66, 22, 3).fillCircle(66, 34, 3);
  g.generateTexture('whitepossum', 78, 56);
  g.clear(); // The Goat
  g.fillStyle(0x1a1514).fillEllipse(34, 36, 56, 38);
  g.fillStyle(0x322826).fillEllipse(34, 34, 46, 26);
  g.fillStyle(0x4a3c38).fillEllipse(66, 36, 26, 18);
  g.fillStyle(0xcfc4bc).fillEllipse(70, 36, 18, 6);
  g.fillStyle(0xffb02a).fillCircle(68, 30, 2.2).fillCircle(68, 42, 2.2);
  for (const s of [-1, 1]) {
    g.lineStyle(7, 0x5a4a42).beginPath().arc(50, 36 + s * 16, 13, s > 0 ? -0.6 : 0.6, s > 0 ? 2.8 : -2.8, s < 0).strokePath();
    g.fillStyle(0xff7a26).fillCircle(60, 36 + s * 24, 2.4).fillCircle(50, 36 + s * 29, 2.4).fillCircle(40, 36 + s * 24, 2.4);
  }
  g.generateTexture('goat', 84, 72);
}

/** Radius of the clear middle of the 'darkness' picture. */
export const DARK_HOLE_PX = 32;
