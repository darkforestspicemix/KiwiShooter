import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { readBest } from '../systems/bestScore';
import { launch, resumeLaunch } from './launch';
import { relayout } from './overlay';
import { DIFFICULTIES, nextDifficulty } from '../config/difficulty';
import { loadDifficulty, saveDifficulty } from '../systems/difficulty';
import { FRESH_RUN } from '../systems/run';
import { DEFAULT_MODE } from '../config/modes';
import { loadViewMode, otherMode, saveViewMode } from '../view/viewMode';
import { loadView3D, view3dIfLoaded } from '../view3d/loader';
import { crawlersOn, saveCrawlers } from '../systems/crawlers';
import { loadQuality, saveQuality } from '../view/quality';
import { loadMet } from '../systems/bestiary';
import { GALLERY } from '../config/gallery';
import { backdrop, body, button, C, embers, FONT, gild, heading, keyHint, rule, sides } from '../ui/theme';
import { isTouch } from '../view/stage';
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
    const touch = isTouch();
    if (touch) shade.fillGradientStyle(0x050c0c, 0x050c0c, 0x050c0c, 0x050c0c, 0, 0.88, 0, 0.88).fillRect(width - reach, 0, reach, height);
    else shade.fillGradientStyle(0x050c0c, 0x050c0c, 0x050c0c, 0x050c0c, 0, 0, 0.9, 0.9).fillRect(0, height - 110, width, 110);

    // Everything scales with the window's height, within reason. Touch screens get two columns with taller buttons.
    const k = Phaser.Math.Clamp(Math.min(height / (touch ? 770 : 970), width / 1400), 0.62, 1.25);
    const edge = sides(Math.round(64 * k));
    const left = Math.round(edge.left);
    const right = Math.round(width - edge.right);
    let y = Math.round(height * 0.055);

    heading(this, left + 4, y, t('SMALL BIRD. BIG FIGHT.'), 30 * k, C.bone, { letterSpacing: 2 });
    y += 40 * k;
    const title = gild(this.add.text(left - 4, y, 'KIWI', { fontFamily: FONT.title, fontSize: `${Math.round(138 * k)}px`, padding: { x: 8, y: 6 } }));
    y += title.height - 26 * k;
    heading(this, left + 6, y, 'SHOOTER', 54 * k, C.gold, { letterSpacing: Math.round(17 * k) });
    y += 62 * k;
    rule(this, left + 4, y, 360 * k);
    y += 14 * k;
    body(this, left + 4, y, t('Defend the bush from introduced predators.'), (touch ? 26 : 21) * k, C.dim);
    y += 50 * k;

    const w = Math.round((touch ? 400 : 350) * k);
    const h = Math.round((touch ? 92 : 46) * k);
    const playH = Math.round((touch ? 112 : 62) * k);
    const gap = Math.round((touch ? 14 : 9) * k);
    const click = (fn: () => void) => () => {
      sfx.unlock();
      sfx.play('click');
      fn();
    };

    const begin = () => {
      sfx.unlock();
      sfx.play('click');
      launch(this, FRESH_RUN, (text) => play.setLabel(text));
    };
    const play = button(this, left, y, w, playH, t('PLAY'), 'ENTER', begin, true);
    y += playH + gap;
    const openModes = click(() => this.scene.start('Modes'));
    const openBiomes = click(() => this.scene.start('Biomes'));
    const half = Math.round((w - gap) / 2); // pairs that share a row
    button(this, left, y, half, h, t('GAME MODES'), 'T', openModes);
    button(this, left + w - half, y, half, h, t('BIOMES'), 'N', openBiomes);
    y += h + gap;

    // Difficulty: what it means is spelled out under the button.
    const levelText = () => t('DIFFICULTY   {level}', { level: t(DIFFICULTIES[loadDifficulty()].label) });
    const nextLevel = click(() => {
      saveDifficulty(nextDifficulty(loadDifficulty()));
      level.setLabel(levelText());
      blurb.setText(t(DIFFICULTIES[loadDifficulty()].blurb));
      showBest();
    });
    const level = button(this, left, y, w, h, levelText(), 'D', nextLevel);
    const blurb = body(this, left + 4, y + h + 5 * k, t(DIFFICULTIES[loadDifficulty()].blurb), (touch ? 25 : 17) * k, C.bone, { wordWrap: { width: touch ? w * 1.6 : 0 } });
    y += h + gap + 24 * k;

    // Touch screens: the rest goes in a column of its own on the right, under the best score.
    const x2 = touch ? right - w : left;
    if (touch) y = height * 0.085 + 92 * k;

    const met = loadMet();
    const openGallery = click(() => this.scene.start('Gallery'));
    button(this, x2, y, w, h, t('CHARACTERS   {met} / {all}', { met: GALLERY.filter((g) => met.has(g.id)).length, all: GALLERY.length }), 'G', openGallery);
    y += h + gap;

    // View: 3D / 2D, remembered.
    const viewText = () => t('VIEW   {view}', { view: loadViewMode() === '3d' ? '3D' : t('CLASSIC 2D') });
    const toggleView = click(() => {
      saveViewMode(otherMode(loadViewMode()));
      view.setLabel(viewText());
      if (loadViewMode() === '3d') void loadView3D();
    });
    const view = button(this, x2, y, w, h, viewText(), 'V', toggleView);
    y += h + gap;

    const qualityText = () => t('3D QUALITY   {quality}', { quality: t(loadQuality() === 'high' ? 'HIGH' : 'LOW') });
    const toggleQuality = click(() => {
      saveQuality(loadQuality() === 'high' ? 'low' : 'high');
      quality.setLabel(qualityText());
    });
    const quality = button(this, x2, y, w, h, qualityText(), 'Q', toggleQuality);
    y += h + gap;

    const crawlersText = () => t('SPIDERS   {state}', { state: t(crawlersOn() ? 'ON' : 'OFF') });
    const toggleCrawlers = click(() => {
      saveCrawlers(!crawlersOn());
      crawlers.setLabel(crawlersText());
    });
    const crawlers = button(this, x2 + w - half, y, half, h, crawlersText(), 'B', toggleCrawlers);

    const soundText = () => t('SOUND   {state}', { state: t(sfx.muted ? 'OFF' : 'ON') });
    const toggleSound = () => {
      sfx.unlock();
      sfx.toggleMute();
      sound.setLabel(soundText());
    };
    const sound = button(this, x2, y, half, h, soundText(), 'M', toggleSound);
    y += h + gap;

    // The whole menu is written again in the new language.
    const switchLanguage = click(() => {
      setLanguage(otherLanguage(language()));
      this.scene.restart();
    });
    button(this, x2, y, w, h, t('LANGUAGE   {language}', { language: LANGUAGES[language()] }), 'L', switchLanguage);

    // One best score per difficulty.
    const bestLabel = heading(this, right, height * 0.085, '', 20 * k, C.dim, { letterSpacing: 2 }).setOrigin(1, 0);
    const bestValue = heading(this, right, height * 0.085 + 20 * k, '', 46 * k, C.gold).setOrigin(1, 0);
    const showBest = () => {
      const best = readBest(loadDifficulty(), undefined, DEFAULT_MODE);
      bestLabel.setText(best > 0 ? t('BEST SCORE  ·  {level}', { level: t(DIFFICULTIES[loadDifficulty()].label) }) : '');
      bestValue.setText(best > 0 ? num(best) : '');
    };
    showBest();

    let x = left;
    if (!touch) for (const [key, what] of CONTROLS) x += keyHint(this, x, height - 34, t(key), t(what), Math.max(13, Math.round(15 * k))) + 20 * k;

    const kb = this.input.keyboard;
    kb?.on('keydown-ENTER', begin);
    kb?.on('keydown-T', openModes);
    kb?.on('keydown-N', openBiomes);
    kb?.on('keydown-D', nextLevel);
    kb?.on('keydown-G', openGallery);
    kb?.on('keydown-V', toggleView);
    kb?.on('keydown-Q', toggleQuality);
    kb?.on('keydown-B', toggleCrawlers);
    kb?.on('keydown-M', toggleSound);
    kb?.on('keydown-L', switchLanguage);
    this.cameras.main.fadeIn(500, 5, 12, 12);

    // Fetch the 3D view while the player reads the menu, so the first game starts in it.
    if (loadViewMode() === '3d') void loadView3D();
    // The layout is fixed at creation; build it again if the window changes size.
    relayout(this);
    resumeLaunch(this, (text) => play.setLabel(text)); // the window changed while the art was loading
  }
}
