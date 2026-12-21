import Phaser from 'phaser';
import type { Kiwi } from '../entities/Kiwi';
import type { Weapon } from '../weapons/Weapon';
import type { WaveManager } from '../systems/waves';

const FONT = 'sans-serif';

/** Fixed-to-camera health bar, weapon, score, wave info and centre banners. */
export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private weaponText: Phaser.GameObjects.Text;
  private scoreText: Phaser.GameObjects.Text;
  private waveText: Phaser.GameObjects.Text;
  private banner: Phaser.GameObjects.Text;
  private subBanner: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene) {
    const fixed = <T extends Phaser.GameObjects.Text | Phaser.GameObjects.Graphics>(o: T) =>
      o.setScrollFactor(0).setDepth(100) as T;
    const style = { fontFamily: FONT, fontSize: '16px', color: '#ffffff' };
    this.bar = fixed(scene.add.graphics());
    this.weaponText = fixed(scene.add.text(16, 44, '', style));
    this.scoreText = fixed(scene.add.text(0, 14, '', { ...style, fontSize: '20px' }).setOrigin(1, 0));
    this.waveText = fixed(scene.add.text(0, 14, '', { ...style, fontSize: '20px' }).setOrigin(0.5, 0));
    this.banner = fixed(
      scene.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '48px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 6 })
        .setOrigin(0.5)
        .setAlpha(0),
    );
    this.subBanner = fixed(
      scene.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '22px', color: '#cfe8b8', stroke: '#0b1a08', strokeThickness: 4 })
        .setOrigin(0.5)
        .setAlpha(0),
    );
    this.hint = fixed(
      scene.add
        .text(16, 0, 'WASD move · mouse aim · hold left click to fire', { fontFamily: FONT, fontSize: '14px', color: '#cfe8b8' })
        .setOrigin(0, 1),
    );
  }

  update(kiwi: Kiwi, weapon: Weapon, waves: WaveManager, score: number, now: number): void {
    const { width, height } = this.scene.scale;
    const w = 220;
    const h = 18;
    const pct = Phaser.Math.Clamp(kiwi.health.fraction, 0, 1);
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.5).fillRect(14, 14, w + 4, h + 4);
    this.bar.fillStyle(pct > 0.3 ? 0x6fd04a : 0xe0583a).fillRect(16, 16, w * pct, h);
    // Weapon cooldown strip.
    this.bar.fillStyle(0xffffff, 0.8).fillRect(16, 66, 120 * weapon.cooldown.progress(now), 4);
    this.weaponText.setText(weapon.stats.name);
    this.scoreText.setText(`Score ${score}`).setX(width - 16);

    let waveLine = '';
    if (waves.state === 'active') waveLine = `Wave ${waves.wave} · ${waves.remaining} left`;
    else if (waves.state === 'intermission') waveLine = `Next wave in ${Math.ceil(waves.timeToNextWave(now) / 1000)}`;
    this.waveText.setText(waveLine).setX(width / 2);

    this.banner.setPosition(width / 2, height / 2 - 120);
    this.subBanner.setPosition(width / 2, height / 2 - 75);
    this.hint.setY(height - 12);
  }

  /** Big centred message that fades out. */
  announce(title: string, subtitle = '', holdMs = 1200): void {
    for (const [t, text] of [[this.banner, title], [this.subBanner, subtitle]] as const) {
      this.scene.tweens.killTweensOf(t);
      t.setText(text).setAlpha(1);
      this.scene.tweens.add({ targets: t, alpha: 0, delay: holdMs, duration: 500 });
    }
  }
}
