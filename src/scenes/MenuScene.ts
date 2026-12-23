import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { readBest } from '../systems/bestScore';
import { DIFFICULTIES, nextDifficulty } from '../config/difficulty';
import { loadDifficulty, saveDifficulty } from '../systems/difficulty';
import { FRESH_RUN } from '../systems/run';
import { loadViewMode, otherMode, saveViewMode } from '../view/viewMode';
import { loadView3D, view3dIfLoaded, view3dProgress, view3dSettled } from '../view3d/loader';
import { loadQuality, saveQuality } from '../view/quality';
import { loadMet } from '../systems/bestiary';
import { GALLERY } from '../config/gallery';
import { backdrop, body, button, C, embers, FONT, gild, heading, keyHint, rule } from '../ui/theme';
import { language, LANGUAGES, num, otherLanguage, setLanguage, t } from '../i18n';

const CONTROLS: [string, string][] = [
  ['WASD', 'move'],
  ['MOUSE', 'aim, hold to fire'],
  ['1 2 3', 'weapon'],
  ['SPACE', 'dodge'],
  ['E', 'Kiwi Call'],
  ['ESC', 'pause'],
  ['F', 'frame rate'],
];

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    const { width, height } = this.scale;
    this.input.setDefaultCursor('default');
    view3dIfLoaded()?.hide(); // the menu has its own picture
    sfx.preload();
    sfx.setBiome('bush'); // heard after the first click
    sfx.hush(false);

    // The key art, drifting very slowly, with embers in front of it.
    const art = backdrop(this);
    if (art) this.tweens.add({ targets: art, scale: art.scale * 1.045, duration: 22000, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    embers(this);
    // Darker on the left, where the words are.
    const shade = this.add.graphics();
    const reach = Math.max(460, width * 0.46);
    shade.fillGradientStyle(0x050c0c, 0x050c0c, 0x050c0c, 0x050c0c, 0.92, 0, 0.92, 0).fillRect(0, 0, reach, height);
    shade.fillGradientStyle(0x050c0c, 0x050c0c, 0x050c0c, 0x050c0c, 0, 0, 0.9, 0.9).fillRect(0, height - 110, width, 110);

    // Everything scales with the window's height, within reason.
    const k = Phaser.Math.Clamp(Math.min(height / 900, width / 1400), 0.62, 1.25);
    const left = Math.round(64 * k);
    let y = Math.round(height * 0.055);

    heading(this, left + 4, y, t('SMALL BIRD. BIG FIGHT.'), 30 * k, C.bone, { letterSpacing: 2 });
    y += 40 * k;
    const title = gild(this.add.text(left - 4, y, 'KIWI', { fontFamily: FONT.title, fontSize: `${Math.round(138 * k)}px`, padding: { x: 8, y: 6 } }));
    y += title.height - 26 * k;
    heading(this, left + 6, y, 'SHOOTER', 54 * k, C.gold, { letterSpacing: Math.round(17 * k) });
    y += 62 * k;
    rule(this, left + 4, y, 360 * k);
    y += 14 * k;
    body(this, left + 4, y, t('Defend the bush from introduced predators.'), 21 * k, C.dim);
    y += 50 * k;

    const w = Math.round(350 * k);
    const h = Math.round(46 * k);
    const gap = Math.round(9 * k);
    const click = (fn: () => void) => () => {
      sfx.unlock();
      sfx.play('click');
      fn();
    };

    let begun = false;
    const begin = click(() => {
      if (begun) return;
      begun = true;
      if (loadViewMode() === '2d' || view3dSettled()) return void this.scene.start('Game', FRESH_RUN);
      // Wait for the 3D art, so the game doesn't open in 2D and switch mid-fight. If it fails, 2D it is.
      const show = () => play.setLabel(t('ENTERING THE BUSH  {n}%', { n: Math.round(view3dProgress() * 100) }));
      show();
      this.time.addEvent({ delay: 100, loop: true, callback: show });
      void loadView3D().then(() => this.scene.isActive() && this.scene.start('Game', FRESH_RUN));
    });
    const play = button(this, left, y, w, Math.round(62 * k), t('PLAY'), 'ENTER', begin, true);
    y += Math.round(62 * k) + gap;

    // Difficulty: what it means is spelled out under the button.
    const levelText = () => t('DIFFICULTY   {level}', { level: t(DIFFICULTIES[loadDifficulty()].label) });
    const nextLevel = click(() => {
      saveDifficulty(nextDifficulty(loadDifficulty()));
      level.setLabel(levelText());
      blurb.setText(t(DIFFICULTIES[loadDifficulty()].blurb));
      showBest();
    });
    const level = button(this, left, y, w, h, levelText(), 'D', nextLevel);
    const blurb = body(this, left + 4, y + h + 5 * k, t(DIFFICULTIES[loadDifficulty()].blurb), 17 * k, C.bone);
    y += h + gap + 24 * k;

    const met = loadMet();
    const openGallery = click(() => this.scene.start('Gallery'));
    button(this, left, y, w, h, t('CHARACTERS   {met} / {all}', { met: GALLERY.filter((g) => met.has(g.id)).length, all: GALLERY.length }), 'G', openGallery);
    y += h + gap;

    // View: 3D / 2D, remembered.
    const viewText = () => t('VIEW   {view}', { view: loadViewMode() === '3d' ? '3D' : t('CLASSIC 2D') });
    const toggleView = click(() => {
      saveViewMode(otherMode(loadViewMode()));
      view.setLabel(viewText());
      if (loadViewMode() === '3d') void loadView3D();
    });
    const view = button(this, left, y, w, h, viewText(), 'V', toggleView);
    y += h + gap;

    const qualityText = () => t('3D QUALITY   {quality}', { quality: t(loadQuality() === 'high' ? 'HIGH' : 'LOW') });
    const toggleQuality = click(() => {
      saveQuality(loadQuality() === 'high' ? 'low' : 'high');
      quality.setLabel(qualityText());
    });
    const quality = button(this, left, y, w, h, qualityText(), 'Q', toggleQuality);
    y += h + gap;

    const soundText = () => t('SOUND   {state}', { state: t(sfx.muted ? 'OFF' : 'ON') });
    const toggleSound = () => {
      sfx.unlock();
      sfx.toggleMute();
      sound.setLabel(soundText());
    };
    const sound = button(this, left, y, w, h, soundText(), 'M', toggleSound);

    y += h + gap;

    // The whole menu is written again in the new language.
    const switchLanguage = click(() => {
      setLanguage(otherLanguage(language()));
      this.scene.restart();
    });
    button(this, left, y, w, h, t('LANGUAGE   {language}', { language: LANGUAGES[language()] }), 'L', switchLanguage);

    // One best score per difficulty.
    const bestLabel = heading(this, width - left, height * 0.085, '', 20 * k, C.dim, { letterSpacing: 2 }).setOrigin(1, 0);
    const bestValue = heading(this, width - left, height * 0.085 + 20 * k, '', 46 * k, C.gold).setOrigin(1, 0);
    const showBest = () => {
      const best = readBest(loadDifficulty());
      bestLabel.setText(best > 0 ? t('BEST SCORE  ·  {level}', { level: t(DIFFICULTIES[loadDifficulty()].label) }) : '');
      bestValue.setText(best > 0 ? num(best) : '');
    };
    showBest();

    let x = left;
    for (const [key, what] of CONTROLS) x += keyHint(this, x, height - 34, t(key), t(what), Math.max(13, Math.round(15 * k))) + 20 * k;

    const kb = this.input.keyboard;
    kb?.on('keydown-ENTER', begin);
    kb?.on('keydown-D', nextLevel);
    kb?.on('keydown-G', openGallery);
    kb?.on('keydown-V', toggleView);
    kb?.on('keydown-Q', toggleQuality);
    kb?.on('keydown-M', toggleSound);
    kb?.on('keydown-L', switchLanguage);
    this.cameras.main.fadeIn(500, 5, 12, 12);

    // Fetch the 3D view while the player reads the menu, so the first game starts in it.
    if (loadViewMode() === '3d') void loadView3D();
    // The layout is fixed at creation; build it again if the window changes size.
    const relayout = () => this.scene.restart();
    this.scale.on('resize', relayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off('resize', relayout));
  }
}
