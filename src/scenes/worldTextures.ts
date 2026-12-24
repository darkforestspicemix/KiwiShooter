import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/** A picture painted with gradients, which Phaser's graphics can't do. */
function painted(scene: Phaser.Scene, key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** The 2D view's sprites for the Autumn Forest, the Glow-worm Caves, the Volcano, the Geyser Fields, the Stormy Fiord, the Swamp and the Desert. */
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
  fireSteamAndStorm(g);
  snowSeaAndLeaves(g);
  swampAndDesert(g, speckled, stone, ridge, bits);
  painted(scene, 'whirl', 240, 240, (x) => {
    for (let arm = 0; arm < 4; arm++)
      for (let i = 0; i < 70; i++) {
        const k = i / 70;
        const a = arm * 1.571 + k * 4.4;
        const r = 8 + k * 104;
        x.fillStyle = `rgba(${i % 3 ? '255,226,160' : '120,70,30'},${0.75 * (1 - k * 0.8)})`;
        x.beginPath();
        x.arc(120 + Math.cos(a) * r, 120 + Math.sin(a) * r, 4 + 9 * k, 0, 7);
        x.fill();
      }
  });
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

type Speckled = (key: string, base: number, bits: [number, number][], r: number, colors: number[]) => void;
type Tones = (key: string, tones: number[]) => void;

/** The animals and shots of the Winter Alps, the Coast and the Autumn Forest. All look to the right. */
function snowSeaAndLeaves(g: G): void {
  const eyes = (x: number, y: number, r: number, apart: number, color: number) => {
    for (const s of [-1, 1]) {
      g.fillStyle(0x0c0806).fillCircle(x, y + s * apart, r * 1.4);
      g.fillStyle(color).fillCircle(x, y + s * apart, r);
      g.fillStyle(0x100c04).fillEllipse(x + r * 0.25, y + s * apart, r * 0.7, r * 1.4);
    }
  };

  // Snow Hare: blue-grey on white, black-tipped ears, a red scarf.
  const hare = (key: string, how: 'run' | 'lie' | 'kick') => {
    const cy = 24;
    g.clear();
    if (how === 'kick') for (const s of [-1, 1]) g.lineStyle(7, 0xe8eef6).beginPath().moveTo(26, cy + s * 7).lineTo(6, cy + s * 10).strokePath();
    else for (const s of [-1, 1]) g.fillStyle(0xe8eef6).fillEllipse(24, cy + s * 13, how === 'lie' ? 15 : 22, 9);
    for (const s of [-1, 1]) g.fillStyle(0xe8eef6).fillEllipse(how === 'lie' ? 56 : 50, cy + s * 11, 13, 6);
    g.fillStyle(0xffffff).fillCircle(11, cy, 6);
    g.fillStyle(0x6a7a92).fillEllipse(32, cy, 42, how === 'lie' ? 29 : 25);
    g.fillStyle(0x93a3ba).fillEllipse(31, cy, 33, 15);
    for (const s of [-1, 1]) {
      const y = how === 'lie' ? s * 4 : s * 8;
      g.lineStyle(7, 0x7e8ea6).beginPath().moveTo(54, cy + s * 4).lineTo(36, cy + y).strokePath();
      g.lineStyle(6, 0x141822).beginPath().moveTo(39, cy + y * 0.95).lineTo(33, cy + y * 1.05).strokePath();
    }
    g.fillStyle(0xd8281c).fillEllipse(49, cy, 9, 21).fillTriangle(46, cy + 6, 30, cy + 13, 36, cy + 18);
    g.fillStyle(0x7e8ea6).fillEllipse(59, cy, 21, 19);
    g.fillStyle(0xe8eef6).fillEllipse(65, cy, 10, 11);
    g.fillStyle(0xe88a90).fillCircle(70, cy, 2);
    eyes(60, cy, 2.6, 6, 0xffc030);
    g.generateTexture(key, 74, 48);
  };
  hare('hare', 'run');
  hare('hare-lying', 'lie');
  hare('hare-kicking', 'kick');

  // Tahr: a straw-coloured ruff, two short curved horns, a climber's rope.
  g.clear();
  for (const x of [28, 58]) for (const s of [-1, 1]) g.fillStyle(0x24160e).fillEllipse(x, 32 + s * 17, 13, 10);
  g.fillStyle(0x3e2614).fillEllipse(6, 32, 13, 7).fillEllipse(38, 32, 62, 37);
  g.fillStyle(0x6a4626).fillEllipse(34, 32, 46, 22);
  for (let i = 0; i < 13; i++) {
    const a = 0.7 + (i / 12) * 4.9;
    const [x, y] = [59 + Math.cos(a) * 15, 32 + Math.sin(a) * 15];
    g.fillStyle(i % 2 ? 0xe0bd72 : 0xb88c48).fillTriangle(x + Math.sin(a) * 6, y - Math.cos(a) * 6, x - Math.sin(a) * 6, y + Math.cos(a) * 6, 59 + Math.cos(a) * 26, 32 + Math.sin(a) * 25);
  }
  g.fillStyle(0xd0a85e).fillEllipse(60, 32, 33, 33);
  g.lineStyle(4, 0xe0541c).beginPath().moveTo(30, 15).lineTo(33, 49).strokePath();
  g.fillStyle(0x2c1a10).fillEllipse(74, 32, 29, 19).fillEllipse(85, 32, 13, 13);
  for (const s of [-1, 1]) for (const [w, c] of [[9, 0x3a2c1c], [5.5, 0xc0a878]]) g.lineStyle(w, c).beginPath().moveTo(72, 32 + s * 5).lineTo(62, 32 + s * 10).lineTo(52, 32 + s * 8).strokePath();
  eyes(79, 32, 2.6, 7, 0xe8f030);
  g.generateTexture('tahr', 96, 64);

  // Shore Crab: a red shell with barnacles, one big claw. Turned over, it is all pale belly and waving legs.
  const crab = (key: string, over: boolean) => {
    const [cx, cy] = [36, 44];
    const [shell, light, dark] = over ? [0xe8c490, 0xf8e4bc, 0xb88a58] : [0xd83a18, 0xf0643a, 0x7a1a0a];
    g.clear();
    for (const s of [-1, 1])
      for (const [x, dx] of [[24, -9], [35, -1], [46, 7]]) {
        g.lineStyle(6, dark).beginPath().moveTo(x, cy + s * 14).lineTo(x + dx * (over ? 0.4 : 1), cy + s * 29).lineTo(x + dx * (over ? 1.9 : 0.8), cy + s * (over ? 34 : 41)).strokePath();
        g.lineStyle(3, over ? 0xd8641e : light).beginPath().moveTo(x, cy + s * 14).lineTo(x + dx * (over ? 0.4 : 1), cy + s * 29).strokePath();
      }
    for (const s of [-1, 1]) {
      const k = s < 0 ? 1.25 : 0.9;
      const [x, y] = [66, cy + s * (over ? 25 : 21)];
      g.lineStyle(7, dark).beginPath().moveTo(48, cy + s * 13).lineTo(x - 4, y).strokePath();
      g.fillStyle(dark).fillEllipse(x + 4, y, 25 * k, 17 * k);
      g.fillStyle(light).fillEllipse(x + 3, y, 20 * k, 12 * k);
      g.fillStyle(0x3a120a).fillTriangle(x + 11 * k, y - 8 * k, x + 27 * k, y - 2 * k, x + 13 * k, y - 1).fillTriangle(x + 11 * k, y + 8 * k, x + 27 * k, y + 2 * k, x + 13 * k, y + 1);
    }
    g.fillStyle(dark).fillEllipse(cx, cy, 45, 52);
    g.fillStyle(shell).fillEllipse(cx, cy, 40, 47);
    if (over) {
      for (let i = 0; i < 4; i++) g.lineStyle(1.6, dark, 0.8).beginPath().moveTo(23 + i * 7, cy - 12 + i).lineTo(23 + i * 7, cy + 12 - i).strokePath();
    } else {
      g.fillStyle(light).fillEllipse(cx + 3, cy, 26, 32);
      g.fillStyle(0xf0e6d0).fillCircle(24, cy - 10, 3.4).fillCircle(20, cy - 3, 2.5).fillCircle(26, cy + 12, 3);
      g.fillStyle(0x7a6a5a).fillCircle(24, cy - 10, 1.4).fillCircle(26, cy + 12, 1.2);
      eyes(58, cy, 3, 6, 0xffd030);
    }
    g.generateTexture(key, 100, 88);
  };
  crab('crab', false);
  crab('crab-flipped', true);

  // Octopus: purple with amber rings. In hiding only an outline; shooting off, all arms behind.
  const octopus = (key: string, how: 'sit' | 'hide' | 'jet') => {
    const [cx, cy] = [46, 40];
    const [skin, light, ring] = how === 'hide' ? [0xb09a68, 0xc6b080, 0x9c8658] : [0x7a1e6e, 0xa83a96, 0xf0a838];
    g.clear();
    for (let i = 0; i < 8; i++) {
      const a = how === 'jet' ? (i - 3.5) * 0.13 : ((i + 0.5) / 8) * Math.PI * 2;
      const long = how === 'jet' ? 45 : 37;
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const b = a + Math.sin(t * 4 + i) * 0.22;
        g.fillStyle(k % 4 === 2 ? ring : k % 2 ? light : skin).fillCircle(cx + Math.cos(b) * (8 + t * (long - 8)), cy + Math.sin(b) * (8 + t * (long - 8)), 6.4 * (1 - t) + 1.4);
      }
    }
    g.fillStyle(skin).fillEllipse(cx - 13, cy, 37, 30);
    g.fillStyle(light).fillEllipse(cx - 14, cy - 3, 25, 16);
    g.fillStyle(ring).fillCircle(cx - 20, cy + 6, 2.6).fillCircle(cx - 11, cy + 8, 2).fillCircle(cx - 8, cy - 8, 2.2);
    g.fillStyle(skin).fillCircle(cx + 5, cy, 12);
    eyes(cx + 8, cy, 3.2, 7, how === 'hide' ? 0x6a5a34 : 0xf0f040);
    g.generateTexture(key, 96, 80);
  };
  octopus('octopus', 'sit');
  octopus('octopus-hidden', 'hide');
  octopus('octopus-jetting', 'jet');

  // Jellyfish: a pink bell with a frill; lit, there is a halo as wide as it can sting.
  const jelly = (key: string, lit: boolean) => {
    const c = 48;
    g.clear();
    if (lit) g.fillStyle(0xff9ad8, 0.28).fillCircle(c, c, 46).fillStyle(0xffe08a, 0.3).fillCircle(c, c, 32);
    g.lineStyle(2.6, 0xf0a0d8, 0.85);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      g.beginPath().moveTo(c + Math.cos(a) * 13, c + Math.sin(a) * 13).lineTo(c + Math.cos(a + 0.25) * 21, c + Math.sin(a + 0.25) * 21).lineTo(c + Math.cos(a) * 29, c + Math.sin(a) * 29).strokePath();
    }
    for (let i = 0; i < 12; i++) g.fillStyle(0xffd0ea).fillCircle(c + Math.cos((i / 12) * 6.283) * 15, c + Math.sin((i / 12) * 6.283) * 15, 4.4);
    g.fillStyle(0xc83a9a).fillCircle(c, c, 15.5);
    g.fillStyle(0xf070c0).fillCircle(c - 1, c - 1, 11.5);
    for (let i = 0; i < 6; i++) g.fillStyle(lit ? 0xffffc8 : 0xffe04a).fillCircle(c + Math.cos(i * 1.047) * 8, c + Math.sin(i * 1.047) * 8, lit ? 2.8 : 1.9);
    eyes(c + 11, c, 2.3, 4.6, 0xe8f050);
    g.generateTexture(key, 96, 96);
  };
  jelly('jellyfish', false);
  jelly('jellyfish-lit', true);

  // Wasp.
  g.clear();
  for (const s of [-1, 1]) {
    g.fillStyle(0xfff0c0, 0.65).fillEllipse(25, 24 + s * 13, 25, 11).fillEllipse(18, 24 + s * 10, 17, 7);
    for (const x of [28, 33]) g.lineStyle(2, 0x2a1a0c).beginPath().moveTo(x, 24 + s * 5).lineTo(x + 5, 24 + s * 13).strokePath();
  }
  g.fillStyle(0x1a100a).fillTriangle(0, 24, 9, 20, 9, 28);
  g.fillStyle(0xffc810).fillEllipse(16, 24, 23, 14);
  g.fillStyle(0x1a100a).fillRect(8, 19.5, 3, 9).fillRect(14, 17.5, 3, 13).fillRect(20, 18, 3, 12).fillEllipse(31, 24, 14, 13);
  g.fillStyle(0xffc810).fillEllipse(31, 24, 8, 6).fillEllipse(42, 24, 12, 13);
  g.lineStyle(2, 0x1a100a).beginPath().moveTo(45, 21).lineTo(53, 15).strokePath().beginPath().moveTo(45, 27).lineTo(53, 33).strokePath();
  eyes(42, 24, 2.7, 5, 0xff5a1c);
  g.generateTexture('wasp', 56, 48);

  // Weasel: chestnut over white, with leaves stuck to its back.
  const weasel = (key: string, how: 'run' | 'dance' | 'roll') => {
    const cy = 28;
    g.clear();
    if (how === 'roll') {
      for (const [r, c] of [[19, 0x5a2a0c], [17, 0xc87a28], [10, 0xf8f0e4], [6, 0xc87a28]]) g.fillStyle(c).fillCircle(39, cy, r);
      for (const [a, c] of [[0.5, 0xe0481c], [2.4, 0xf0c030], [4.4, 0xc83a14]]) g.fillStyle(c).fillEllipse(39 + Math.cos(a) * 14, cy + Math.sin(a) * 14, 9, 6);
      return g.generateTexture(key, 78, 56);
    }
    const bend = (k: number) => (how === 'dance' ? Math.sin(k * 5.2) * 10 : 0);
    for (let i = 0; i <= 6; i++) g.fillStyle(i < 2 ? 0x7a3c12 : 0xc87a28).fillCircle(4 + i * 3, cy + bend(i / 26), 2.6 + i * 0.35);
    for (const x of [26, 50]) for (const s of [-1, 1]) g.fillStyle(0xf8f0e4).fillEllipse(x + 3, cy + bend(x / 78) + s * 9, 10, 6);
    for (let i = 0; i <= 9; i++) g.fillStyle(0xc87a28).fillCircle(22 + i * 3.6, cy + bend((22 + i * 3.6) / 78), 8.6);
    for (let i = 0; i <= 8; i++) g.fillStyle(0xe09a42).fillCircle(23 + i * 3.6, cy + bend((23 + i * 3.6) / 78), 4);
    for (const [x, off, c] of [[25, -4, 0xe0481c], [35, 4, 0xf0c030], [44, -3, 0xc83a14]]) g.fillStyle(c).fillEllipse(x, cy + bend(x / 78) + off, 9, 5.5);
    const y = cy + bend(0.8);
    for (const s of [-1, 1]) g.fillStyle(0x7a3c12).fillCircle(57, y + s * 8, 3.6);
    g.fillStyle(0xc87a28).fillEllipse(62, y, 20, 18);
    g.fillStyle(0xf8f0e4).fillEllipse(68, y, 11, 11);
    g.fillStyle(0xe88a90).fillCircle(73, y, 1.9);
    eyes(62, y, 2.6, 5.6, 0x4ae0a0);
    g.generateTexture(key, 78, 56);
  };
  weasel('weasel', 'run');
  weasel('weasel-dancing', 'dance');
  weasel('weasel-rolling', 'roll');

  // Shots, and what lies about.
  const blob = (key: string, size: number, dots: [number, number, number, number, number?][]) => {
    g.clear();
    for (const [x, y, r, c, a = 1] of dots) g.fillStyle(c, a).fillCircle(x, y, r);
    g.generateTexture(key, size, size);
  };
  blob('snowball', 18, [[9, 9, 8.8, 0xe0482c], [9, 9, 7, 0xe4f0fc], [7, 7, 3, 0xffffff]]);
  blob('flurry', 32, [[10, 11, 8, 0xc4e2f8, 0.5], [12, 21, 8, 0xc4e2f8, 0.5], [20, 16, 9, 0xeaf6ff, 0.75], [23, 13, 4, 0xffffff], [13, 15, 3, 0xffffff], [17, 23, 2.5, 0xffffff]]);
  blob('bigsnowball', 64, [[32, 32, 31, 0x7a9cc4], [31, 31, 29, 0xd8e8f8], [27, 26, 21, 0xf6fbff], [44, 42, 5, 0xa8c4e0], [20, 45, 4, 0xa8c4e0], [47, 24, 3.4, 0xb8d0e8]]);
  blob('inkball', 24, [[12, 12, 11, 0x100818], [11, 11, 8, 0x3a1c58], [8, 8, 3, 0x9a70d0]]);
  blob('inkpool', 132, [[66, 66, 52, 0x120a1c], [28, 50, 21, 0x120a1c], [100, 48, 23, 0x120a1c], [92, 98, 21, 0x120a1c], [38, 100, 18, 0x120a1c], [60, 58, 36, 0x26123c], [50, 48, 11, 0x5a3a86, 0.6]]);
  g.clear();
  for (const s of [-1, 1]) {
    g.fillStyle(0x3a120a).fillEllipse(20, 25 + s * 11, 38, 17);
    g.fillStyle(0xe8481c).fillEllipse(19, 25 + s * 11, 33, 12);
    g.fillStyle(0xffd8b0).fillTriangle(33, 25 + s * 18, 52, 25 + s * 5, 33, 25 + s * 6);
  }
  g.generateTexture('pincers', 54, 50);
  g.clear();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    g.fillStyle(0x6a4a14).fillTriangle(22 + Math.cos(a + 0.12) * 13, 22 + Math.sin(a + 0.12) * 13, 22 + Math.cos(a - 0.12) * 13, 22 + Math.sin(a - 0.12) * 13, 22 + Math.cos(a) * 21, 22 + Math.sin(a) * 21);
  }
  g.fillStyle(0xe0a020).fillCircle(22, 22, 15).fillStyle(0xffe06a).fillCircle(21, 21, 10).fillStyle(0xf0943a).fillTriangle(8, 22, 0, 15, 0, 29);
  eyes(29, 22, 3, 7, 0xffffff);
  g.generateTexture('puffer', 44, 44);
  g.clear();
  g.fillStyle(0x6a4a14).fillTriangle(0, 1, 0, 7, 22, 4).fillStyle(0xffe6a0).fillTriangle(8, 2.4, 8, 5.6, 22, 4);
  g.generateTexture('spine', 22, 8);
  g.clear();
  for (const [r, c, a] of [[36, 0xc8761c, 0.28], [26, 0xf0a030, 0.3], [15, 0xffd870, 0.35]]) g.fillStyle(c, a).fillCircle(38, 38, r);
  for (let i = 0; i < 16; i++) {
    const [a, r] = [i * 2.4, 6 + i * 1.9];
    g.fillStyle([0xe0481c, 0xf0c030, 0xc83a14, 0xe88a20][i % 4]).fillEllipse(38 + Math.cos(a) * r, 38 + Math.sin(a) * r, 11, 6);
  }
  g.generateTexture('leafwhirl', 76, 76);
  g.clear();
  g.fillStyle(0x7a4a14).fillCircle(24, 24, 22).fillStyle(0xe0a030).fillCircle(24, 24, 19).fillStyle(0xf6c860).fillCircle(23, 23, 13).fillStyle(0xe0a030).fillCircle(23, 23, 9).fillStyle(0x3a1e08).fillCircle(24, 24, 5);
  g.generateTexture('hive', 48, 48);
  g.clear();
  g.fillStyle(0xffffff, 0.75).fillEllipse(8, 3.5, 8, 5).fillEllipse(8, 12.5, 8, 5).fillStyle(0xffc020).fillEllipse(8, 8, 14, 8).fillStyle(0x201408).fillRect(5, 4.6, 2, 7).fillRect(9, 4.8, 2, 6.5).fillCircle(14, 8, 2.6);
  g.generateTexture('bee', 18, 16);
  g.clear();
  g.fillStyle(0x9adcff, 0.5).fillRoundedRect(3, 3, 58, 58, 13).lineStyle(3, 0xeafaff, 0.95).strokeRoundedRect(3, 3, 58, 58, 13);
  g.fillStyle(0xffffff, 0.7).fillTriangle(10, 26, 26, 10, 14, 30).fillTriangle(40, 54, 54, 40, 44, 54);
  g.generateTexture('iceblock', 64, 64);
}

