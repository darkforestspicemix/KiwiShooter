import Phaser from 'phaser';
import { isTouch, stage } from '../view/stage';

/** The game's look on screen: type, colours, panels and buttons, shared by every scene. */

export const FONT = {
  /** Big carved title. */
  title: "'Alfa Slab One', Georgia, serif",
  /** Headings, numbers, buttons. */
  head: "'Bebas Neue', Impact, sans-serif",
  /** Everything you read. */
  body: "'Barlow Condensed', 'Arial Narrow', sans-serif",
};

export const INK = 0x0b1413;
export const C = {
  bone: '#efe6d2',
  dim: '#a9b5a8',
  gold: '#e0b36a',
  moss: '#9fbf62',
  ember: '#ff8a3d',
  blood: '#e2553c',
  ink: '#0b1413',
};
export const hex = (css: string): number => Phaser.Display.Color.HexStringToColor(css).color;

/** Text must not be drawn before its font has arrived. Gives up after a moment, falling back to system fonts. */
export async function fontsReady(timeoutMs = 2500): Promise<void> {
  const need = ["40px 'Alfa Slab One'", "24px 'Bebas Neue'", "500 18px 'Barlow Condensed'", "700 18px 'Barlow Condensed'"];
  await Promise.race([Promise.allSettled(need.map((f) => document.fonts.load(f, 'KIWI wāūłś 0123'))), new Promise((r) => setTimeout(r, timeoutMs))]);
}

type Style = Phaser.Types.GameObjects.Text.TextStyle;

/** A heading: tall condensed capitals. */
export function heading(s: Phaser.Scene, x: number, y: number, text: string, size: number, color = C.bone, extra: Style = {}): Phaser.GameObjects.Text {
  return s.add.text(x, y, text, { fontFamily: FONT.head, fontSize: `${size}px`, color, ...extra }).setShadow(0, 2, 'rgba(0,0,0,0.65)', 6, true, true);
}

/** Reading text. */
export function body(s: Phaser.Scene, x: number, y: number, text: string, size = 18, color = C.bone, extra: Style = {}): Phaser.GameObjects.Text {
  return s.add.text(x, y, text, { fontFamily: FONT.body, fontStyle: '500', fontSize: `${size}px`, color, ...extra }).setShadow(0, 1, 'rgba(0,0,0,0.7)', 4, true, true);
}

/** The carved, weathered gold used for the title: light from above, dark at the foot. */
export function gild(t: Phaser.GameObjects.Text): Phaser.GameObjects.Text {
  const g = t.context.createLinearGradient(0, 0, 0, t.height);
  g.addColorStop(0.12, '#fbe9c4');
  g.addColorStop(0.45, '#dcae6c');
  g.addColorStop(0.62, '#b9803f');
  g.addColorStop(0.9, '#7a4c22');
  return t.setFill(g).setStroke('#1a0f07', Math.max(2, Math.round(t.height * 0.03))).setShadow(0, Math.round(t.height * 0.035), 'rgba(0,0,0,0.8)', Math.round(t.height * 0.08), true, true);
}

/** A dark glass panel with a fine bronze edge and brighter corners. */
export function panel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, o: { alpha?: number; edge?: number; edgeAlpha?: number; corner?: number } = {}): void {
  const { alpha = 0.72, edge = 0xc79a5b, edgeAlpha = 0.35, corner = 12 } = o;
  g.fillStyle(INK, alpha).fillRect(x, y, w, h);
  g.fillGradientStyle(0xffffff, 0xffffff, 0xffffff, 0xffffff, 0.05, 0.05, 0, 0).fillRect(x + 1, y + 1, w - 2, h * 0.6);
  g.lineStyle(1, edge, edgeAlpha).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (!corner) return;
  g.lineStyle(2, edge, Math.min(1, edgeAlpha + 0.55));
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    g.beginPath();
    g.moveTo(cx + sx * corner, cy + sy);
    g.lineTo(cx + sx, cy + sy);
    g.lineTo(cx + sx, cy + sy * corner);
    g.strokePath();
  }
}

/** A thin gold rule that fades out at its ends. */
export function rule(s: Phaser.Scene, x: number, y: number, w: number, from: 'left' | 'centre' = 'left'): Phaser.GameObjects.Graphics {
  const g = s.add.graphics();
  if (from === 'left') g.fillGradientStyle(0xc79a5b, 0xc79a5b, 0xc79a5b, 0xc79a5b, 0.9, 0, 0.9, 0).fillRect(x, y, w, 1.5);
  else {
    g.fillGradientStyle(0xc79a5b, 0xc79a5b, 0xc79a5b, 0xc79a5b, 0, 0.9, 0, 0.9).fillRect(x - w / 2, y, w / 2, 1.5);
    g.fillGradientStyle(0xc79a5b, 0xc79a5b, 0xc79a5b, 0xc79a5b, 0.9, 0, 0.9, 0).fillRect(x, y, w / 2, 1.5);
  }
  return g;
}

/** A keyboard key cap followed by what it does. Returns the total width. */
export function keyHint(s: Phaser.Scene, x: number, y: number, key: string, what: string, size = 15): number {
  const k = body(s, x + 7, y, key, size, C.gold, { fontStyle: '700' }).setOrigin(0, 0.5);
  const w = k.width + 14;
  s.add.rectangle(x, y, w, size + 9, INK, 0.65).setOrigin(0, 0.5).setStrokeStyle(1, 0xc79a5b, 0.5);
  k.setDepth(1);
  const t = body(s, x + w + 8, y, what, size, C.dim).setOrigin(0, 0.5);
  return w + 8 + t.width;
}

