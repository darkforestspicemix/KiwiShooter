import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { countOf, type UpgradeDef, type UpgradeId } from '../systems/upgrades';

export interface UpgradeSceneData {
  cards: UpgradeDef[];
  owned: UpgradeId[];
  onPick(id: UpgradeId): void;
}

const FONT = 'sans-serif';
const CARD_W = 230;
const CARD_H = 250;
const GROUP_COLOR: Record<UpgradeDef['group'], number> = {
  'Main weapon': 0x6fd04a,
  Scatter: 0xc89a58,
  Mortar: 0xffd27a,
  Kiwi: 0x6fd0ff,
};

/** "Choose 1 of 3" after a boss. Shown over the paused Game scene; click a card or press 1/2/3. */
export class UpgradeScene extends Phaser.Scene {
  constructor() {
    super('Upgrade');
  }

  create(data: UpgradeSceneData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x000000, 0.65).setOrigin(0, 0);
    this.add
      .text(cx, height / 2 - CARD_H / 2 - 70, 'Boss defeated! Choose an upgrade', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 6 })
      .setOrigin(0.5);
    this.add
      .text(cx, height / 2 - CARD_H / 2 - 32, 'Click a card or press 1, 2 or 3', { fontFamily: FONT, fontSize: '17px', color: '#cfe8b8' })
      .setOrigin(0.5);

    let picked = false;
    const pick = (id: UpgradeId) => {
      if (picked) return;
      picked = true;
      sfx.play('powerUp');
      this.scene.stop();
      data.onPick(id);
    };

    const gap = 26;
    const total = data.cards.length * CARD_W + (data.cards.length - 1) * gap;
    data.cards.forEach((card, i) => {
      const x = cx - total / 2 + CARD_W / 2 + i * (CARD_W + gap);
      const y = height / 2 + 10;
      const color = GROUP_COLOR[card.group];
      const bg = this.add.rectangle(x, y, CARD_W, CARD_H, 0x13250f, 0.97).setStrokeStyle(3, color, 0.6).setInteractive({ useHandCursor: true });
      const top = y - CARD_H / 2;
      this.add.text(x, top + 22, `${i + 1}`, { fontFamily: FONT, fontSize: '16px', color: '#ffe27a' }).setOrigin(0.5);
      this.add.text(x, top + 52, card.group.toUpperCase(), { fontFamily: FONT, fontSize: '13px', color: Phaser.Display.Color.IntegerToColor(color).rgba }).setOrigin(0.5);
      this.add.text(x, top + 92, card.name, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', align: 'center', wordWrap: { width: CARD_W - 30 } }).setOrigin(0.5);
      this.add.text(x, top + 150, card.text, { fontFamily: FONT, fontSize: '17px', color: '#cfe8b8', align: 'center', wordWrap: { width: CARD_W - 36 } }).setOrigin(0.5);
      const level = countOf(data.owned, card.id) + 1;
      this.add
        .text(x, top + CARD_H - 28, card.maxStacks > 1 ? `Level ${level} of ${card.maxStacks}` : 'One-off', { fontFamily: FONT, fontSize: '14px', color: '#9fb894' })
        .setOrigin(0.5);
      bg.on('pointerover', () => bg.setStrokeStyle(4, color, 1).setFillStyle(0x1b3315, 0.97));
      bg.on('pointerout', () => bg.setStrokeStyle(3, color, 0.6).setFillStyle(0x13250f, 0.97));
      bg.on('pointerdown', () => pick(card.id));
      this.input.keyboard?.once(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => pick(card.id));
    });
  }
}
