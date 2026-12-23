import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { C, heading, panel } from '../ui/theme';
import { choiceHeight, choices, relayout, toMenu } from './overlay';
import { goFullscreen } from '../view/stage';
import { t } from '../i18n';

/** Overlay on top of the frozen Game scene. The game's own clock stops, so no timer runs on while paused. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    const { width, height } = this.scale;
    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x050c0c, 0.62).setOrigin(0, 0);
    // Nearly solid panel, so frozen banners underneath don't show through the text.
    const g = this.add.graphics();
    const extra = choiceHeight() - 52;
    const w = Math.min(800 + extra * 7, width - 8);
    panel(g, width / 2 - w / 2, height / 2 - 100, w, 200 + extra, { alpha: 0.95 });
    heading(this, width / 2, height / 2 - 42, t('PAUSED'), 68, C.bone, { letterSpacing: 6 }).setOrigin(0.5);

    const resume = () => {
      goFullscreen();
      this.scene.stop();
      this.scene.resume('Game');
      this.scene.get('Game').input.setDefaultCursor('none');
    };
    const sound = () => t('SOUND {state}', { state: t(sfx.muted ? 'OFF' : 'ON') });
    choices(this, height / 2 + 20, [
      { label: t('RESUME'), key: 'ESC', code: 'ESC', run: resume },
      { label: sound(), key: 'M', code: 'M', run: () => (sfx.toggleMute(), this.scene.restart()) },
      { label: t('QUIT TO MENU'), key: 'Q', code: 'Q', run: () => toMenu(this) },
    ]);
    this.input.keyboard?.once('keydown-P', resume);
    relayout(this);
  }
}