/** The animals and shots of the Volcano, the Geyser Fields and the Stormy Fiord. All look to the right. */
function fireSteamAndStorm(g: G): void {
  const eye = (x: number, y: number, r: number, color: number) => {
    for (const s of [-1, 1]) {
      g.fillStyle(0x0c0806).fillCircle(x, y * 1 + s * r * 2.2, r * 1.35);
      g.fillStyle(color).fillCircle(x, y + s * r * 2.2, r);
      g.fillStyle(0x100c04).fillEllipse(x + r * 0.2, y + s * r * 2.2, r * 0.55, r * 1.4);
    }
  };

  // Fire Salamander: black and wet, splashed with orange; its marks light up before it breathes.
  const salamander = (key: string, hot: boolean) => {
    const cy = 28;
    g.clear();
    if (hot) g.fillStyle(0xff7a1c, 0.35).fillCircle(82, cy, 24);
    g.lineStyle(7, 0x1a1618);
    for (const [x, back] of [[44, -5], [68, 5]]) for (const s of [-1, 1]) g.beginPath().moveTo(x, cy + s * 7).lineTo(x + back, cy + s * 20).lineTo(x + back + 6, cy + s * 22).strokePath();
    g.fillStyle(0xf07818);
    for (const [x, back] of [[44, -5], [68, 5]]) for (const s of [-1, 1]) g.fillCircle(x + back * 0.7, cy + s * 16, 3.4);
    for (let i = 0; i <= 18; i++) {
      const k = i / 18;
      g.fillStyle(i % 5 < 2 ? 0xf07818 : 0x1a1618).fillCircle(4 + k * 34, cy + Math.sin((1 - k) * 4) * 5 * (1 - k), 2 + 7.5 * k);
    }
    g.fillStyle(0x1a1618).fillEllipse(56, cy, 50, 25).fillEllipse(84, cy, 27, 25).fillEllipse(94, cy, 17, 18);
    g.fillStyle(0xf07818).fillEllipse(47, cy - 6, 14, 7).fillEllipse(62, cy + 6, 16, 7).fillEllipse(36, cy + 5, 9, 6).fillEllipse(70, cy - 8, 9, 5);
    g.fillStyle(0xffa030).fillEllipse(82, cy - 8, 12, 7).fillEllipse(82, cy + 8, 12, 7);
    g.fillStyle(hot ? 0xfff0a0 : 0xff5a14);
    for (let i = 0; i < 6; i++) g.fillCircle(38 + i * 7, cy, hot ? 2.6 : 1.7);
    eye(86, cy, 3.3, 0xffd030);
    if (hot) g.fillStyle(0xffe070).fillCircle(101, cy, 4);
    g.generateTexture(key, 108, 56);
  };
  salamander('salamander', false);
  salamander('salamander-hot', true);

  // Bombardier Beetle: blue cases with orange marks; open, they show what it is boiling.
  const shell = (cx: number, cy: number, spread: number) => {
    for (const s of [-1, 1]) {
      const y = cy + s * (8 + spread);
      g.fillStyle(0x0c2438).fillEllipse(cx, y, 44, 19);
      g.fillStyle(0x1a6a8a).fillEllipse(cx + 1, y - s, 39, 14);
      g.fillStyle(0xf08a24).fillEllipse(cx + 11, y, 10, 8).fillEllipse(cx - 11, y, 9, 7);
      g.lineStyle(1.2, 0x0c2438).beginPath().moveTo(cx - 19, y).lineTo(cx + 19, y).strokePath();
    }
  };
  const beetle = (key: string, open: boolean) => {
    const cy = 34;
    g.clear();
    for (const s of [-1, 1])
      for (const [x, dx] of [[60, 9], [50, 0], [38, -11]]) {
        g.lineStyle(4, 0x2a1610).beginPath().moveTo(x, cy + s * 10).lineTo(x + dx * 0.7, cy + s * 23).lineTo(x + dx * 1.4, cy + s * 31).strokePath();
        g.fillStyle(0xf08a24).fillCircle(x + dx, cy + s * 27, 2.4);
      }
    g.lineStyle(2.5, 0xd8761c);
    for (const s of [-1, 1]) g.beginPath().moveTo(77, cy + s * 4).lineTo(87, cy + s * 11).lineTo(97, cy + s * 17).strokePath();
    if (open) {
      g.fillStyle(0xd8761c).fillEllipse(32, cy, 48, 25);
      for (let i = 0; i < 5; i++) g.fillStyle(i % 2 ? 0xffe070 : 0xff8a1c).fillEllipse(17 + i * 7.5, cy, 5, 19 - Math.abs(i - 2) * 2);
      g.fillStyle(0xfff4b0).fillCircle(7, cy - 4, 3).fillCircle(7, cy + 4, 3);
    }
    shell(36, cy, open ? 9 : 0);
    g.fillStyle(0xd8761c).fillEllipse(60, cy, 21, 28);
    g.fillStyle(0x14405a).fillCircle(60, cy - 6, 3.5).fillCircle(60, cy + 6, 3.5);
    g.fillStyle(0xe8882a).fillEllipse(74, cy, 19, 20);
    g.fillStyle(0x2a1610).fillTriangle(80, cy - 5, 88, cy - 2, 80, cy).fillTriangle(80, cy + 5, 88, cy + 2, 80, cy);
    eye(75, cy, 3, 0xffd030);
    g.generateTexture(key, 100, 68);
  };
  beetle('beetle', false);
  beetle('beetle-open', true);
  g.clear();
  shell(24, 18, 0);
  g.fillStyle(0xffc040).fillEllipse(24, 18, 34, 4);
  g.generateTexture('beetle-shell', 48, 36);

  /** Frogs and toads from above, legs folded. */
  const frog = (key: string, k: number, c: { skin: number; dark: number; leg: number; light: number; eye: number }, spots: [number, number, number][], puffed = false) => {
    const [cx, cy] = [34 * k, 33 * k];
    g.clear();
    for (const s of [-1, 1]) {
      g.lineStyle(8 * k, c.leg).beginPath().moveTo(cx - 12 * k, cy + s * 12 * k).lineTo(cx + 5 * k, cy + s * 23 * k).lineTo(cx - 15 * k, cy + s * 26 * k).strokePath();
      g.lineStyle(4.5 * k, c.leg).beginPath().moveTo(cx - 15 * k, cy + s * 26 * k).lineTo(cx + 2 * k, cy + s * 29 * k).strokePath();
      g.lineStyle(5 * k, c.leg).beginPath().moveTo(cx + 12 * k, cy + s * 13 * k).lineTo(cx + 18 * k, cy + s * 23 * k).lineTo(cx + 26 * k, cy + s * 21 * k).strokePath();
      g.fillStyle(c.leg).fillCircle(cx + 27 * k, cy + s * 21 * k, 3.6 * k).fillCircle(cx + 3 * k, cy + s * 29 * k, 3.4 * k);
    }
    if (puffed) for (const s of [-1, 1]) g.fillStyle(c.light).fillCircle(cx + 14 * k, cy + s * 14 * k, 10 * k);
    g.fillStyle(c.dark).fillEllipse(cx - 1 * k, cy, 50 * k, 37 * k).fillEllipse(cx + 17 * k, cy, 27 * k, 33 * k);
    g.fillStyle(c.skin).fillEllipse(cx - 1 * k, cy, 45 * k, 32 * k).fillEllipse(cx + 17 * k, cy, 23 * k, 28 * k);
    for (const [x, y, r] of spots) g.fillStyle(c.dark).fillCircle(cx + x * k, cy + y * k, r * k);
    g.fillStyle(c.light).fillEllipse(cx - 4 * k, cy, 26 * k, 3 * k);
    for (const s of [-1, 1]) {
      g.fillStyle(c.dark).fillCircle(cx + 15 * k, cy + s * 11 * k, 7 * k);
      g.fillStyle(c.eye).fillCircle(cx + 16 * k, cy + s * 11.5 * k, 5 * k);
      g.fillStyle(0x0c0806).fillEllipse(cx + 17 * k, cy + s * 11.5 * k, 2.4 * k, 6.4 * k);
    }
    g.generateTexture(key, Math.ceil(68 * k), Math.ceil(66 * k));
  };
  const toad = { skin: 0x7a5a2c, dark: 0x3a2814, leg: 0x5a3f1e, light: 0xe0a850, eye: 0xffb020 };
  const warts: [number, number, number][] = [[-14, -7, 3], [-6, 9, 2.6], [-16, 5, 2.2], [2, -10, 2.8], [8, 6, 2], [-3, -4, 2]];
  frog('toad', 1, toad, warts);
  frog('toad-puffed', 1, toad, warts, true);
  frog('dartfrog', 0.62, { skin: 0xffcc10, dark: 0x101014, leg: 0x1f5af0, light: 0xffe860, eye: 0xff5a1c }, [[-12, -6, 6], [-4, 9, 5], [6, -9, 4], [-17, 6, 4]]);

  // Electric Eel: slate blue over orange, a row of lamps down each side; charged, it lies in a ring and every lamp is lit.
  const eel = (n: number, at: (k: number) => [number, number], wide: (k: number) => number, lit: boolean, r = 0) => {
    if (lit) g.fillStyle(0x58d0ff, 0.3).fillCircle(at(0.5)[0], at(0.5)[1], r);
    for (const [grow, color] of [[2.4, lit ? 0x8ae8ff : 0x0a1a22], [0.6, 0xe06a24], [-0.8, 0x24606e], [-3.4, 0x123640]] as const)
      for (let i = 0; i <= n; i++) {
        const [x, y] = at(i / n);
        g.fillStyle(color).fillCircle(x, y, Math.max(0.6, wide(i / n) + grow));
      }
    for (let i = 3; i < n - 2; i += 4) {
      const [x, y] = at(i / n);
      const [px, py] = at((i - 1) / n);
      const a = Math.atan2(y - py, x - px) + Math.PI / 2;
      const w = wide(i / n) * 0.62;
      g.fillStyle(lit ? 0xf0ffff : 0x5ae0ff);
      for (const s of [-1, 1]) g.fillCircle(x + Math.cos(a) * w * s, y + Math.sin(a) * w * s, lit ? 2.1 : 1.5);
    }
  };
  const eelHead = (x: number, y: number) => {
    g.fillStyle(0x0a1a22).fillEllipse(x, y, 23, 19).fillEllipse(x + 7, y, 14, 14);
    g.fillStyle(0x24606e).fillEllipse(x, y, 20, 16).fillEllipse(x + 7, y, 12, 11);
    eye(x + 3, y, 2.7, 0xc8f050);
  };
  g.clear();
  eel(44, (k) => [5 + k * 70, 19 + Math.sin(k * 10) * 7 * Math.min(1, (1 - k) * 4)], (k) => 2 + 6 * Math.min(1, k * 1.9), false);
  eelHead(80, 19);
  g.generateTexture('eel', 98, 38);
  g.clear();
  eel(56, (k) => [32 + Math.cos(k * 10 - 0.3) * (24 - 12 * k), 32 + Math.sin(k * 10 - 0.3) * (24 - 12 * k)], (k) => 2 + 6 * Math.min(1, k * 1.9), true, 0);
  eelHead(42, 32);
  g.generateTexture('eel-charged', 64, 64);

  // Giant Otter: sleek, brown, cream at the throat; sliding, it is all one line.
  const otter = (key: string, sliding: boolean) => {
    const cy = 24;
    g.clear();
    const long = sliding ? 1.12 : 1;
    g.fillStyle(0x4a2812).fillTriangle(2, cy, 32, cy - 7, 32, cy + 7).fillEllipse(20, cy, 32, 10);
    g.lineStyle(7, 0x3a1e0e);
    for (const s of [-1, 1]) {
      if (sliding) {
        g.beginPath().moveTo(34, cy + s * 8).lineTo(17, cy + s * 13).strokePath();
        g.beginPath().moveTo(60, cy + s * 9).lineTo(45, cy + s * 14).strokePath();
      } else for (const x of [36, 60]) g.beginPath().moveTo(x, cy + s * 7).lineTo(x + 5, cy + s * 16).strokePath();
    }
    g.fillStyle(0x5a3218).fillEllipse(48, cy, 46 * long, 23);
    g.fillStyle(0x7a4826).fillEllipse(47, cy, 38 * long, 13);
    g.fillStyle(0x5a3218).fillCircle(72, cy - 9, 3.6).fillCircle(72, cy + 9, 3.6).fillEllipse(77, cy, 25, 21);
    g.fillStyle(0xf0d094).fillEllipse(84, cy, 13, 15);
    g.fillStyle(0x140a06).fillEllipse(91, cy, 5, 6).fillCircle(80, cy - 5.5, 2.4).fillCircle(80, cy + 5.5, 2.4);
    g.fillStyle(0xffffff).fillCircle(80.8, cy - 6, 0.9).fillCircle(80.8, cy + 5, 0.9);
    if (sliding) for (const s of [-1, 1]) g.lineStyle(2, 0xd8f0ff, 0.8).beginPath().moveTo(12, cy + s * 19).lineTo(52, cy + s * 20).strokePath();
    g.generateTexture(key, 96, 48);
  };
  otter('otter', false);
  otter('otter-sliding', true);

  // Shots.
  g.clear();
  g.fillStyle(0xff4a10, 0.5).fillCircle(12, 14, 12).fillCircle(22, 14, 12);
  g.fillStyle(0xff9a20, 0.8).fillCircle(23, 14, 9).fillCircle(15, 14, 6);
  g.fillStyle(0xfff0a0, 0.95).fillCircle(26, 14, 5);
  g.generateTexture('flame', 36, 28);
  g.clear();
  g.fillStyle(0xd8eef4, 0.5).fillCircle(9, 11, 8).fillCircle(12, 19, 8);
  g.fillStyle(0xf4fcff, 0.75).fillCircle(20, 15, 10);
  g.fillStyle(0xffffff, 0.9).fillCircle(24, 13, 5);
  g.generateTexture('steam', 32, 30);
  g.clear();
  for (const [w, c] of [[6, 0x3a8cff], [2.6, 0xe8faff]]) g.lineStyle(w, c).beginPath().moveTo(2, 8).lineTo(10, 4).lineTo(13, 11).lineTo(21, 5).lineTo(24, 10).lineTo(32, 8).strokePath();
  g.generateTexture('zap', 34, 16);
  g.clear();
  g.fillStyle(0xff4a20, 0.75).fillCircle(20, 12, 11).fillCircle(11, 12, 8);
  g.fillStyle(0xe8a020).fillCircle(12, 12, 6.5).fillCircle(19, 12, 9);
  g.fillStyle(0xffee80).fillCircle(21, 10, 5);
  g.generateTexture('acid', 32, 24);
  g.clear();
  g.fillStyle(0xff7a1c, 0.45).fillCircle(17, 17, 17);
  g.fillStyle(0xff8a24).fillCircle(17, 17, 13);
  g.fillStyle(0x2a1814).fillCircle(12, 13, 5.5).fillCircle(22, 12, 5).fillCircle(20, 22, 6).fillCircle(11, 22, 4);
  g.generateTexture('lavaball', 34, 34);
  g.clear();
  g.fillStyle(0x8a7450).fillCircle(22, 22, 20);
  g.fillStyle(0xd8c49c).fillCircle(20, 20, 17);
  g.lineStyle(4, 0xc06a30).strokeCircle(21, 21, 10.5);
  g.fillStyle(0x3ac4e8).fillCircle(21, 21, 8.5);
  g.fillStyle(0xf0feff).fillCircle(18, 18, 3).fillCircle(24, 23, 2);
  g.generateTexture('geyser', 44, 44);
  g.clear();
  g.fillStyle(0x8a1c10).fillCircle(22, 22, 20);
  g.fillStyle(0xe03a22).fillCircle(22, 22, 18);
  g.fillStyle(0xf4f0e4).fillCircle(22, 22, 13);
  g.fillStyle(0x3a4452).fillCircle(22, 22, 8.5);
  g.fillStyle(0x7ad4ff).fillCircle(22, 22, 6);
  g.fillStyle(0xffffff).fillCircle(20, 20, 2.4);
  g.generateTexture('buoy', 44, 44);
}

