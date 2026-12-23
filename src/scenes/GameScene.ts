import Phaser from 'phaser';
import { CHAPTER_FLOW, COAST, KIWI, KIWI_CALL, WINTER, OBSTACLES, PICKUPS, POWER_WEAPONS, WAVES, WEAPONS, WORLD, type PickupKind, type WeaponStats } from '../config/balance';
import { CHAPTERS, isLastChapter, type ChapterDef } from '../config/chapters';
import { inEllipse, type Ellipse } from '../systems/terrain';
import { TideCycle, waterLine } from '../systems/coast';
import type { EnemyKind } from '../config/balance';
import { isRunState, newRun, nextChapter, type RunState, type WaveCheckpoint } from '../systems/run';
import { drawCards, kiwiMods, upgradeMainWeapon, upgradeMortar, upgradeScatter, type UpgradeId } from '../systems/upgrades';
import type { UpgradeSceneData } from './UpgradeScene';
import type { PrizeData } from './PrizeScene';
import { Pickup } from '../entities/Pickup';
import { PickupDirector, PowerSlot } from '../systems/pickups';
import { pickSpawnPoint } from '../systems/spawnPoint';
import { BoomerangWeapon, HomingWeapon } from '../weapons/PowerWeapons';
import type { SpecialProjectile } from '../weapons/SpecialProjectiles';
import { Kiwi } from '../entities/Kiwi';
import type { Enemy, EnemyHost } from '../entities/Enemy';
import { newKindsInWave } from '../systems/behaviours';
import { Bullet } from '../weapons/Bullet';
import type { Weapon } from '../weapons/Weapon';
import { BulletWeapon } from '../weapons/BulletWeapon';
import { MortarWeapon } from '../weapons/MortarWeapon';
import { SlotBar } from '../ui/SlotBar';
import { weaponIcon } from '../ui/theme';
import { OffscreenArrows } from '../ui/OffscreenArrows';
import { ChargeMeter } from '../systems/abilities';
import { cycleSlot, withinRadius } from '../systems/aiming';
import { Hud } from '../ui/Hud';
import { createRng } from '../systems/rng';
import { aimAngle } from '../systems/movement';
import { Spawner } from '../systems/Spawner';
import { WaveManager, type WaveEvent } from '../systems/waves';
import { Crosshair } from '../ui/Crosshair';
import { DIFFICULTIES, damageTaken, minionCount, type Difficulty } from '../config/difficulty';
import { loadDifficulty } from '../systems/difficulty';
import { recordBest } from '../systems/bestScore';
import type { GameOverData } from './GameOverScene';
import { Effects } from '../ui/Effects';
import { ViewBus } from '../view/ViewBus';
import { WorldHudCameras } from '../view/WorldHudCameras';
import { actorView, enemyView, obstacleType, pickupViews, projectileViews } from '../view/snapshot';
import { idOf } from '../view/ids';
import type { MapDescription, ViewEvent, WorldSnapshot } from '../view/types';
import type { View3D } from '../view3d/View3D';
import { modelSet, setModelSet } from '../view/modelSet';
import { loadView3D, view3dIfLoaded } from '../view3d/loader';
import { FpsMonitor, loadQuality, saveQuality } from '../view/quality';
import { markMet } from '../systems/bestiary';
import { loadViewMode, otherMode, saveViewMode, type ViewMode } from '../view/viewMode';
import { sfx, type SfxName } from '../audio/sfx';

/** Show edge arrows to enemies once this few are left in a wave. */
const STRAGGLER_ARROWS = 3;
/** Canopy fades while something is within this distance of a tree's centre. */
const CANOPY_RADIUS = 44;
/** Textures and mood per map. */
const THEMES = {
  bush: { ground: 'ground', tree: 'tree', log: 'log', logV: 'logV', background: '#12200f', snowfall: false, canopy: true },
  winter: { ground: 'ground-snow', tree: 'tree-snow', log: 'log-snow', logV: 'logV-snow', background: '#c9d6e0', snowfall: true, canopy: true },
  // On the coast the "trees" are boulders: solid all the way, no canopy to walk under.
  coast: { ground: 'ground-sand', tree: 'rock', log: 'drift-log', logV: 'drift-logV', background: '#d9c48f', snowfall: false, canopy: false },
} as const;

/** What the scene needs from whichever boss is out. */
type BossLike = Enemy & { enraged: boolean; onEnrage?: () => void };

/** Firing sound per weapon, by its short name. */
const FIRE_SOUND: Record<string, SfxName> = {
  Fern: 'fern',
  Frost: 'frost',
  Pāua: 'paua',
  Scatter: 'scatter',
  Mortar: 'mortarLaunch',
  Hail: 'frost',
  Boomerang: 'throw',
  Huhu: 'throw',
};

const DEATH_CRY: Partial<Record<EnemyKind, SfxName>> = {
  rat: 'die-rat', stoat: 'die-stoat', cat: 'die-cat', possum: 'die-possum', dog: 'die-dog', hedgehog: 'die-hedgehog',
};
const ROAR: Partial<Record<EnemyKind, SfxName>> = { boar: 'roar-boar', matriarch: 'roar-matriarch', bighog: 'roar-bighog' };
/** Distance the kiwi covers per step. */
const STEP_PX = 58;

export class GameScene extends Phaser.Scene implements EnemyHost {
  private kiwi!: Kiwi;
  private weapons!: Weapon[];
  private slot = 0;
  private slotBar!: SlotBar;
  private arrows!: OffscreenArrows;
  private boss: BossLike | null = null;
  private ice: Ellipse[] = [];
  private tide: TideCycle | null = null;
  private tideGfx: Phaser.GameObjects.Graphics | null = null;
  private tideWarned = false;
  private callMeter!: ChargeMeter;
  private callWasFull = false;
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private spawner!: Spawner;
  private waves!: WaveManager;
  private crosshair!: Crosshair;
  private hud!: Hud;
  /** Visual effects as events, for every view (2D now, 3D next). */
  readonly viewBus = new ViewBus();
  /** World and HUD cameras: hiding the world camera hands the world over to another view. */
  cams!: WorldHudCameras;
  /** The static map, for views that build their own scenery. */
  mapDescription!: MapDescription;
  private rockPools: Ellipse[] = [];
  private removedObstacles = new Set<number>();
  private viewMode: ViewMode = '2d';
  /** The 3D view while it is drawing the world; null in 2D. */
  private v3: View3D | null = null;
  private offView3d: (() => void) | null = null;
  /** Bumped on every view change, so a late-arriving 3D download can tell it's stale. */
  private viewToken = 0;
  private fpsMonitor = new FpsMonitor();
  private showFps = false;
  /** Kinds already recorded as met this run (saves re-checking storage every frame). */
  private metKinds = new Set<string>();
  private crackedObstacles = new Set<number>();
  private specials!: Phaser.Physics.Arcade.Group;
  private pickups: Pickup[] = [];
  private pickupDirector!: PickupDirector;
  private pickupArrows!: OffscreenArrows;
  /** Temporary slot 4 for crate weapons. */
  private power!: PowerSlot<Weapon>;
  private rng: () => number = Math.random;
  private run!: RunState;
  private chapter!: ChapterDef;
  private callChargeMul = 1;
  private portal: Phaser.GameObjects.Image | null = null;
  private portalArrow!: OffscreenArrows;
  private leaving = false;
  private fx!: Effects;
  private trees: Phaser.Physics.Arcade.Image[] = [];
  private score = 0;
  private kills = 0;
  private over = false;
  private lastStep = { x: 0, y: 0 };
  /** EnemyHost: how hard this run is. */
  difficulty: Difficulty = DIFFICULTIES.medium;
  private checkpoint!: WaveCheckpoint;
  /** Game time in ms: advances only while this scene updates, so pausing freezes every timer. */
  private clock = 0;

