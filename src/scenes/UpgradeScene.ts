import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { countOf, type UpgradeDef, type UpgradeId } from '../systems/upgrades';
import { body, C, FONT, heading, hex, rule } from '../ui/theme';
import { t } from '../i18n';
import { isTouch } from '../view/stage';
import { relayout } from './overlay';

export interface UpgradeSceneData {
  /** What earned it, and how many more to choose after this one. */
  header: string;
  more: number;
  cards: UpgradeDef[];
  owned: UpgradeId[];
  /** Pictures of the weapons in hand. */
  icons: { main: string; second: string; heavy: string };
  onPick(id: UpgradeId): void;
}

const W = 268;
const H = 372;
const GROUP: Record<UpgradeDef['group'], { ink: string; icon: 'main' | 'second' | 'heavy' | null }> = {
  'Main weapon': { ink: '#46601f', icon: 'main' },
  'Second weapon': { ink: '#7a4a1c', icon: 'second' },
  'Heavy weapon': { ink: '#8a5a12', icon: 'heavy' },
  Kiwi: { ink: '#2c5f66', icon: null },
};

/** "Choose 1 of 3" after a boss or a goal: field-journal cards over the paused game. Click a card or press 1/2/3. */
export class UpgradeScene extends Phaser.Scene {
  constructor() {
    super('Upgrade');
  }

  create(data: UpgradeSceneData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x050c0c, 0.86).setOrigin(0, 0);
    if (!this.textures.exists('parchment')) paintParchment(this);

    const top = height / 2 - H / 2 + 30;
    heading(this, cx, top - 122, data.more ? `${data.header}  ·  ${t('{n} more after this', { n: data.more })}` : data.header, 26, C.gold, { letterSpacing: 6 }).setOrigin(0.5);
    heading(this, cx, top - 78, t('CHOOSE AN UPGRADE'), 60, C.bone, { letterSpacing: 3 }).setOrigin(0.5);
    rule(this, cx, top - 40, 640, 'centre');

    let picked = false;
    const pick = (id: UpgradeId) => {
      if (picked) return;
      picked = true;
      sfx.play('powerUp');
      this.scene.stop();
      data.onPick(id);
    };

    const gap = 34;
    const scale = Math.min(1, (width - 40) / (data.cards.length * (W + gap)));
    data.cards.forEach((card, i) => {
      const x = cx + (i - (data.cards.length - 1) / 2) * (W + gap) * scale;
      const y = top + H / 2;
      const { ink, icon } = GROUP[card.group];
      const dark = '#2a1c10';
      const flat = (o: Phaser.GameObjects.Text) => o.setShadow(0, 1, 'rgba(255,248,225,0.6)', 0, false, true).setOrigin(0.5);
      const parts: Phaser.GameObjects.GameObject[] = [this.add.image(0, 0, 'parchment')];
      parts.push(flat(heading(this, 0, -H / 2 + 32, t(card.group).toUpperCase(), 20, ink, { letterSpacing: 3 })));
      // The picture sits on a dark roundel, like a stamp.
      const stamp = this.add.graphics();
      stamp.fillStyle(0x14211e, 1).fillCircle(0, -66, 58);
      stamp.lineStyle(2, hex(ink), 0.9).strokeCircle(0, -66, 63);
      parts.push(stamp);
      const tex = icon ? data.icons[icon] : 'icon-dodge';
      if (this.textures.exists(tex)) parts.push(this.add.image(0, -66, tex).setDisplaySize(104, 104));
      parts.push(flat(this.add.text(0, 32, t(card.name), { fontFamily: FONT.head, fontSize: '32px', color: dark, align: 'center', lineSpacing: -4, wordWrap: { width: W - 48 } })));
      parts.push(flat(this.add.text(0, 94, t(card.text), { fontFamily: FONT.body, fontStyle: '700', fontSize: '20px', color: '#4a3826', align: 'center', wordWrap: { width: W - 56 } })));
      const level = countOf(data.owned, card.id) + 1;
      if (card.maxStacks > 1) {
        const pips = this.add.graphics();
        for (let n = 0; n < card.maxStacks; n++) {
          const px = (n - (card.maxStacks - 1) / 2) * 18;
          if (n < level) pips.fillStyle(hex(ink), 1).fillCircle(px, H / 2 - 48, 6);
          pips.lineStyle(1.5, hex(ink), 1).strokeCircle(px, H / 2 - 48, 6);
        }
        parts.push(pips);
      }
      const card3 = this.add.container(x, y + 30, parts).setSize(W, H).setScale(scale).setAlpha(0).setAngle((i - 1) * 1.2);
      const key = this.add.circle(x, y + (H / 2) * scale + 22, 17, 0x0b1413, 0.9).setStrokeStyle(1.5, 0xe0b36a);
      if (isTouch()) key.setVisible(false);
      const num = heading(this, x, key.y + 1, isTouch() ? '' : `${i + 1}`, 24, C.gold).setOrigin(0.5);
      this.tweens.add({ targets: card3, y, alpha: 1, duration: 320, delay: 90 * i, ease: 'Cubic.Out' });
      card3.setInteractive({ useHandCursor: true });
      const hover = (on: boolean) => {
        this.tweens.add({ targets: card3, scale: scale * (on ? 1.06 : 1), angle: on ? 0 : (i - 1) * 1.2, duration: 130 });
        num.setColor(on ? '#ffffff' : C.gold);
      };
      card3.on('pointerover', () => hover(true));
      card3.on('pointerout', () => hover(false));
      card3.on('pointerdown', () => pick(card.id));
      this.input.keyboard?.once(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => pick(card.id));
    });
    body(this, cx, top + H + (isTouch() ? 26 : 62), isTouch() ? t('Tap a card') : t('Click a card, or press its number'), 18, C.dim).setOrigin(0.5);
    relayout(this, data);
  }
}

