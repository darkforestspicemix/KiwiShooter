import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/** A picture painted with gradients, which Phaser's graphics can't do. */
function painted(scene: Phaser.Scene, key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** The 2D view's sprites for the Autumn Forest, the Glow-worm Caves, the Volcano, the Geyser Fields and the Stormy Fiord. */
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
  crawlers(g);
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

  // --- The Geyser Fields ---
  speckled('ground-sinter', 0xb0a690, bits, 3.5, [0xc4b9a0, 0xa09680, 0xb8824e]);
  stone('rock-sinter', [0x9a8d78, 0xc2b59c, 0xe2d8c2, 0xd08a3c]);
  ridge('bleached', [0x8a7e6c, 0xcfc4ae, 0x6a5f50]);
  g.clear();
  g.fillStyle(0xd98a3a, 0.5).fillCircle(32, 32, 31);
  g.fillStyle(0xd8ccb4).fillCircle(32, 32, 24);
  g.fillStyle(0xa89a80).fillCircle(32, 32, 17);
  g.fillStyle(0x1f5a66).fillCircle(32, 32, 12);
  g.fillStyle(0x59c0cc).fillCircle(29, 29, 6);
  g.generateTexture('vent', 64, 64);
  g.clear();
  g.fillStyle(0x6e4322).fillCircle(13, 9, 8.5).fillCircle(5, 7, 4).fillCircle(4, 13, 2.5);
  g.fillStyle(0xb87a45).fillCircle(15, 6, 3.4);
  g.generateTexture('mudball', 23, 18);

  // --- The Stormy Fiord ---
  speckled('ground-fiord', 0x35423a, bits, 3.2, [0x2c3831, 0x3f5440, 0x4a5450]);
  g.clear();
  g.fillStyle(0x14301e).fillCircle(40, 40, 38);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698;
    g.fillStyle(i % 2 ? 0x2c5c34 : 0x234c2c).fillEllipse(40 + Math.cos(a) * 22, 40 + Math.sin(a) * 22, 22, 22);
  }
  g.fillStyle(0x3d7444).fillCircle(37, 36, 12);
  g.generateTexture('tree-rimu', 80, 80);
  ridge('wet', [0x2a1e16, 0x5a4636, 0x4f7a3c]);
  g.clear();
  g.lineStyle(9, 0x2f8fd8).beginPath().arc(4, 24, 20, -1.1, 1.1).strokePath();
  g.lineStyle(4, 0xe8fbff).beginPath().arc(6, 24, 21, -1.05, 1.05).strokePath();
  g.generateTexture('wave', 32, 48);
  g.clear();
  const zig: [number, number][] = [[44, 0], [30, 70], [46, 74], [24, 160], [40, 164], [30, 260]];
  for (const [w, c, a] of [[13, 0x7f9cff, 0.45], [5, 0xffffff, 1]] as const) {
    g.lineStyle(w, c, a).beginPath().moveTo(...zig[0]);
    for (const p of zig.slice(1)) g.lineTo(...p);
    g.strokePath();
  }
  g.generateTexture('bolt', 60, 260);
  g.clear();
  g.lineStyle(1.6, 0xcfe6f4, 0.8).beginPath().moveTo(4, 0).lineTo(1, 20).strokePath();
  g.generateTexture('raindrop', 6, 21);

  // --- Their bosses, all facing right ---
  g.clear(); // The Ferret
  g.fillStyle(0x3a2a20).fillEllipse(12, 24, 26, 12);
  g.fillStyle(0xcdb98c).fillEllipse(44, 24, 54, 26);
  g.fillStyle(0xeee2c4).fillEllipse(44, 23, 44, 16);
  g.fillStyle(0x3a2a20).fillEllipse(30, 10, 14, 8).fillEllipse(30, 38, 14, 8).fillEllipse(62, 11, 13, 7).fillEllipse(62, 37, 13, 7);
  g.fillStyle(0xf2e8d0).fillEllipse(74, 24, 26, 20);
  g.fillStyle(0x3a2a20).fillEllipse(77, 24, 9, 19);
  g.fillStyle(0xcdb98c).fillCircle(66, 14, 4).fillCircle(66, 34, 4);
  g.fillStyle(0xff4030).fillCircle(78, 19, 2.2).fillCircle(78, 29, 2.2);
  g.fillStyle(0xd88080).fillCircle(87, 24, 2.6);
  g.generateTexture('ferret', 92, 48);
  g.clear(); // Furious Wallaby
  g.lineStyle(9, 0x6a4a38).beginPath().moveTo(4, 34).lineTo(30, 34).strokePath();
  g.fillStyle(0x5a3e30).fillEllipse(38, 14, 34, 14).fillEllipse(38, 54, 34, 14);
  g.fillStyle(0x7c5642).fillEllipse(40, 34, 44, 40);
  g.fillStyle(0xa07a60).fillEllipse(42, 34, 32, 24);
  g.fillStyle(0x7c5642).fillEllipse(68, 34, 28, 20);
  g.fillStyle(0x5a3e30).fillEllipse(56, 18, 20, 9).fillEllipse(56, 50, 20, 9);
  g.fillStyle(0x2a1c16).fillCircle(81, 34, 4);
  g.fillStyle(0xffc030).fillCircle(70, 27, 2.6).fillCircle(70, 41, 2.6);
  g.generateTexture('wallaby', 88, 68);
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