  constructor() {
    super('Game');
  }

  create(data?: unknown): void {
    // A carried run (next chapter), a fresh run (menu, play again), or the first start (?chapter= may apply).
    this.run = isRunState(data) ? data : newRun(data && (data as { fresh?: boolean }).fresh ? 0 : startChapterFromUrl(), loadDifficulty());
    this.difficulty = DIFFICULTIES[this.run.difficulty];
    this.checkpoint = { wave: this.run.firstWave, score: this.run.score, kills: this.run.kills, callCharge: this.run.callCharge, upgrades: [...this.run.upgrades] };
    this.chapter = CHAPTERS[this.run.chapter];
    this.portal = null;
    this.leaving = false;
    this.score = this.run.score;
    this.kills = this.run.kills;
    this.boss = null;
    this.clock = 0;
    this.over = false;

    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    const theme = THEMES[this.chapter.biome];
    this.viewBus.clear();
    this.removedObstacles = new Set();
    this.crackedObstacles = new Set();
    this.rockPools = [];
    this.cams = new WorldHudCameras(this);
    this.cameras.main.setBackgroundColor(theme.background);
    this.cameras.main.on(Phaser.Cameras.Scene2D.Events.SHAKE_START, (_c: unknown, _e: unknown, ms: number, intensity: number) =>
      this.viewBus.emit({ type: 'shake', ms, intensity: typeof intensity === 'number' ? intensity : 0.01 }),
    );
    this.add.tileSprite(0, 0, WORLD.width, WORLD.height, theme.ground).setOrigin(0, 0);

    const spawn = { x: WORLD.width / 2, y: WORLD.height / 2 };
    this.obstacles = this.physics.add.staticGroup();
    this.trees = [];
    this.ice = [];
    this.placeObstacles(spawn, this.chapter.mapSeed);
    if (this.chapter.biome === 'winter') this.placeWinter(spawn, this.chapter.mapSeed + 1);
    this.tide = null;
    this.tideGfx = null;
    if (this.chapter.biome === 'coast') this.placeCoast(this.chapter.mapSeed + 1);
    this.mapDescription = this.describeMap();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setViewMode('2d', false));

    const kb = this.input.keyboard!;
    const mods = kiwiMods(KIWI.maxHealth, this.run.upgrades);
    this.kiwi = new Kiwi(
      this,
      spawn.x,
      spawn.y,
      {
        up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      },
      mods.maxHealth,
      mods.dashCharges,
    );
    if (this.run.health !== null) this.kiwi.health.current = Math.min(this.run.health, this.kiwi.health.max);
    this.callChargeMul = mods.callChargeMul;

    this.bullets = this.physics.add.group({ classType: Bullet, maxSize: 200, runChildUpdate: false });
    this.specials = this.physics.add.group({ runChildUpdate: false });
    this.weapons = this.buildLoadout();
    this.slot = 0;
    this.power = new PowerSlot<Weapon>(this.weapons.length);
    this.rng = createRng(Date.now() ^ 0x5eed);
    this.pickups = [];
    const gap = this.difficulty.pickupGap;
    this.pickupDirector = new PickupDirector({ ...PICKUPS, firstDelayMs: PICKUPS.firstDelayMs * gap, spawnMinMs: PICKUPS.spawnMinMs * gap, spawnMaxMs: PICKUPS.spawnMaxMs * gap }, this.rng);

    this.enemyShots = this.physics.add.group({ classType: Bullet, maxSize: 60, runChildUpdate: false });
    this.enemies = this.physics.add.group({ runChildUpdate: false });
    this.spawner = new Spawner(this, this.enemies, this.obstacles, createRng(Date.now()), () => this.now);
    this.spawner.mix = this.chapter.mix;
    this.waves = new WaveManager({
      spawnPack: (size, spec) => this.spawner.spawnPack(size, spec, this.kiwi),
      spawnBoss: (spec) => {
        const boss = this.spawner.spawnBoss(spec, this.kiwi, this.chapter.boss, this.difficulty.speed) as BossLike | null;
        if (!boss) return 0;
        this.boss = boss;
        boss.onEnrage = () => {
          this.hud.announce(`The ${boss.stats.name} is enraged!`, 'Faster attacks. Keep moving!', 1600);
          const roar = ROAR[boss.kind];
          if (roar) sfx.play(roar, boss, 1.3);
        };
        return 1;
      },
      aliveCount: () => this.enemies.countActive(true),
    }, WAVES, this.difficulty);

