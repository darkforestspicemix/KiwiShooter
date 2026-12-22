import Phaser from 'phaser';
import type { Kiwi } from '../entities/Kiwi';
import type { Weapon } from '../weapons/Weapon';
import type { WaveManager } from '../systems/waves';
import type { Enemy } from '../entities/Enemy';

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
  private bossBar: Phaser.GameObjects.Graphics;
  private fpsText: Phaser.GameObjects.Text;
  private bossName: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene) {
    const fixed = <T extends Phaser.GameObjects.Text | Phaser.GameObjects.Graphics>(o: T) =>
      o.setScrollFactor(0).setDepth(100) as T;
    // Dark outline so the HUD reads on any map, from dark bush to white snow.
    const style = { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 4 };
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
        .text(16, 0, 'WASD move · mouse aim · left click fire · 1/2/3 or wheel switch · Space dodge · E or right click Kiwi Call · V 2D/3D · F fps', { fontFamily: FONT, fontSize: '14px', color: '#e4f5d6', stroke: '#0b1a08', strokeThickness: 4 })
        .setOrigin(0.5, 1),
    );
    this.bossBar = fixed(scene.add.graphics());
    this.fpsText = fixed(scene.add.text(0, 44, '', { ...style, fontSize: '14px' }).setOrigin(1, 0));
    this.bossName = fixed(
      scene.add
        .text(0, 52, '', { fontFamily: FONT, fontSize: '16px', color: '#ffd9c9', stroke: '#0b1a08', strokeThickness: 3 })
        .setOrigin(0.5, 0),
    );
    // Controls hint: visible at the start of a run, then gets out of the way.
    scene.tweens.add({ targets: this.hint, alpha: 0, delay: 15000, duration: 1500 });
  }

  update(kiwi: Kiwi, weapon: Weapon, waves: WaveManager, score: number, now: number): void {
    const { width, height } = this.scene.scale;
    const w = 220;
    const h = 18;
    const pct = Phaser.Math.Clamp(kiwi.health.fraction, 0, 1);
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.5).fillRect(14, 14, w + 4, h + 4);
    this.bar.fillStyle(pct > 0.3 ? 0x6fd04a : 0xe0583a).fillRect(16, 16, w * pct, h);
    this.weaponText.setText(weapon.stats.name);
    this.scoreText.setText(`Score ${score}`).setX(width - 16);

    let waveLine = '';
    if (waves.state === 'active') waveLine = `Wave ${waves.wave} · ${waves.remaining} left`;
    else if (waves.state === 'intermission') waveLine = `Next wave in ${Math.ceil(waves.timeToNextWave(now) / 1000)}`;
    this.waveText.setText(waveLine).setX(width / 2);

    this.banner.setPosition(width / 2, height / 2 - 120);
    this.subBanner.setPosition(width / 2, height / 2 - 75);
    this.hint.setPosition(width / 2, height - 72); // just above the slot bar
  }

  /** Frame-rate readout under the score (F toggles it); '' hides it. */
  setFps(text: string): void {
    this.fpsText.setText(text).setX(this.scene.scale.width - 16);
  }

  /** Boss health bar under the wave line; pass null to hide. */
  updateBoss(boss: (Enemy & { enraged?: boolean }) | null): void {
    this.bossBar.clear();
    if (!boss || !boss.active) {
      this.bossName.setVisible(false);
      return;
    }
    const { width } = this.scene.scale;
    const w = Math.min(460, width - 300);
    const x = width / 2 - w / 2;
    const pct = Phaser.Math.Clamp(boss.health.fraction, 0, 1);
    this.bossBar.fillStyle(0x000000, 0.55).fillRect(x - 2, 74, w + 4, 16);
    this.bossBar.fillStyle(boss.enraged ? 0xff3b1f : 0xc0392b).fillRect(x, 76, w * pct, 12);
    this.bossName
      .setVisible(true)
      .setX(width / 2)
      .setText(boss.enraged ? `${boss.stats.name} — ENRAGED` : boss.stats.name);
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