/** Everyone and everything new in the Swamp and the Desert. All look to the right. */
function swampAndDesert(g: G, speckled: Speckled, stone: Tones, ridge: Tones, bits: [number, number][]): void {
  speckled('ground-swamp', 0x3a4224, bits, 3.6, [0x475228, 0x2e361c, 0x55602c]);
  speckled('ground-desert', 0xd8aa6a, bits, 3, [0xe4bb7e, 0xc99a5a, 0xdfb272]);
  stone('rock-desert', [0x8a4524, 0xb4623a, 0xd68a58, 0xe8b080]);
  ridge('mossy', [0x3a3820, 0x5f6e2c, 0x86a03c]);
  ridge('wreck', [0x5a3c24, 0x86603c, 0xb08a54]);
  g.clear(); // on its roots
  g.lineStyle(6, 0x4a3c24);
  for (let i = 0; i < 9; i++) g.beginPath().moveTo(40, 40).lineTo(40 + Math.cos(i * 0.7) * 38, 40 + Math.sin(i * 0.7) * 38).strokePath();
  g.fillStyle(0x2c3a18).fillCircle(40, 40, 32);
  g.fillStyle(0x46561f).fillCircle(34, 34, 23);
  g.fillStyle(0x64752c).fillCircle(44, 29, 11).fillCircle(27, 45, 8);
  g.lineStyle(2, 0x9aa66a, 0.8);
  for (const [x, y] of [[20, 52], [32, 62], [50, 60], [60, 46]]) g.beginPath().moveTo(x, y).lineTo(x - 2, y + 13).strokePath();
  g.generateTexture('tree-swamp', 80, 80);

  const eyes = (x: number, y: number, r: number, color: number, slit = true) => {
    for (const s of [-1, 1]) {
      g.fillStyle(color).fillCircle(x, y + s * Math.abs(r * 2.1), r);
      g.fillStyle(0x100c04);
      if (slit) g.fillEllipse(x + r * 0.2, y + s * Math.abs(r * 2.1), r * 0.6, r * 1.5);
      else g.fillCircle(x + r * 0.35, y + s * Math.abs(r * 2.1), r * 0.5);
    }
  };
  /** A body drawn as overlapping rounds along a path; `k` runs from 0 at the tail to 1 at the neck. */
  const body = (n: number, at: (k: number) => [number, number], width: (k: number) => number, paint: (i: number, k: number) => number) => {
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i / n);
      g.fillStyle(0x120c06, 0.45).fillCircle(x, y + 1.5, width(i / n) + 1.5);
    }
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i / n);
      g.fillStyle(paint(i, i / n)).fillCircle(x, y, width(i / n));
    }
  };

  // Leech: a wet, striped slug; and holding on, bunched up.
  const leech = (key: string, bunched: boolean) => {
    g.clear();
    const long = bunched ? 15 : 24;
    body(12, (k) => [20 - long / 2 + k * long, 12 + (bunched ? 0 : Math.sin(k * 5) * 1.5)], (k) => (bunched ? 7.5 : 5) * (0.62 + 0.38 * Math.sin(k * 2.6 + 0.2)), (i) => (i % 3 ? 0x5a2430 : 0x7a3440));
    g.lineStyle(1.6, 0xd88a3a, 0.9).beginPath().moveTo(20 - long / 2, 12).lineTo(20 + long / 2, 12).strokePath();
    g.fillStyle(0xe0a0a0).fillCircle(20 + long / 2 + 1, 12, 3);
    g.fillStyle(0x3a0c14).fillCircle(20 + long / 2 + 2, 12, 1.5);
    g.generateTexture(key, 40, 24);
  };
  leech('leech', false);
  leech('leech-gripping', true);

  /** Four legs, elbows out, and a long tail. */
  const lizard = (key: string, w: number, h: number, c: { dark: number; mid: number; light: number; eye: number }, s: { tail: number; body: number; wide: number; head: number; snout: number; legs: number }, extra: (cy: number, x: (v: number) => number) => void) => {
    const cy = h / 2;
    const x0 = w - 2 - s.snout - s.head - s.body; // where the body starts
    g.clear();
    g.lineStyle(s.wide * 0.42, c.dark);
    for (const [at, back] of [[0.16, -1], [0.8, 1]])
      for (const side of [-1, 1]) {
        const x = x0 + s.body * at;
        g.beginPath().moveTo(x, cy + side * s.wide * 0.6).lineTo(x + back * 4, cy + side * (s.wide + s.legs * 0.55)).lineTo(x + back * 4 + 5, cy + side * (s.wide + s.legs)).strokePath();
        g.fillStyle(c.dark).fillCircle(x + back * 4 + 6, cy + side * (s.wide + s.legs), s.wide * 0.3);
      }
    body(22, (k) => [x0 - s.tail * (1 - k), cy + Math.sin((1 - k) * 5) * s.wide * 0.45 * (1 - k)], (k) => 1 + (s.wide * 0.72 - 1) * k ** 0.8, (i) => (i % 4 < 2 ? (key === 'lizard' ? c.light : c.mid) : c.dark));
    g.fillStyle(c.dark).fillEllipse(x0 + s.body / 2, cy, s.body * 1.1, s.wide * 2);
    g.fillStyle(c.mid).fillEllipse(x0 + s.body / 2, cy, s.body, s.wide * 1.55);
    g.fillStyle(c.light).fillEllipse(x0 + s.body / 2, cy, s.body * 0.72, s.wide * 0.5);
    g.fillStyle(c.mid).fillEllipse(x0 + s.body + s.head * 0.45, cy, s.head * 1.35, s.wide * 1.35);
    g.fillStyle(c.mid).fillEllipse(x0 + s.body + s.head + s.snout * 0.35, cy, s.snout * 1.4, s.wide * 0.85);
    extra(cy, (v) => x0 + v);
    eyes(x0 + s.body + s.head * 0.6, cy, s.wide * 0.2, c.eye);
    g.generateTexture(key, w, h);
  };
  lizard('lizard', 104, 52, { dark: 0x141e28, mid: 0x2e4454, light: 0xe8b428, eye: 0xffb020 }, { tail: 42, body: 32, wide: 10, head: 13, snout: 11, legs: 10 }, (cy, x) => {
    g.fillStyle(0x141e28);
    for (let i = 0; i < 6; i++) g.fillEllipse(x(3 + i * 5.4), cy, 3, 13);
  });
  lizard('basilisk', 84, 48, { dark: 0x0e6a4a, mid: 0x1fae72, light: 0x8ff0b0, eye: 0xffd020 }, { tail: 38, body: 23, wide: 7, head: 10, snout: 8, legs: 12 }, (cy, x) => {
    g.fillStyle(0x38d8b0).fillTriangle(x(-3), cy, x(12), cy - 4, x(26), cy).fillTriangle(x(-3), cy, x(12), cy + 4, x(26), cy);
    g.fillStyle(0xf0f0a0).fillCircle(x(5), cy - 6, 1.6).fillCircle(x(12), cy + 6, 1.6).fillCircle(x(19), cy - 6, 1.6);
  });
  lizard('croc', 216, 116, { dark: 0x2c3618, mid: 0x4c5a28, light: 0x6c7a36, eye: 0xffc020 }, { tail: 82, body: 66, wide: 25, head: 26, snout: 40, legs: 17 }, (cy, x) => {
    g.fillStyle(0x232b12);
    for (const row of [-0.5, 0, 0.5]) for (let i = 0; i < 9; i++) g.fillTriangle(x(-6 + i * 8), cy + row * 24 - 3, x(-6 + i * 8), cy + row * 24 + 3, x(2 + i * 8), cy + row * 24);
    for (let i = 0; i < 8; i++) g.fillTriangle(x(-12 - i * 9), cy + Math.sin(i * 0.5) * 3 - 3, x(-12 - i * 9), cy + Math.sin(i * 0.5) * 3 + 3, x(-4 - i * 9), cy + Math.sin(i * 0.5) * 3);
    g.fillStyle(0xf4ecd0);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) g.fillTriangle(x(96 + i * 6), cy + s * (13 - i * 0.6), x(100 + i * 6), cy + s * (13 - i * 0.6), x(98 + i * 6), cy + s * (18 - i * 0.6));
    g.fillStyle(0x181c0c).fillCircle(x(134), cy - 4, 2).fillCircle(x(134), cy + 4, 2);
  });

  interface Snake { w: number; h: number; wide: number; waves: number; swing: number; base: number; back: number; mark: number; eye: number }
  const head = (x: number, cy: number, r: number, c: Snake, tongue = true) => {
    if (tongue) {
      g.lineStyle(1.5, 0xe03048).beginPath().moveTo(x + r, cy).lineTo(x + r * 2, cy).lineTo(x + r * 2.5, cy - 3).strokePath();
      g.beginPath().moveTo(x + r * 2, cy).lineTo(x + r * 2.5, cy + 3).strokePath();
    }
    g.fillStyle(0x120c06, 0.45).fillEllipse(x, cy + 1.5, r * 2.9, r * 2.3);
    g.fillStyle(c.base).fillEllipse(x - r * 0.2, cy, r * 2.3, r * 2.2).fillEllipse(x + r * 0.55, cy, r * 1.7, r * 1.35);
    g.fillStyle(c.back).fillEllipse(x - r * 0.2, cy, r * 1.5, r * 0.8);
    eyes(x + r * 0.35, cy, r * 0.28, c.eye);
  };
  const snake = (key: string, c: Snake, more?: (cy: number, neck: number) => void) => {
    g.clear();
    const cy = c.h / 2;
    const neck = c.w - c.wide * 4;
    body(46, (k) => [6 + k * (neck - 6), cy + Math.sin(k * Math.PI * 2 * c.waves) * c.swing * Math.min(1, (1 - k) * 4)], (k) => c.wide * Math.min(1, 0.22 + k * 2.2, 1.55 - k * 0.75), (i) => (i % 5 < 2 ? c.mark : i % 5 === 2 ? c.back : c.base));
    more?.(cy, neck);
    head(neck + c.wide * 0.8, cy, c.wide * 1.02, c);
    g.generateTexture(key, c.w, c.h);
  };
  const rattler: Snake = { w: 88, h: 34, wide: 5.6, waves: 1.6, swing: 7, base: 0x8a4a34, back: 0xf0d8a0, mark: 0x3a1a14, eye: 0xffb020 };
  const rattle = (x: number, y: number, dx: number, dy: number) => {
    for (let i = 0; i < 4; i++) g.fillStyle(i % 2 ? 0xe8d8a8 : 0xb89a60).fillCircle(x + dx * i, y + dy * i, 3 - i * 0.35);
  };
  snake('rattler', rattler, (cy) => rattle(8, cy, -2.2, 0));
  g.clear();
  body(56, (k) => [30 + Math.cos(k * 14) * (22 - 15 * k), 28 + Math.sin(k * 14) * (22 - 15 * k)], (k) => 5.6 * Math.min(1, 0.3 + k * 3), (i) => (i % 5 < 2 ? rattler.mark : i % 5 === 2 ? rattler.back : rattler.base));
  rattle(50, 12, 2.4, -2.6);
  head(44, 28, 7, rattler);
  g.generateTexture('rattler-coiled', 74, 56);
  const viper: Snake = { w: 72, h: 34, wide: 5.6, waves: 1.5, swing: 8, base: 0xc4502a, back: 0xe88a50, mark: 0x4a1c14, eye: 0xffd850 };
  snake('viper', viper, (cy, neck) => {
    g.fillStyle(0x7a4a24).fillTriangle(neck + 3, cy - 5, neck + 9, cy - 3, neck + 2, cy - 11).fillTriangle(neck + 3, cy + 5, neck + 9, cy + 3, neck + 2, cy + 11);
  });
  const cobra: Snake = { w: 188, h: 76, wide: 11, waves: 1.5, swing: 19, base: 0xc09428, back: 0xe8c458, mark: 0x3a2c1c, eye: 0xffc020 };
  const hood = (x: number, cy: number, k: number) => {
    g.fillStyle(0x120c06, 0.45).fillEllipse(x, cy + 2, 46 * k, 50 * k);
    g.fillStyle(0x2e2a34).fillEllipse(x, cy, 44 * k, 47 * k);
    g.fillStyle(0xd8a838).fillEllipse(x - 2 * k, cy, 32 * k, 34 * k);
    g.fillStyle(0x2e2a34).fillEllipse(x, cy, 25 * k, 26 * k);
    g.lineStyle(3.4 * k, 0xf0cc58).strokeCircle(x - 6 * k, cy - 7 * k, 4 * k).strokeCircle(x - 6 * k, cy + 7 * k, 4 * k);
  };
  snake('cobra', cobra, (cy, neck) => hood(neck - 8, cy, 0.72));
  g.clear();
  body(50, (k) => [58 + Math.cos(k * 11) * (46 - 26 * k), 50 + Math.sin(k * 11) * (42 - 24 * k)], (k) => 11 * Math.min(1, 0.25 + k * 2.4), (i) => (i % 5 < 2 ? cobra.mark : i % 5 === 2 ? cobra.back : cobra.base));
  hood(84, 50, 1.45);
  head(100, 50, 14, cobra);
  g.generateTexture('cobra-reared', 140, 100);

  // Scorpion: claws ahead, sting over its back.
  g.clear();
  g.lineStyle(4, 0x8a4a18);
  for (const side of [-1, 1])
    for (const [x, out, dx] of [[34, 23, -10], [41, 25, -3], [48, 25, 4], [54, 22, 10]]) g.beginPath().moveTo(x, 38 + side * 7).lineTo(x + dx * 0.6, 38 + side * out * 0.75).lineTo(x + dx * 1.3, 38 + side * (out + 7)).strokePath();
  g.lineStyle(6, 0xa85a1c);
  for (const side of [-1, 1]) g.beginPath().moveTo(58, 38 + side * 6).lineTo(66, 38 + side * 20).lineTo(76, 38 + side * 20).strokePath();
  for (const side of [-1, 1]) {
    g.fillStyle(0xc8721e).fillEllipse(83, 38 + side * 20, 24, 16);
    g.fillStyle(0x4a2410).fillTriangle(86, 38 + side * 20 - 2, 97, 38 + side * 20 - 1, 97, 38 + side * 20 + 3);
  }
  g.fillStyle(0x7a3c12).fillEllipse(42, 38, 46, 25);
  for (let i = 0; i < 6; i++) g.fillStyle(i % 2 ? 0xb0621c : 0xd08428).fillEllipse(26 + i * 6.4, 38, 9, 13 + 9 * Math.sin((i + 1) * 0.5));
  g.fillStyle(0xb0621c).fillEllipse(60, 38, 14, 17);
  for (let i = 0; i < 6; i++) g.fillStyle(i % 2 ? 0x9a5018 : 0xe09838).fillCircle(20 + i * 6.2, 38 + Math.sin(i * 0.9) * 2, 6.2 - i * 0.35);
  g.fillStyle(0xffc030).fillCircle(56, 39, 5).fillTriangle(57, 35.5, 57, 42.5, 68, 39);
  g.fillStyle(0x140a04).fillCircle(63, 35, 1.7).fillCircle(63, 41, 1.7);
  g.generateTexture('scorpion', 100, 76);

  // Shots.
  g.clear();
  g.lineStyle(2.4, 0x8a5a2c).beginPath().moveTo(4, 6).lineTo(18, 6).strokePath();
  g.fillStyle(0xc8ff60).fillTriangle(17, 3, 17, 9, 26, 6);
  g.fillStyle(0xf0642a).fillTriangle(0, 1, 8, 6, 0, 6).fillTriangle(0, 11, 8, 6, 0, 6);
  g.generateTexture('dart', 26, 12);
  g.clear();
  for (const [r, w, c, a] of [[24, 9, 0x6f9c34, 0.75], [27, 4, 0xdcff9a, 1]]) g.lineStyle(w, c, a).beginPath().arc(0, 30, r, -1.05, 1.05).strokePath();
  g.generateTexture('whip', 32, 60);
  g.clear();
  g.lineStyle(2, 0xfff2c4);
  for (let i = 0; i < 12; i++) g.beginPath().moveTo(14, 14).lineTo(14 + Math.cos(i * 0.5236) * 13.5, 14 + Math.sin(i * 0.5236) * 13.5).strokePath();
  g.fillStyle(0x2f7a2c).fillCircle(14, 14, 9.5);
  g.fillStyle(0x6cc048).fillCircle(12, 12, 5.5);
  g.fillStyle(0xff5a8a).fillCircle(18, 9, 3.2);
  g.generateTexture('cactus', 28, 28);
  g.clear();
  g.fillStyle(0xf6ecb0).fillTriangle(0, 1, 0, 5, 16, 3);
  g.generateTexture('needle', 16, 6);
  g.clear();
  g.fillStyle(0xc89050, 0.55).fillCircle(9, 13, 8).fillCircle(9, 9, 6);
  g.fillStyle(0xecc080, 0.85).fillCircle(17, 11, 9);
  g.fillStyle(0xffe4b0, 0.9).fillCircle(20, 9, 4.5);
  g.generateTexture('sandpuff', 28, 23);
  g.clear();
  g.fillStyle(0xb0582c).fillCircle(14, 21, 10).fillRect(6, 11, 16, 5);
  g.fillStyle(0xd07a48).fillCircle(11, 19, 4);
  g.fillStyle(0xf0e4d0).fillRect(9, 5, 3, 7).fillRect(17, 6, 3, 6);
  g.fillStyle(0xa844e0).fillEllipse(10.5, 5, 13, 8).fillEllipse(19, 7, 10, 7);
  g.generateTexture('pot', 28, 32);
  g.clear();
  g.fillStyle(0xb07a3c).fillCircle(15, 15, 13);
  g.lineStyle(3, 0xf4cc88);
  for (let i = 0; i < 3; i++) g.beginPath().arc(15, 15, 4 + i * 4, i * 1.9, i * 1.9 + 3.6).strokePath();
  g.generateTexture('vortex', 30, 30);
  const drop = (key: string, r: number, dark: number, light: number) => {
    const c = r + 2;
    g.clear();
    g.fillStyle(0xff4a20, 0.9).fillCircle(c + r, c, r + 1.8).fillTriangle(0, c, c + r, c - r, c + r, c + r);
    g.fillStyle(dark).fillCircle(c + r, c, r).fillTriangle(3, c, c + r, c - r * 0.8, c + r, c + r * 0.8);
    g.fillStyle(light).fillCircle(c + r * 1.2, c - r * 0.3, r * 0.45);
    g.generateTexture(key, r * 3 + 5, r * 2 + 4);
  };
  drop('spit', 6, 0x7ab824, 0xe0ff90);
  drop('venom', 7.5, 0xa8c828, 0xf8ffb0);
  drop('mudclod', 8, 0x5a3a1c, 0x9a6c3c);

  // What shows of someone underneath.
  const bump = (key: string, w: number, h: number, [dark, mid, light]: number[]) => {
    g.clear();
    g.fillStyle(dark, 0.6).fillEllipse(w * 0.42, h / 2, w * 0.84, h * 0.7);
    g.fillStyle(dark).fillEllipse(w * 0.66, h / 2, w * 0.66, h);
    g.fillStyle(mid).fillEllipse(w * 0.68, h * 0.46, w * 0.52, h * 0.72);
    g.fillStyle(light).fillEllipse(w * 0.74, h * 0.38, w * 0.26, h * 0.3);
    g.generateTexture(key, w, h);
  };
  bump('sand-bump', 50, 30, [0xa87840, 0xe0b478, 0xf4d4a0]);
  bump('mud-bump', 100, 60, [0x1e2210, 0x4a4a24, 0x7a7a3c]);
}