/** Old paper: stains, fibres, darkened torn edges and a drop shadow. Painted once. */
function paintParchment(s: Phaser.Scene): void {
  const pad = 14;
  const tex = s.textures.createCanvas('parchment', W + pad * 2, H + pad * 2);
  if (!tex) return;
  const x = tex.getContext();
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.beginPath();
  const edge: [number, number][] = [];
  const step = 7;
  for (let i = 0; i <= W; i += step) edge.push([i, rnd() * 3.5]);
  for (let i = 0; i <= H; i += step) edge.push([W - rnd() * 3.5, i]);
  for (let i = W; i >= 0; i -= step) edge.push([i, H - rnd() * 3.5]);
  for (let i = H; i >= 0; i -= step) edge.push([rnd() * 3.5, i]);
  edge.forEach(([a, b]) => x.lineTo(a + pad, b + pad));
  x.closePath();
  x.shadowColor = 'rgba(0,0,0,0.8)';
  x.shadowBlur = 12;
  x.shadowOffsetY = 4;
  const g = x.createLinearGradient(0, 0, W * 0.6, H);
  g.addColorStop(0, '#e6d5ae');
  g.addColorStop(0.5, '#d9c393');
  g.addColorStop(1, '#bd9f6b');
  x.fillStyle = g;
  x.fill();
  x.shadowColor = 'transparent';
  x.clip();
  for (let i = 0; i < 46; i++) {
    const [px, py, r] = [rnd() * W + pad, rnd() * H + pad, 14 + rnd() * 70];
    const f = x.createRadialGradient(px, py, 0, px, py, r);
    const dark = rnd() < 0.55;
    f.addColorStop(0, dark ? 'rgba(110,70,28,0.13)' : 'rgba(255,246,220,0.16)');
    f.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = f;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1500; i++) {
    x.fillStyle = rnd() < 0.5 ? 'rgba(70,42,14,0.14)' : 'rgba(255,250,230,0.16)';
    x.fillRect(rnd() * W + pad, rnd() * H + pad, 1 + rnd() * 5, 0.8);
  }
  // Scorched edges.
  x.lineWidth = 26;
  x.strokeStyle = 'rgba(74,38,10,0.10)';
  for (const w of [30, 20, 11, 5]) {
    x.lineWidth = w;
    x.strokeRect(pad, pad, W, H);
  }
  x.lineWidth = 1;
  x.strokeStyle = 'rgba(74,44,16,0.45)';
  x.strokeRect(pad + 14.5, pad + 14.5, W - 29, H - 29);
  tex.refresh();
}