/** Fills the screen with an image, cropping whichever side overflows. `fx` chooses the part that stays in view (0..1). */
export function cover(img: Phaser.GameObjects.Image, w: number, h: number, fx = 0.5, zoom = 1): Phaser.GameObjects.Image {
  const k = Math.max(w / img.width, h / img.height) * zoom;
  return img.setOrigin(fx, 0.5).setPosition(w * fx, h / 2).setScale(k);
}

/** The key art behind menus and overlays, or the forest floor if the picture didn't load. */
export function backdrop(s: Phaser.Scene, dark = 0): Phaser.GameObjects.Image | null {
  const { width, height } = s.scale;
  if (!s.textures.exists('key')) {
    s.add.rectangle(0, 0, width, height, 0x0d1c1b).setOrigin(0, 0);
    return null;
  }
  const img = cover(s.add.image(0, 0, 'key'), width, height, 0.56);
  if (dark) s.add.rectangle(0, 0, width, height, 0x050c0c, dark).setOrigin(0, 0);
  return img;
}

/** Embers rising through the air. */
export function embers(s: Phaser.Scene, frequency = 90): Phaser.GameObjects.Particles.ParticleEmitter {
  const { width, height } = s.scale;
  return s.add.particles(0, 0, 'ember', {
    x: { min: 0, max: width },
    y: { min: height * 0.45, max: height + 20 },
    speedY: { min: -46, max: -14 },
    speedX: { min: -14, max: 22 },
    lifespan: { min: 3000, max: 6500 },
    scale: { start: 0.55, end: 0.08, random: true },
    alpha: { start: 0.9, end: 0 },
    frequency,
    blendMode: Phaser.BlendModes.ADD,
  });
}

export interface Button {
  setLabel(text: string): unknown;
  container: Phaser.GameObjects.Container;
}

/** Room to leave at the sides of the screen: the notch on phones, or at least `min`. */
export function sides(min: number): { left: number; right: number } {
  const { safe } = stage();
  return { left: Math.max(min, safe.left), right: Math.max(min, safe.right) };
}

/** A menu entry: wide, quiet until pointed at, then edged in gold. The primary one is filled. */
export function button(s: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, key: string, onClick: () => void, primary = false): Button {
  const g = s.add.graphics();
  const t = heading(s, 20, h / 2 + 1, label, Math.round(Math.min(h * 0.56, 44)), primary ? '#1c1007' : C.bone).setOrigin(0, 0.5);
  const k = body(s, w - 16, h / 2, isTouch() ? '' : key, Math.round(h * 0.32), primary ? '#4a2c10' : C.gold, { fontStyle: '700' }).setOrigin(1, 0.5);
  if (primary) for (const o of [t, k]) o.setShadow(0, 1, 'rgba(255,236,200,0.45)', 0, false, true);
  const draw = (hot: boolean) => {
    g.clear();
    if (primary) {
      g.fillGradientStyle(hot ? 0xffd998 : 0xf0c27c, hot ? 0xffd998 : 0xf0c27c, 0xb27a3a, 0xb27a3a, 1).fillRect(0, 0, w, h);
      g.lineStyle(1, 0xffedc8, 0.8).strokeRect(0.5, 0.5, w - 1, h - 1);
    } else {
      g.fillStyle(INK, hot ? 0.85 : 0.6).fillRect(0, 0, w, h);
      g.lineStyle(1, 0xc79a5b, hot ? 0.9 : 0.28).strokeRect(0.5, 0.5, w - 1, h - 1);
      if (hot) g.fillStyle(0xe0b36a, 1).fillRect(0, 0, 4, h);
    }
  };
  draw(false);
  // Long labels shrink rather than run off the button.
  const fit = () => t.setScale(Math.min(1, (w - 36 - (k.width ? k.width + 12 : 0)) / Math.max(1, t.width)));
  fit();
  const zone = s.add.zone(0, 0, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
  const container = s.add.container(x, y, [g, t, k, zone]);
  zone.on('pointerover', () => {
    draw(true);
    s.tweens.add({ targets: t, x: 27, duration: 110 });
  });
  zone.on('pointerout', () => {
    draw(false);
    s.tweens.add({ targets: t, x: 20, duration: 110 });
  });
  zone.on('pointerdown', onClick);
  return { container, setLabel: (v) => (t.setText(v), fit()) };
}

const ICON: Record<string, string> = {
  Fern: 'fern', Frost: 'frost', Pāua: 'paua', Scatter: 'kauri', Mortar: 'mortar', Hail: 'hail', Boomerang: 'boomerang', Huhu: 'huhu', Leaf: 'leaf', Glow: 'glow', Ember: 'ember', Mud: 'mud', Wave: 'wave', Echo: 'echo', Lantern: 'lantern',
  Dart: 'dart', Whip: 'whip', Spores: 'pot', Cactus: 'cactus', Sand: 'sand', Vortex: 'vortex',
  Flame: 'flame', Lava: 'lavaball', Steam: 'steam', Geyser: 'pocketgeyser', Spark: 'zap', Buoy: 'buoy',
  Blower: 'blower', Snowball: 'snowball', Pincers: 'pincers', Puffer: 'puffer', Whirl: 'whirl', Hive: 'hive',
};

/** Texture of a weapon's picture, from its short name. */
export const weaponIcon = (short: string | undefined): string => `icon-${ICON[short ?? ''] ?? 'fern'}`;