    this.physics.add.collider(this.kiwi, this.obstacles);
    this.physics.add.collider(this.enemies, this.obstacles, (e, o) => (e as Enemy).onHitObstacle(this.now, o as Phaser.Physics.Arcade.Image));
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.collider(this.bullets, this.obstacles, (b, o) => this.onShotHitsObstacle(b as Bullet, o as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.bullets, this.enemies, (b, e) => this.onBulletHitsEnemy(b as Bullet, e as Enemy));
    this.physics.add.overlap(this.specials, this.enemies, (p, e) => this.onSpecialHitsEnemy(p as SpecialProjectile, e as Enemy));
    this.physics.add.overlap(this.kiwi, this.enemies, (_k, e) => this.onEnemyTouchesKiwi(e as Enemy));
    this.physics.add.collider(this.enemyShots, this.obstacles, (b, o) => this.onShotHitsObstacle(b as Bullet, o as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.kiwi, this.enemyShots, (_k, s) => this.onShotHitsKiwi(s as Bullet));

    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.startFollow(this.kiwi, true, 0.12, 0.12);

    this.input.setDefaultCursor('none');
    this.crosshair = new Crosshair(this);
    this.input.mouse?.disableContextMenu();

    this.hud = new Hud(this);
    this.fx = new Effects(this, this.viewBus);
    this.callMeter = new ChargeMeter(KIWI_CALL.maxCharge);
    this.callMeter.add(this.run.callCharge);
    this.callWasFull = this.callMeter.isFull;
    this.slotBar = new SlotBar(this, [
      ...this.weapons.map((_, i) => ({
        key: `${i + 1}`,
        label: () => this.weapons[i].stats.short,
        icon: () => weaponIcon(this.weapons[i].stats.short),
        progress: (now: number) => this.weapons[i].cooldown.progress(now),
        isActive: () => this.slot === i,
      })),
      {
        key: '4',
        label: () => this.power.item?.stats.short ?? '',
        icon: () => weaponIcon(this.power.item?.stats.short),
        visible: () => !!this.power.item,
        progress: (now: number) => this.power.remaining(now) / PICKUPS.crateDurationMs,
        isActive: () => this.slot === this.power.index,
        color: 0xffb43a,
      },
      {
        key: 'SPACE',
        label: () => (this.kiwi.dash.charges.max > 1 ? `Dodge ×${this.kiwi.dash.charges.available(this.now)}` : 'Dodge'),
        icon: () => 'icon-dodge',
        progress: (now: number) => this.kiwi.dash.charges.progress(now),
        gapBefore: 24,
      },
      { key: 'E', label: 'Kiwi Call', icon: () => 'icon-call', progress: () => this.callMeter.fraction, readyColor: 0xffc04a },
    ]);
    this.arrows = new OffscreenArrows(this, STRAGGLER_ARROWS);
    this.pickupArrows = new OffscreenArrows(this, PICKUPS.maxOnMap, 'arrow-pickup');
    this.portalArrow = new OffscreenArrows(this, 1, 'arrow-portal');
    this.pickupDirector.start(this.now);
    this.bindWeaponKeys();
    this.bindAbilityKeys();
    this.bindSystemKeys();
    this.setViewMode(loadViewMode(), false);
    this.waves.start(this.now, this.run.firstWave);
    sfx.setBiome(this.chapter.biome);
    sfx.hush(false);
    const pause = () => sfx.hush(true);
    const resume = () => sfx.hush(false);
    this.events.on(Phaser.Scenes.Events.PAUSE, pause).on(Phaser.Scenes.Events.RESUME, resume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.PAUSE, pause).off(Phaser.Scenes.Events.RESUME, resume));
    if (this.run.chapter === 0) this.hud.announce('Defend the bush!', 'Rats incoming');
    else {
      this.hud.announce(this.chapter.name, this.chapter.subtitle, 2600);
      const prev = CHAPTERS[this.run.chapter - 1];
      if (prev.mainWeapon !== this.chapter.mainWeapon) {
        this.time.delayedCall(3200, () => this.hud.announce(`New main weapon: ${this.chapter.mainWeapon.name}`, this.chapter.mainWeaponHint, 2400));
      }
    }
    if (theme.snowfall) this.startSnowfall();
    if (this.chapter.biome === 'coast') {
      this.tide = new TideCycle(COAST);
      this.tide.begin(this.now);
      this.tideWarned = false;
    }
    this.cams.fadeIn(400);
  }

  update(_time: number, delta: number): void {
    if (this.over) return;
    this.clock += delta;
    const time = this.clock;

    const pointer = this.input.activePointer;
    // Pointer world position must be recomputed each frame, since the camera moves.
    // In 3D, aim where the mouse ray meets the ground; in 2D, through the 2D camera.
    const aim3 = this.v3?.screenToWorld(pointer.x, pointer.y);
    const aim = aim3 ? new Phaser.Math.Vector2(aim3.x, aim3.y) : (pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2);
    this.crosshair.setPosition(pointer, aim);

    const onIce = this.ice.some((e) => inEllipse(this.kiwi, e));
    const line = this.updateTide(time);
    this.kiwi.updateControl(aim.x, aim.y, time, onIce ? WINTER.iceGrip : null, delta, this.kiwi.y > line ? COAST.waterSpeedMul : 1);

    if (pointer.leftButtonDown()) {
      const muzzle = this.kiwi.muzzle();
      if (this.weapon.tryFire(time, muzzle, aimAngle(muzzle, aim), aim)) sfx.play(FIRE_SOUND[this.weapon.stats.short] ?? 'fern', this.kiwi, this.weapon.stats.short === 'Hail' ? 0.55 : 1);
    }

    for (const ev of this.waves.update(time)) this.onWaveEvent(ev);
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      if (!this.metKinds.has(e.kind)) {
        this.metKinds.add(e.kind);
        markMet(e.kind); // for the gallery
      }
      e.terrainMul = e.y > line ? COAST.waterSpeedMul : 1;
      e.tick(this.kiwi, time);
    }