/** The caves' own animals (facing right), and what flies about there. */
function crawlers(g: Phaser.GameObjects.Graphics): void {
  /** Eight legs from (cx, cy), each a knee and a foot; angles from straight sideways, forward positive. */
  const legs = (cx: number, cy: number, color: number, width: number, knee: number, foot: number) => {
    g.lineStyle(width, color);
    for (const side of [-1, 1])
      for (const deg of [54, 20, -16, -50]) {
        const a = (deg * Math.PI) / 180;
        const b = a * 1.25;
        g.beginPath()
          .moveTo(cx + Math.sin(a) * 5, cy + side * Math.cos(a) * 5)
          .lineTo(cx + Math.sin(a) * knee, cy + side * Math.cos(a) * knee)
          .lineTo(cx + Math.sin(b) * foot, cy + side * Math.cos(b) * foot)
          .strokePath();
      }
  };
  // Spider: dark, with burning knees and three marks down its back.
  g.clear();
  legs(40, 36, 0x3a2422, 5, 20, 33);
  g.fillStyle(0xe06a18);
  for (const side of [-1, 1]) for (const deg of [54, 20, -16, -50]) g.fillCircle(40 + Math.sin((deg * Math.PI) / 180) * 20, 36 + side * Math.cos((deg * Math.PI) / 180) * 20, 3.2);
  g.fillStyle(0x2a1a1a).fillEllipse(24, 36, 30, 25);
  g.fillStyle(0x4a302e).fillEllipse(41, 36, 20, 17);
  g.fillStyle(0xff5a1a).fillCircle(16, 36, 2.6).fillCircle(24, 36, 3.6).fillCircle(32, 36, 2.6);
  g.fillStyle(0xe8d0a8).fillTriangle(50, 30, 58, 33, 50, 34).fillTriangle(50, 42, 58, 39, 50, 38);
  g.fillStyle(0xffa020).fillCircle(48, 33, 2.2).fillCircle(48, 39, 2.2);
  g.generateTexture('spider', 76, 72);
  // Skitter: small and sandy, all eyes.
  g.clear();
  legs(20, 18, 0x7a5a38, 3, 10, 16);
  g.fillStyle(0x8a6a42).fillEllipse(12, 18, 15, 12);
  g.fillStyle(0xa88254).fillEllipse(22, 18, 15, 14);
  g.fillStyle(0xe8dcc0).fillRect(6, 17, 10, 2);
  g.fillStyle(0x0c2a20).fillCircle(28, 15, 3.4).fillCircle(28, 21, 3.4);
  g.fillStyle(0x4af0b0).fillCircle(29, 14, 1.4).fillCircle(29, 20, 1.4);
  g.generateTexture('skitter', 40, 36);
  // Centipede, in pieces.
  const plates = (xs: number[], cy: number) => {
    g.lineStyle(3, 0xe09a30);
    for (const x of xs) for (const s of [-1, 1]) g.beginPath().moveTo(x, cy + s * 8).lineTo(x - 2, cy + s * 14).lineTo(x - 5, cy + s * 19).strokePath();
    for (const x of xs) {
      g.fillStyle(0xe8a038).fillEllipse(x - 1.5, cy, 16, 22);
      g.fillStyle(0x9a2c18).fillEllipse(x + 0.5, cy, 15, 20);
      g.fillStyle(0xffc04a).fillCircle(x, cy - 5, 1.7).fillCircle(x, cy + 5, 1.7);
    }
  };
  g.clear();
  plates([10, 23], 20);
  g.generateTexture('centipede-seg', 34, 40);
  g.clear();
  g.lineStyle(3, 0xe09a30).beginPath().moveTo(18, 16).lineTo(6, 9).lineTo(0, 10).strokePath().beginPath().moveTo(18, 24).lineTo(6, 31).lineTo(0, 30).strokePath();
  plates([22], 20);
  g.generateTexture('centipede-tail', 34, 40);
  g.clear();
  g.lineStyle(2, 0xe09a30).beginPath().moveTo(28, 15).lineTo(40, 6).lineTo(49, 6).strokePath().beginPath().moveTo(28, 25).lineTo(40, 34).lineTo(49, 34).strokePath();
  plates([12], 20);
  g.fillStyle(0x5a1a10).fillTriangle(28, 10, 42, 14, 34, 18).fillTriangle(28, 30, 42, 26, 34, 22);
  g.fillStyle(0xc8401c).fillEllipse(25, 20, 20, 20);
  g.fillStyle(0xffb020).fillCircle(30, 15, 2.4).fillCircle(30, 25, 2.4);
  g.fillStyle(0x000000).fillCircle(31, 15, 1.1).fillCircle(31, 25, 1.1);
  g.generateTexture('centipede', 50, 40);

  /** A web about (c, c), `r` across from its middle. */
  const web = (c: number, r: number, width: number) => {
    g.lineStyle(width, 0xf2f6ff, 0.95);
    const at = (i: number, k: number) => [c + Math.cos((i / 8) * Math.PI * 2) * r * k, c + Math.sin((i / 8) * Math.PI * 2) * r * k] as const;
    for (let i = 0; i < 8; i++) g.beginPath().moveTo(c, c).lineTo(...at(i, 1)).strokePath();
    for (const k of [0.35, 0.65, 0.92]) {
      g.beginPath().moveTo(...at(0, k));
      for (let i = 1; i <= 8; i++) g.lineTo(...at(i, k));
      g.strokePath();
    }
  };
  g.clear();
  web(11, 10, 1.4);
  g.fillStyle(0xffffff).fillCircle(11, 11, 3.5);
  g.generateTexture('web', 22, 22);
  g.clear();
  web(30, 28, 1.8);
  g.generateTexture('webbed', 60, 60);
  // Echo: rings of sound.
  g.clear();
  for (const [r, a] of [[8, 0.55], [14, 0.8], [20, 1]]) g.lineStyle(3.5, 0x9fe8ff, a).beginPath().arc(4, 20, r, -0.8, 0.8).strokePath();
  g.generateTexture('echo', 28, 40);
  // Glow-worm lantern.
  g.clear();
  g.lineStyle(2, 0xc89a48).strokeCircle(12, 5, 4);
  g.fillStyle(0x7a4a24).fillRoundedRect(4, 8, 16, 5, 2).fillRoundedRect(3, 26, 18, 5, 2);
  g.fillStyle(0x4ae080, 0.85).fillRoundedRect(4, 13, 16, 13, 3);
  g.fillStyle(0xe8ffd8).fillCircle(9, 18, 2.2).fillCircle(15, 21, 2.2).fillCircle(13, 16, 1.6);
  g.generateTexture('lantern', 24, 32);
}