    this.hud.update(this.kiwi, this.weapon, this.waves, this.score, time);
    this.slotBar.update(time);
    if (this.boss && !this.boss.active) this.boss = null;
    this.hud.updateBoss(this.boss);
    // Point at the last few enemies of a wave, so nobody hunts for a straggler.
    const stragglers =
      this.waves.state === 'active' && this.waves.remaining <= STRAGGLER_ARROWS
        ? (this.enemies.getChildren() as Enemy[]).filter((e) => e.active)
        : [];
    const project = this.v3 ? (x: number, y: number) => this.v3!.worldToScreen(x, y) : undefined;
    this.arrows.update(stragglers, time, project);
    this.fadeCanopies();
    this.footsteps(line);
    this.updatePickups(time);
    this.updatePortal(time);
    if (this.v3) {
      this.v3.render(this.snapshot());
      // Too slow on High for 5 s: drop to Low and say so.
      // rawDelta: the real time between frames. Phaser's `delta` is smoothed and capped at 16.7 ms
      // (on a slow machine the game runs in slow motion rather than skipping), so it always reads 60 fps.
      this.fpsMonitor.push(this.game.loop.rawDelta);
      this.v3.adaptResolution(this.game.loop.rawDelta);
      if (this.fpsMonitor.tooSlow && loadQuality() === 'high') {
        saveQuality('low');
        this.v3.setQuality('low');
        this.fpsMonitor.reset();
        this.hud.announce('3D set to Low quality', 'For smoother play. Change it in the menu.', 2200);
      }
    }
    if (!this.v3) this.fpsMonitor.push(this.game.loop.rawDelta); // keep the readout honest in 2D too
    if (this.showFps) this.hud.setFps(`${Math.round(this.fpsMonitor.fps)} fps · ${this.v3 ? `3D ${loadQuality()}` : '2D'}`);
    if (this.callMeter.isFull && !this.callWasFull) {
      this.floatText(this.kiwi.x, this.kiwi.y - 40, 'Kiwi Call ready!', '#ffd23f');
      sfx.play('callReady');
    }
    this.callWasFull = this.callMeter.isFull;
  }

  /**
   * Switches between the 2D view (Phaser draws the world) and the 3D view (Three.js draws it from
   * snapshots and events; Phaser keeps the HUD and all game logic). The 3D code downloads the first
   * time it's needed; until then (or without WebGL) the game stays 2D.
   */
  private setViewMode(mode: ViewMode, save: boolean): ViewMode {
    const token = ++this.viewToken;
    this.detachView3D();
    this.viewMode = mode;
    if (save) saveViewMode(mode);
    if (mode === '2d') return mode;
    const ready = view3dIfLoaded();
    if (ready) this.attachView3D(ready);
    else {
      void loadView3D().then((v3) => {
        if (token !== this.viewToken || !this.sys.isActive()) return; // switched away, or a new scene
        if (v3) this.attachView3D(v3);
        else {
          this.viewMode = '2d';
          this.floatText(this.kiwi.x, this.kiwi.y - 40, '3D not available here', '#ffffff');
        }
      });
    }
    return mode;
  }

  private attachView3D(v3: View3D): void {
    v3.setQuality(loadQuality());
    v3.setMap(this.mapDescription);
    this.offView3d = this.viewBus.on((e) => v3.onEvent(e));
    v3.show();
    v3.render(this.snapshot());
    this.v3 = v3;
    this.cams.setWorldVisible(false);
    this.fpsMonitor.reset();
  }

  private detachView3D(): void {
    this.offView3d?.();
    this.offView3d = null;
    view3dIfLoaded()?.hide();
    this.v3 = null;
    this.cams.setWorldVisible(true);
  }

  /** Current game time (see clock). */
  get now(): number {
    return this.clock;
  }

  private get weapon(): Weapon {
    return this.slot === this.power.index ? (this.power.item ?? this.weapons[0]) : this.weapons[this.slot];
  }

  private get slotCount(): number {
    return this.weapons.length + (this.power.item ? 1 : 0);
  }

  /** Slot 1 is the chapter's main weapon; upgrades are applied to all three. */
  private buildLoadout(): Weapon[] {
    const owned = this.run.upgrades;
    return [
      this.makeWeapon(upgradeMainWeapon(this.chapter.mainWeapon, owned)),
      this.makeWeapon(upgradeScatter(WEAPONS.kauriScatter, owned)),
      this.makeWeapon(upgradeMortar(WEAPONS.moaMortar, owned)),
    ];
  }

  /** After a boss: upgrade cards then the portal, or the prize screen after the last chapter. */
  private chapterComplete(): void {
    if (this.over) return;
    if (isLastChapter(this.run.chapter)) return this.victory();
    const cards = drawCards(this.run.upgrades, this.rng);
    if (cards.length === 0) return this.openPortal();
    const data: UpgradeSceneData = {
      cards,
      owned: [...this.run.upgrades],
      mainIcon: weaponIcon(this.weapons[0].stats.short),
      onPick: (id) => {
        this.applyUpgrade(id);
        this.scene.resume();
        this.input.setDefaultCursor('none');
        this.openPortal();
      },
    };
    this.scene.pause();
    this.scene.launch('Upgrade', data);
  }

  private applyUpgrade(id: UpgradeId): void {
    this.run.upgrades.push(id);
    const mods = kiwiMods(KIWI.maxHealth, this.run.upgrades);
    this.kiwi.health.setMax(mods.maxHealth);
    this.kiwi.dash.charges.max = mods.dashCharges;
    this.callChargeMul = mods.callChargeMul;
    this.weapons = this.buildLoadout();
  }

  /** Opens the way to the next map near the top edge, in the first clear spot. */
  private openPortal(): void {
    const next = CHAPTERS[this.run.chapter + 1];
    let spot = { x: WORLD.width / 2, y: 140 };
    search: for (let y = 140; y < WORLD.height / 2; y += 40) {
      for (let dx = 0; dx < WORLD.width / 2 - 100; dx += 60) {
        for (const x of [WORLD.width / 2 + dx, WORLD.width / 2 - dx]) {
          if (this.spawner.isClear(x, y, 10)) {
            spot = { x, y };
            break search;
          }
        }
      }
    }
    const glow = this.add.circle(spot.x, spot.y, 60, 0x7a4cff, 0.25).setDepth(4);
    this.tweens.add({ targets: glow, scale: 1.25, alpha: 0.1, yoyo: true, repeat: -1, duration: 900 });
    const portal = this.add.image(spot.x, spot.y, 'portal').setDepth(5).setScale(0);
    this.tweens.add({ targets: portal, scale: 1, duration: 600, ease: 'Back.Out' });
    this.tweens.add({ targets: portal, angle: 360, repeat: -1, duration: 2400 });
    this.add
      .text(spot.x, spot.y - 70, `To ${next.name}`, { fontFamily: 'sans-serif', fontSize: '18px', color: '#e8fbff', stroke: '#0b1a08', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(40);
    this.portal = portal;
    sfx.play('portalOpen');
    this.hud.announce('Portal open!', `Walk into it to travel to ${next.name}`, 2600);
  }

  private updatePortal(now: number): void {
    this.portalArrow.update(this.portal ? [this.portal] : [], now, this.v3 ? (x, y) => this.v3!.worldToScreen(x, y) : undefined);
    if (!this.portal || this.leaving) return;
    if (Phaser.Math.Distance.Between(this.portal.x, this.portal.y, this.kiwi.x, this.kiwi.y) > CHAPTER_FLOW.portalRadius + KIWI.radius) return;
    // Travel: fade out, then restart this scene as the next chapter with everything carried over.
    this.leaving = true;
    sfx.play('portalEnter');
    this.kiwi.setVelocity(0, 0);
    this.tweens.add({ targets: this.kiwi, scale: 0, angle: 540, duration: CHAPTER_FLOW.travelFadeMs });
    const carried = nextChapter(this.run, {
      score: this.score,
      kills: this.kills,
      health: this.kiwi.health.current,
      callCharge: this.callMeter.value,
    });
    this.cams.fadeOut(CHAPTER_FLOW.travelFadeMs, () => this.scene.restart(carried));
  }

  private victory(): void {
    this.over = true;
    sfx.hush(true);
    this.physics.pause();
    this.crosshair.setVisible(false);
    const data: PrizeData = {
      score: this.score,
      kills: this.kills,
      wave: this.waves.wave,
      upgrades: this.run.upgrades.length,
      difficulty: this.difficulty.label,
      ...recordBest(this.score, undefined, this.run.difficulty),
    };
    this.scene.launch('Prize', data);
  }

  private makeWeapon(stats: WeaponStats): Weapon {
    switch (stats.kind) {
      case 'bullet':
        return new BulletWeapon(stats, this.bullets);
      case 'mortar':
        return new MortarWeapon(
          stats,
          this,
          (x, y, r, dmg) => this.onBlast(x, y, r, dmg),
          (from, to, ms) => this.viewBus.emit({ type: 'lob', fromX: from.x, fromY: from.y, toX: to.x, toY: to.y, ms, blastRadius: stats.blastRadius }),
        );
      case 'boomerang':
        return new BoomerangWeapon(stats, this, this.specials, this.kiwi);
      case 'homing':
        return new HomingWeapon(stats, this, this.specials, (x, y, r) => this.nearestEnemy(x, y, r));
    }
  }

  private nearestEnemy(x: number, y: number, range: number): Enemy | null {
    let best: Enemy | null = null;
    let bd = range;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active || e.untargetable) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** Spawns, expires and collects collectibles; runs the crate-weapon timer. */
  private updatePickups(now: number): void {
    const kind = this.pickupDirector.update(now, this.pickups.length, this.kiwi.health.fraction);
    if (kind) this.spawnPickup(kind, now);
    this.pickups = this.pickups.filter((p) => p.tick(now));
    for (const p of [...this.pickups]) {
      if (Phaser.Math.Distance.Between(p.x, p.y, this.kiwi.x, this.kiwi.y) <= PICKUPS.radius + KIWI.radius) this.collect(p, now);
    }
    this.pickupArrows.update(this.pickups, now, this.v3 ? (x, y) => this.v3!.worldToScreen(x, y) : undefined);

    const { slot, expired } = this.power.update(now, this.slot);
    this.slot = slot;
    if (expired) {
      sfx.play('powerDown');
      this.floatText(this.kiwi.x, this.kiwi.y - 40, `${expired.stats.name} ran out`, '#ffb43a');
    }
  }

  private spawnPickup(kind: PickupKind, now: number): void {
    const p = pickSpawnPoint(
      this.rng,
      { width: WORLD.width, height: WORLD.height, margin: 60 },
      this.kiwi,
      PICKUPS.minDistanceFromKiwi,
      (pt) =>
        Phaser.Math.Distance.Between(pt.x, pt.y, this.kiwi.x, this.kiwi.y) <= PICKUPS.maxDistanceFromKiwi &&
        this.spawner.isClear(pt.x, pt.y, -20),
      60,
    );
    if (p) this.pickups.push(new Pickup(this, p.x, p.y, kind, now));
  }

  private collect(p: Pickup, now: number): void {
    const { x, y } = p;
    this.pickups = this.pickups.filter((q) => q !== p);
    p.destroy();
    this.fx.hit(x, y, 0xffe27a);
    switch (p.kind) {
      case 'honey':
        this.kiwi.health.heal(PICKUPS.honeyHeal);
        this.floatText(x, y - 30, `+${PICKUPS.honeyHeal} health`, '#9dff7a');
        sfx.play('pickup');
        break;
      case 'feather':
        this.callMeter.add(this.callMeter.max * PICKUPS.featherCharge);
        this.floatText(x, y - 30, '+Kiwi Call charge', '#ffd23f');
        sfx.play('pickup');
        break;
      case 'crate': {
        const all = Object.values(POWER_WEAPONS) as WeaponStats[];
        const stats = all[Math.floor(this.rng() * all.length)];
        this.slot = this.power.grant(this.makeWeapon(stats), now, PICKUPS.crateDurationMs, this.slot);
        this.floatText(x, y - 30, `${stats.name}! ${PICKUPS.crateDurationMs / 1000} s`, '#ffb43a', 22);
        sfx.play('powerUp');
        break;
      }
    }
  }

  private bindWeaponKeys(): void {
    const kb = this.input.keyboard!;
    const keys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const;
    this.weapons.forEach((_, i) => kb.on(`keydown-${keys[i]}`, () => (this.slot = i)));
    kb.on(`keydown-${keys[this.power.index]}`, () => {
      if (this.power.item) this.slot = this.power.index;
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      this.slot = cycleSlot(this.slot, dy, this.slotCount);
    });
  }

  private bindAbilityKeys(): void {
    const kb = this.input.keyboard!;
    kb.on('keydown-SPACE', () => {
      if (!this.over && this.kiwi.tryDodge(this.now)) sfx.play('dash', this.kiwi);
    });
    kb.on('keydown-E', () => this.useKiwiCall());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => p.rightButtonDown() && this.useKiwiCall());
  }

  /** Pause, mute, and unlocking audio on the first input (browsers require a gesture). */
  private bindSystemKeys(): void {
    const kb = this.input.keyboard!;
    const unlock = () => sfx.unlock();
    this.input.on('pointerdown', unlock);
    kb.on('keydown', unlock);
    kb.on('keydown-ESC', () => this.pauseGame());
    kb.on('keydown-P', () => this.pauseGame());
    kb.on('keydown-M', () => this.floatText(this.kiwi.x, this.kiwi.y - 40, sfx.toggleMute() ? 'Sound off' : 'Sound on', '#ffffff'));
    kb.on('keydown-F', () => {
      this.showFps = !this.showFps;
      this.hud.setFps(this.showFps ? '…' : '');
    });
    kb.on('keydown-V', () => {
      if (this.over) return;
      const mode = this.setViewMode(otherMode(this.viewMode), true);
      this.floatText(this.kiwi.x, this.kiwi.y - 40, mode === '3d' ? '3D view' : '2D view', '#ffffff');
    });
    // On trial: the new kiwi and cat, switched while playing (3D only).
    kb.on('keydown-N', () => {
      if (this.over || this.viewMode !== '3d') return;
      const set = modelSet() === 'new' ? 'old' : 'new';
      setModelSet(set);
      this.floatText(this.kiwi.x, this.kiwi.y - 40, set === 'new' ? 'New models' : 'Old models', '#ffffff');
    });
    // Pause when the window loses focus, so tabbing away never costs a run.
    const onBlur = () => this.pauseGame();
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, onBlur));
  }

  private pauseGame(): void {
    if (this.over || !this.scene.isActive()) return;
    this.scene.pause();
    this.scene.launch('Pause');
  }

  /** A step for every stretch walked; none while dashing or sliding. */
  private footsteps(waterLine: number): void {
    const { x, y } = this.kiwi;
    sfx.listen(x, y);
    const walked = Math.hypot(x - this.lastStep.x, y - this.lastStep.y);
    if (walked < STEP_PX) return;
    this.lastStep = { x, y };
    if (this.kiwi.dash.isActive(this.now) || walked > STEP_PX * 3) return;
    sfx.play(`step-${this.chapter.biome}`, this.kiwi, y > waterLine ? 2 : 1);
  }

  /** Tree canopies turn see-through while the kiwi or an enemy is underneath. */
  private fadeCanopies(): void {
    const movers: { x: number; y: number }[] = [this.kiwi, ...(this.enemies.getChildren() as Enemy[]).filter((e) => e.active)];
    for (const tree of this.trees) {
      const under = movers.some((m) => Math.abs(m.x - tree.x) < CANOPY_RADIUS && Math.abs(m.y - tree.y) < CANOPY_RADIUS && Math.hypot(m.x - tree.x, m.y - tree.y) < CANOPY_RADIUS);
      const target = under ? 0.35 : 1;
      tree.setAlpha(tree.alpha + (target - tree.alpha) * 0.25);
    }
  }

  /** Damages the kiwi, with feedback when it actually hurt. Ends the run if it died. */
  private hurtKiwi(damage: number): void {
    const before = this.kiwi.health.current;
    const died = this.kiwi.takeHit(damageTaken(damage, this.difficulty), this.now);
    if (this.kiwi.health.current < before) {
      sfx.play('kiwiHurt', this.kiwi);
      this.fx.kiwiHurt();
    }
    if (died) this.gameOver();
  }

  /** Shockwave: damages, shoves and dazes everything nearby, and clears incoming pebbles. */
  private useKiwiCall(): void {
    if (this.over || !this.callMeter.consume()) return;
    const now = this.now;
    const { x, y } = this.kiwi;
    const { radius, damage, knockback, minKnockbackTaken, stunMs, invulnerableMs } = KIWI_CALL;

    this.kiwi.grantInvulnerability(invulnerableMs, now);
    const active = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active);
    for (const i of withinRadius(active, { x, y }, radius)) {
      const e = active[i];
      this.damageEnemy(e, damage, false);
      if (!e.active) continue;
      e.knock(Phaser.Math.Angle.Between(x, y, e.x, e.y), knockback, 0, now, minKnockbackTaken);
      e.daze(stunMs, now);
    }
    for (const shot of this.enemyShots.getChildren() as Bullet[]) {
      if (shot.active && Phaser.Math.Distance.Between(x, y, shot.x, shot.y) <= radius) shot.kill();
    }

    // Visuals: two rings and a shout.
    for (const [delay, color] of [[0, 0xffd23f], [90, 0xffffff]] as const) {
      const ring = this.add.circle(x, y, 20).setStrokeStyle(6, color, 0.9).setDepth(30);
      this.tweens.add({
        targets: ring,
        radius,
        alpha: 0,
        delay,
        duration: 380,
        ease: 'Cubic.Out',
        onComplete: () => ring.destroy(),
      });
    }
    this.cameras.main.shake(180, 0.01);
    this.viewBus.emit({ type: 'shockwave', x, y, radius });
    this.floatText(x, y - 40, 'KIWI CALL!', '#ffd23f', 26);
    sfx.play('kiwiCall');
  }

  private floatText(x: number, y: number, text: string, color: string, size = 18): void {
    this.viewBus.emit({ type: 'floatText', x, y, text, color, size });
    const t = this.add
      .text(x, y, text, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, stroke: '#0b1a08', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1100, ease: 'Cubic.Out', onComplete: () => t.destroy() });
  }

  /** Mortar landing: damage every active enemy in the blast. */
  private onBlast(x: number, y: number, radius: number, damage: number): void {
    if (this.over) return;
    sfx.play('boom', { x, y });
    this.fx.blast(x, y, radius);
    const active = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.untargetable);
    for (const i of withinRadius(active, { x, y }, radius)) this.damageEnemy(active[i], damage);
    this.damageDriftsNear(x, y, radius, damage);
  }

  /** Applies damage; damage actually dealt (not overkill) charges the Kiwi Call. */
  private damageEnemy(enemy: Enemy, damage: number, charges = true, fromAngle?: number): void {
    if (!enemy.active) return;
    const { x, y, kind } = enemy;
    const before = enemy.health.current;
    const died = enemy.takeHit(damage, this.now, fromAngle);
    // Charge from what was really dealt (no overkill, no blocked damage).
    if (charges) this.callMeter.add((before - (died ? 0 : enemy.health.current)) * KIWI_CALL.chargePerDamage * this.callChargeMul);
    if (died) {
      this.kills++;
      this.score += enemy.stats.score;
      this.fx.death(x, y, kind);
      if (enemy === this.boss) {
        sfx.play('bossDie');
        this.hud.announce(`${enemy.stats.name} defeated!`, `+${enemy.stats.score}`, 2000);
      } else {
        const cry = DEATH_CRY[kind];
        if (cry) sfx.play(cry, { x, y });
      }
    } else {
      sfx.play('hit', { x, y });
    }
  }

  private onWaveEvent(ev: WaveEvent): void {
    if (ev.type === 'waveStarted') {
      this.checkpoint = { wave: ev.wave, score: this.score, kills: this.kills, callCharge: this.callMeter.value, upgrades: [...this.run.upgrades] };
      const spec = this.waves.spec!;
      const fresh = newKindsInWave(ev.wave, this.chapter.mix).filter((m) => m.hint);
      sfx.play(spec.boss ? 'bossIntro' : 'waveStart');
      if (spec.boss)
        this.hud.announce(`Wave ${ev.wave}: BOSS`, this.chapter.bossHint, 3200, this.chapter.boss);
      else if (fresh.length) this.hud.announce(`Wave ${ev.wave}: new predator!`, fresh.map((m) => m.hint).join('  '), 2600, fresh[0].kind);
      else this.hud.announce(`Wave ${ev.wave}`, `${spec.count} predators`);
    } else {
      const bonus = WAVES.clearBonusPerWave * ev.wave;
      this.score += bonus;
      this.kiwi.health.heal(this.difficulty.healOnClear);
      sfx.play('waveClear');
      if (this.waves.spec?.boss) {
        this.waves.halt(); // no next wave: upgrade cards and the portal come first
        this.time.delayedCall(CHAPTER_FLOW.afterBossMs, () => this.chapterComplete());
      }
      this.hud.announce('Wave cleared!', `+${bonus} bonus · +${this.difficulty.healOnClear} health`, 1800);
    }
  }

  private onBulletHitsEnemy(bullet: Bullet, enemy: Enemy): void {
    if (!bullet.active || !enemy.active || enemy.untargetable || bullet.hits.has(enemy)) return;
    bullet.hits.add(enemy);
    const { damage, knockback, stunMs, rotation, slowMul, slowMs } = bullet;
    if (slowMs > 0) enemy.chill(slowMul, slowMs, this.now);
    if (bullet.pierceLeft > 0) bullet.pierceLeft--; // Piercing Shot: keeps flying
    else bullet.kill();
    this.fx.hit(bullet.x, bullet.y);
    this.damageEnemy(enemy, damage, true, rotation);
    if (knockback > 0) enemy.knock(rotation, knockback, stunMs, this.now);
  }

  private onSpecialHitsEnemy(proj: SpecialProjectile, enemy: Enemy): void {
    if (!proj.active || !enemy.active || enemy.untargetable || !proj.canHit(enemy)) return;
    this.fx.hit(proj.x, proj.y, 0xe8ffb0);
    this.damageEnemy(enemy, proj.damage);
    if (proj.onHit(enemy)) proj.destroy();
  }

  private onEnemyTouchesKiwi(enemy: Enemy): void {
    if (this.over || !enemy.active || enemy.untargetable) return;
    const now = this.now;
    if (!enemy.contact.tryUse(now)) return;
    const damage = enemy.contactDamage;
    if (damage > 0) this.hurtKiwi(damage); // e.g. a rolling hedgehog that already hit this roll
  }

  private onShotHitsKiwi(shot: Bullet): void {
    if (this.over || !shot.active) return;
    const damage = shot.damage;
    shot.kill();
    this.hurtKiwi(damage);
  }

  /** EnemyHost: the boar's ground-pound. Dodging (dash) avoids it like any other hit. */
  bossStomp(x: number, y: number, radius: number, damage: number): void {
    if (this.over) return;
    const ring = this.add.circle(x, y, radius * 0.4, 0xe0583a, 0.5).setDepth(25);
    this.tweens.add({ targets: ring, scale: 1 / 0.4, alpha: 0, duration: 300, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
    this.cameras.main.shake(200, 0.012);
    sfx.play(this.chapter.biome === 'winter' ? 'erupt' : 'stomp', { x, y });
    this.fx.blast(x, y, radius, false);
    if (Phaser.Math.Distance.Between(x, y, this.kiwi.x, this.kiwi.y) <= radius + KIWI.radius) this.hurtKiwi(damage);
  }

  /** EnemyHost: a boss calls in minions. */
  bossSummon(x: number, y: number, count: number, kind: EnemyKind = 'rat'): number {
    if (this.over || !this.waves.spec) return 0;
    this.floatText(x, y - 50, 'SQUEAL!', '#ffd9c9', 22);
    const roar = this.boss ? ROAR[this.boss.kind] : undefined;
    if (roar) sfx.play(roar, { x, y });
    return this.spawner.spawnAround(kind, { x, y }, minionCount(count, this.difficulty), this.waves.spec);
  }

  /** EnemyHost */
  playAt(name: SfxName, x: number, y: number, gain = 1): void {
    sfx.play(name, { x, y }, gain);
  }

  /** EnemyHost: visual effects raised by enemies (warning rings). */
  emitView(e: ViewEvent): void {
    this.viewBus.emit(e);
  }

  /** Everything a view needs to draw this frame, as plain data. */
  snapshot(): WorldSnapshot {
    const view = this.cameras.main.worldView;
    return {
      time: this.now,
      kiwi: actorView(this.kiwi),
      enemies: (this.enemies.getChildren() as Enemy[]).filter((e) => e.active).map((e) => enemyView(e, e.status, e === this.boss)),
      projectiles: [
        ...projectileViews(this.bullets.getChildren() as Bullet[], false),
        ...projectileViews(this.specials.getChildren() as Phaser.Physics.Arcade.Image[], false),
        ...projectileViews(this.enemyShots.getChildren() as Bullet[], true),
      ],
      pickups: pickupViews(this.pickups),
      portal: this.portal ? { x: this.portal.x, y: this.portal.y } : null,
      removedObstacles: [...this.removedObstacles],
      crackedObstacles: [...this.crackedObstacles],
      tideLevel: this.tide ? this.tide.level(this.now) : null,
      camera: { x: view.centerX, y: view.centerY },
      aim: { x: this.crosshair.x, y: this.crosshair.y },
    };
  }

  /** The static map as plain data (built once per chapter, after the obstacles are placed). */
  private describeMap(): MapDescription {
    return {
      biome: this.chapter.biome,
      width: WORLD.width,
      height: WORLD.height,
      obstacles: (this.obstacles.getChildren() as Phaser.Physics.Arcade.Image[]).map((o) => ({
        id: idOf(o),
        type: obstacleType(o.texture.key),
        x: o.x,
        y: o.y,
        w: o.width,
        h: o.height,
      })),
      ice: [...this.ice],
      rockPools: [...this.rockPools],
      floodDepth: this.chapter.biome === 'coast' ? COAST.floodDepth : 0,
    };
  }

  ratsAlive(kind: EnemyKind = 'rat'): number {
    return (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && e.kind === kind).length;
  }

  /** Shots stop at obstacles (Pāua Discs ricochet first); snowdrifts take the damage and break. */
  private onShotHitsObstacle(shot: Bullet, obstacle: Phaser.Physics.Arcade.Image): void {
    if (!shot.active) return;
    const damage = shot.damage;
    if (obstacle.getData('hp') !== undefined) this.damageDrift(obstacle, damage);
    if (shot.bouncesLeft > 0) {
      shot.bouncesLeft--; // physics already reflected it
      shot.hits.clear(); // a ricochet may hit the same enemy again
      this.fx.hit(shot.x, shot.y, 0x9fe8ff);
      return;
    }
    shot.kill();
  }

  /** EnemyHost: spines took most of a hit. */
  blocked(x: number, y: number): void {
    this.fx.hit(x, y, 0xbbbbbb);
    sfx.play('tink', { x, y });
  }

  /** Coast: boulders, driftwood, rock pools and the tide. */
  private placeCoast(seed: number): void {
    const rng = createRng(seed);
    const g = this.add.graphics().setDepth(1);
    for (let i = 0; i < COAST.rockPools; i++) {
      const x = 150 + rng() * (WORLD.width - 300);
      const y = 150 + rng() * (WORLD.height - 700);
      const rx = 40 + rng() * 40;
      this.rockPools.push({ x, y, rx, ry: rx * 0.6 });
      g.fillStyle(0x8a857c, 0.6).fillEllipse(x, y, rx * 2 + 12, rx * 1.2 + 12);
      g.fillStyle(0x2f7f9b, 0.85).fillEllipse(x, y, rx * 2, rx * 1.2);
      g.fillStyle(0x9fe8ff, 0.5).fillEllipse(x - rx * 0.3, y - rx * 0.2, rx * 0.6, rx * 0.25);
    }
    // Wet sand along the waterline at low tide.
    g.fillStyle(0xc7b27a, 1).fillRect(0, WORLD.height - 50, WORLD.width, 50);
    this.tideGfx = this.add.graphics().setDepth(3);
  }

  /** Draws the water and announces the tide. Returns the y of the waterline (below the world when out). */
  private updateTide(now: number): number {
    if (!this.tide || !this.tideGfx) return Infinity;
    const state = this.tide.state(now);
    if (state === 'warning' && !this.tideWarned) {
      this.tideWarned = true;
      sfx.play('tide');
      this.hud.announce('The tide is coming in!', 'Get up the beach: the water slows everyone', 2400);
    }
    if (state !== 'warning') this.tideWarned = false;
    const level = this.tide.level(now);
    const line = waterLine(WORLD.height, COAST.floodDepth, level);
    const g = this.tideGfx;
    g.clear();
    if (level > 0) {
      g.fillStyle(0x2f8fb3, 0.45).fillRect(0, line, WORLD.width, WORLD.height - line);
      g.fillStyle(0xffffff, 0.7);
      for (let x = 0; x < WORLD.width; x += 40) g.fillEllipse(x + 20, line + Math.sin(now / 300 + x / 60) * 4, 36, 8); // foam
    }
    return level > 0 ? line : Infinity;
  }

  private damageDriftsNear(x: number, y: number, radius: number, damage: number): void {
    for (const o of [...this.obstacles.getChildren()] as Phaser.Physics.Arcade.Image[]) {
      if (o.getData('hp') !== undefined && Phaser.Math.Distance.Between(x, y, o.x, o.y) <= radius + 30) this.damageDrift(o, damage);
    }
  }

  private damageDrift(drift: Phaser.Physics.Arcade.Image, damage: number): void {
    if (!drift.active) return;
    const hp = (drift.getData('hp') as number) - damage;
    drift.setData('hp', hp);
    if (hp <= WINTER.driftHealth / 2 && drift.texture.key === 'drift') {
      drift.setTexture('drift-cracked');
      this.crackedObstacles.add(idOf(drift));
    }
    if (hp <= 0) {
      this.removedObstacles.add(idOf(drift));
      this.fx.snowPuff(drift.x, drift.y);
      sfx.play('hit', drift);
      drift.destroy();
    }
  }

  /** Ice patches (you slide) and snowdrifts (cover that breaks). */
  private placeWinter(spawn: { x: number; y: number }, seed: number): void {
    const rng = createRng(seed);
    const g = this.add.graphics().setDepth(1);
    let tries = 0;
    while (this.ice.length < WINTER.icePatches && tries++ < 200) {
      const rx = WINTER.iceMinRadius + rng() * (WINTER.iceMaxRadius - WINTER.iceMinRadius);
      const e: Ellipse = { x: 150 + rng() * (WORLD.width - 300), y: 150 + rng() * (WORLD.height - 300), rx, ry: rx * (0.5 + rng() * 0.3) };
      if (Phaser.Math.Distance.Between(e.x, e.y, spawn.x, spawn.y) < 260 + rx) continue;
      if (this.ice.some((o) => Phaser.Math.Distance.Between(o.x, o.y, e.x, e.y) < o.rx + e.rx)) continue;
      this.ice.push(e);
      g.fillStyle(0xbfe6ff, 0.7).fillEllipse(e.x, e.y, e.rx * 2, e.ry * 2);
      g.lineStyle(2, 0xffffff, 0.8).strokeEllipse(e.x, e.y, e.rx * 2, e.ry * 2);
      g.lineStyle(2, 0xffffff, 0.6).beginPath().moveTo(e.x - e.rx * 0.4, e.y - e.ry * 0.2).lineTo(e.x - e.rx * 0.1, e.y - e.ry * 0.45).strokePath();
    }
    let placed = 0;
    tries = 0;
    while (placed < WINTER.drifts && tries++ < 300) {
      const x = 100 + rng() * (WORLD.width - 200);
      const y = 100 + rng() * (WORLD.height - 200);
      if (Phaser.Math.Distance.Between(x, y, spawn.x, spawn.y) < 220) continue;
      if (!this.spawnerReadyClear(x, y)) continue;
      const drift = this.obstacles.create(x, y, 'drift') as Phaser.Physics.Arcade.Image;
      drift.setDepth(5).setData('hp', WINTER.driftHealth);
      const body = drift.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(60, 32);
      body.reset();
      placed++;
    }
  }

  /** Obstacle clearance check usable before the spawner exists. */
  private spawnerReadyClear(x: number, y: number): boolean {
    return !this.obstacles.getChildren().some((o) => {
      const b = (o as Phaser.Physics.Arcade.Image).body as Phaser.Physics.Arcade.StaticBody;
      return x > b.x - 60 && x < b.right + 60 && y > b.y - 60 && y < b.bottom + 60;
    });
  }

  private startSnowfall(): void {
    const { width } = this.scale;
    this.add
      .particles(0, -10, 'spark', {
        x: { min: 0, max: width },
        speedY: { min: 30, max: 75 },
        speedX: { min: -25, max: 15 },
        lifespan: 12000,
        scale: { min: 0.25, max: 0.7 },
        alpha: { min: 0.5, max: 0.9 },
        frequency: 70,
      })
      .setScrollFactor(0)
      .setDepth(90);
  }

  /** EnemyHost: possums throw through this. */
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number, texture = 'pebble'): void {
    if (this.over) return;
    const shot = this.enemyShots.get(x, y) as Bullet | null;
    shot?.fire(x, y, angle, speed, range, damage, texture);
    sfx.play('throw', { x, y });
  }

  private gameOver(): void {
    this.over = true;
    sfx.hush(true);
    sfx.play('gameOver');
    this.physics.pause();
    this.kiwi.setTint(0x888888).setAlpha(1);
    this.crosshair.setVisible(false);
    this.hud.update(this.kiwi, this.weapon, this.waves, this.score, this.now);
    const data: GameOverData = { score: this.score, kills: this.kills, wave: this.waves.wave, run: this.run, checkpoint: this.checkpoint, ...recordBest(this.score, undefined, this.run.difficulty) };
    this.scene.launch('GameOver', data);
  }

  /** Scatters trees and logs from a seed, keeping the spawn area clear. */
  private placeObstacles(spawn: { x: number; y: number }, seed: number): void {
    const rng = createRng(seed);
    const margin = 80;
    const place = (key: string, count: number, bodyScale: number) => {
      let placed = 0;
      let attempts = 0;
      while (placed < count && attempts < count * 20) {
        attempts++;
        const x = margin + rng() * (WORLD.width - margin * 2);
        const y = margin + rng() * (WORLD.height - margin * 2);
        if (Phaser.Math.Distance.Between(x, y, spawn.x, spawn.y) < OBSTACLES.spawnClearRadius) continue;
        // Static bodies never rotate, so upright logs use their own texture instead of setAngle.
        const theme = THEMES[this.chapter.biome];
        const upright = key === 'log' && rng() < 0.5;
        const texture = key === 'tree' ? theme.tree : upright ? theme.logV : theme.log;
        const obj = this.obstacles.create(x, y, texture) as Phaser.Physics.Arcade.Image;
        obj.setDepth(key === 'tree' && theme.canopy ? 20 : 5); // canopies draw over the kiwi
        if (key === 'tree' && theme.canopy) this.trees.push(obj);
        const body = obj.body as Phaser.Physics.Arcade.StaticBody;
        if (key === 'tree') {
          // Trees: only the trunk blocks, not the canopy. Boulders: the whole rock blocks.
          // reset() applies the offset to the position; setCircle alone leaves the circle in the top-left corner.
          const half = obj.width / 2;
          const r = theme.canopy ? 40 * bodyScale : half - 4;
          body.setCircle(r, half - r, half - r);
          body.reset();
        } else {
          obj.refreshBody();
        }
        placed++;
      }
    };
    place('tree', OBSTACLES.treeCount, 0.45);
    place('log', OBSTACLES.logCount, 1);
  }
}

/** ?play&chapter=2 starts at chapter 2 (handy for testing later maps). */
function startChapterFromUrl(): number {
  const n = Number(new URLSearchParams(window.location.search).get('chapter'));
  return Number.isInteger(n) && n >= 1 ? Math.min(n, CHAPTERS.length) - 1 : 0;
}
