import Phaser from 'phaser';
import { CHAPTER_FLOW, COAST, GOALS, HARE, KIWI, KIWI_CALL, LEECH, WINTER, OBSTACLES, OCTOPUS, PICKUPS, POWER_WEAPONS, WAVES, SPIDER, WORLD, type MortarWeaponStats, type PickupKind, type WeaponStats } from '../config/balance';
import { CHAPTERS, STAGES, castOf, isLastChapter, kitOf, type ChapterDef } from '../config/chapters';
import { distanceToPath, landingSpot } from '../systems/hazards';
import { inEllipse, type Ellipse } from '../systems/terrain';
import { TideCycle, waterLine } from '../systems/coast';
import type { EnemyKind, EnemyMixEntry, GoalKind } from '../config/balance';
import { GOAL_LOST, GOAL_WON, MODES, bountyOf, cardsFor, goalOf, isJourney, isLastRound, mixFor, roundNumber, type ModeId } from '../config/modes';
import type { Hazard, HazardHost } from '../hazards/Hazard';
import { AutumnHazard } from '../hazards/AutumnHazard';
import { CavesHazard } from '../hazards/CavesHazard';
import { VolcanoHazard } from '../hazards/VolcanoHazard';
import { GeyserHazard } from '../hazards/GeyserHazard';
import { FiordHazard } from '../hazards/FiordHazard';
import { SwampHazard } from '../hazards/SwampHazard';
import { DesertHazard } from '../hazards/DesertHazard';
import { RingWaves } from '../hazards/RingWaves';
import type { GoalHost, GoalRun } from '../goals/GoalRun';
import { BountyRun } from '../goals/BountyRun';
import { ForageRun } from '../goals/ForageRun';
import { NestRun } from '../goals/NestRun';
import { isRunState, newRun, nextChapter, type FreshRun, type RunState, type WaveCheckpoint } from '../systems/run';
import { drawCards, kiwiMods, upgradeMainWeapon, upgradeHeavyWeapon, upgradeSecondWeapon, type UpgradeId } from '../systems/upgrades';
import type { UpgradeSceneData } from './UpgradeScene';
import type { PrizeData } from './PrizeScene';
import { Pickup } from '../entities/Pickup';
import { PickupDirector, PowerSlot } from '../systems/pickups';
import { pickSpawnPoint } from '../systems/spawnPoint';
import { BoomerangWeapon, HomingWeapon } from '../weapons/PowerWeapons';
import { HuhuBeetle, type SpecialProjectile } from '../weapons/SpecialProjectiles';
import { Kiwi } from '../entities/Kiwi';
import type { Enemy, EnemyHost } from '../entities/Enemy';
import { newKindsInWave, type Light } from '../systems/behaviours';
import { Bullet } from '../weapons/Bullet';
import type { Weapon } from '../weapons/Weapon';
import { BulletWeapon } from '../weapons/BulletWeapon';
import { MortarWeapon } from '../weapons/MortarWeapon';
import { Lanterns } from '../weapons/Lanterns';
import { Fields } from '../weapons/Fields';
import { Rollers, type RollersHost } from '../weapons/Rollers';
import { gentleMix, standIn } from '../systems/crawlers';
import { SlotBar, type Slot } from '../ui/SlotBar';
import { TouchControls } from '../ui/TouchControls';
import { isTouch } from '../view/stage';
import { weaponIcon } from '../ui/theme';
import { HomeSign } from '../ui/HomeSign';
import { OffscreenArrows } from '../ui/OffscreenArrows';
import { Portals } from '../ui/Portals';
import { ChargeMeter } from '../systems/abilities';
import { assistAim, cycleSlot, lead, nearest, withinRadius } from '../systems/aiming';
import { Hud } from '../ui/Hud';
import { createRng } from '../systems/rng';
import { aimAngle } from '../systems/movement';
import { Spawner } from '../systems/Spawner';
import { WaveManager, type WaveEvent } from '../systems/waves';
import { Crosshair } from '../ui/Crosshair';
import { DIFFICULTIES, damageTaken, minionCount, type Difficulty } from '../config/difficulty';
import { loadDifficulty } from '../systems/difficulty';
import { bestSlot, readBest, recordBest } from '../systems/bestScore';
import type { GameOverData } from './GameOverScene';
import { Effects } from '../ui/Effects';
import { ViewBus } from '../view/ViewBus';
import { WorldHudCameras } from '../view/WorldHudCameras';
import { actorView, enemyView, obstacleType, pickupViews, projectileViews } from '../view/snapshot';
import { idOf } from '../view/ids';
import type { MapDescription, PropView, SoftBlast, ViewEvent, WorldSnapshot } from '../view/types';
import type { View3D } from '../view3d/View3D';
import { loadView3D, view3dIfLoaded, view3dReadyFor } from '../view3d/loader';
import { FpsMonitor, loadQuality, saveQuality } from '../view/quality';
import { markMet } from '../systems/bestiary';
import { sparkChain } from '../systems/hazards';
import { loadWorlds, markWorld, offerWays } from '../systems/worlds';
import { loadViewMode, otherMode, saveViewMode, type ViewMode } from '../view/viewMode';
import { sfx, type SfxName } from '../audio/sfx';
import { t } from '../i18n';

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
  autumn: { ground: 'ground-leaves', tree: 'tree-autumn', log: 'log', logV: 'logV', background: '#4a2f16', snowfall: false, canopy: true },
  // Stone all round: in the caves pillars, on the volcano cooled lava. The logs are ridges, and burnt trunks.
  caves: { ground: 'ground-cave', tree: 'rock-cave', log: 'log-ridge', logV: 'logV-ridge', background: '#05080d', snowfall: false, canopy: false },
  volcano: { ground: 'ground-ash', tree: 'rock-lava', log: 'log-burnt', logV: 'logV-burnt', background: '#1a0f0c', snowfall: false, canopy: false },
  geysers: { ground: 'ground-sinter', tree: 'rock-sinter', log: 'log-bleached', logV: 'logV-bleached', background: '#8f8068', snowfall: false, canopy: false },
  fiord: { ground: 'ground-fiord', tree: 'tree-rimu', log: 'log-wet', logV: 'logV-wet', background: '#1b2a2c', snowfall: false, canopy: true },
  swamp: { ground: 'ground-swamp', tree: 'tree-swamp', log: 'log-mossy', logV: 'logV-mossy', background: '#161f12', snowfall: false, canopy: true },
  // Sandstone, and the timbers of the smugglers' ship.
  desert: { ground: 'ground-desert', tree: 'rock-desert', log: 'log-wreck', logV: 'logV-wreck', background: '#c79a5a', snowfall: false, canopy: false },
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
  Leaf: 'leafShot',
  Glow: 'glowShot',
  Ember: 'emberShot',
  Mud: 'mudShot',
  Wave: 'waveShot',
  Echo: 'echoShot',
  Lantern: 'mortarLaunch',
  Dart: 'dartShot',
  Whip: 'whipShot',
  Spores: 'mortarLaunch',
  Cactus: 'cactusShot',
  Sand: 'sandShot',
  Vortex: 'mortarLaunch',
  Flame: 'flameShot',
  Lava: 'mortarLaunch',
  Steam: 'steamShot',
  Geyser: 'mortarLaunch',
  Spark: 'sparkShot',
  Buoy: 'mortarLaunch',
  Blower: 'blowerShot',
  Snowball: 'throw',
  Pincers: 'snap',
  Puffer: 'mortarLaunch',
  Whirl: 'whirlShot',
  Hive: 'mortarLaunch',
};

/** How far the kiwi looks for something to shoot when a tap leaves the aiming to it: about what a phone shows. */
const AUTO_AIM_PX = 470;
/** Where the aim point sits for weapons that shoot straight on. */
const AIM_REACH_PX = 230;

/** What predators are heard to throw or spit. */
const SHOT_SOUND: Record<string, SfxName> = { web: 'webShot', spit: 'spitShot', venom: 'spitShot', flame: 'fireSpit', acid: 'spitShot', snowball: 'throw' };

const DEATH_CRY: Partial<Record<EnemyKind, SfxName>> = {
  rat: 'die-rat', stoat: 'die-stoat', cat: 'die-cat', possum: 'die-possum', dog: 'die-dog', hedgehog: 'die-hedgehog', skitter: 'die-skitter', spider: 'die-spider', centipede: 'die-centipede',
  leech: 'die-leech', lizard: 'die-lizard', basilisk: 'die-basilisk', rattler: 'die-snake', viper: 'die-snake', scorpion: 'die-scorpion',
  salamander: 'die-salamander', beetle: 'die-beetle', toad: 'die-toad', dartfrog: 'die-frog', eel: 'die-eel', otter: 'die-otter',
  hare: 'die-hare', tahr: 'die-tahr', crab: 'die-crab', octopus: 'die-octopus', jellyfish: 'die-jellyfish', wasp: 'die-wasp', weasel: 'die-weasel',
};
const ROAR: Partial<Record<EnemyKind, SfxName>> = { boar: 'roar-boar', matriarch: 'roar-matriarch', bighog: 'roar-bighog', stag: 'roar-stag', whitepossum: 'roar-whitepossum', goat: 'roar-goat', ferret: 'roar-ferret', wallaby: 'roar-wallaby', croc: 'roar-croc', cobra: 'roar-cobra' };
/** What a boss is heard to do when it calls for help. */
const CALL_CRY: Partial<Record<EnemyKind, string>> = { stag: 'BELLOW!', whitepossum: 'SCREECH!', ferret: 'DOOK DOOK!', croc: 'GRROAAR!', cobra: 'HISSSS!' };
/** The 2D view is drawn a little larger on touch screens. */
const PHONE_ZOOM_2D = 1.35;
/** Distance the kiwi covers per step. */
const STEP_PX = 58;

export class GameScene extends Phaser.Scene implements EnemyHost {
  private kiwi!: Kiwi;
  private weapons!: Weapon[];
  private slot = 0;
  /** Weapons and abilities: a bar at the foot of the screen, or on touch screens buttons by the thumb. */
  private slotBar: SlotBar | null = null;
  private touch: TouchControls | null = null;
  /** The way the kiwi last looked, for touch, where nothing points while no thumb does. */
  private facing = 0;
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
  /** Toggled with F; phones have no F key, so the page can also be opened with ?fps. */
  private showFps = new URLSearchParams(window.location.search).has('fps');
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
  private portals!: Portals;
  /** The map's own dangers, where it has any. */
  private hazard: Hazard | null = null;
  private waterRings!: RingWaves;
  private lanterns!: Lanterns;
  private fields!: Fields;
  private rollers!: Rollers;
  /** Puddles of ink lying about. */
  private ink: { x: number; y: number; r: number; until: number; img: Phaser.GameObjects.Image }[] = [];
  /** The 2D view's blocks of ice, one for each frozen predator. */
  private blocks = new Map<Enemy, Phaser.GameObjects.Image>();
  /** The 2D view's web round the kiwi's feet. */
  private web!: Phaser.GameObjects.Image;
  /** Who lives on this map (see systems/crawlers). */
  private mix: EnemyMixEntry[] = [];
  /** The 2D view's rain. */
  private rain: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  /** Where this map's portals lead: two of the ways on, drawn when the map begins. */
  private ways: number[] = [];
  private leaving = false;
  /** What this wave is about, besides surviving; null in a plain fight. */
  private goal: GoalRun | null = null;
  private goalTitle = '';
  private goalWon = false;
  private goalsWon = 0;
  private goArrows!: OffscreenArrows;
  private alarmArrows!: OffscreenArrows;
  private homeSign!: HomeSign;
  private nightShade!: Phaser.GameObjects.Rectangle;
  /** Time spent fighting. */
  private fightMs = 0;
  /** The run as this map was entered: where a retry of the map starts from. */
  private entered!: RunState;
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
    this.run = isRunState(data) ? data : isFresh(data) ? newRun(data.chapter ?? 0, loadDifficulty(), data.mode) : runFromUrl();
    this.difficulty = DIFFICULTIES[this.run.difficulty];
    this.entered = { ...this.run, upgrades: [...this.run.upgrades] };
    this.run = { ...this.run, upgrades: [...this.run.upgrades] };
    this.checkpoint = { wave: this.run.firstWave, score: this.run.score, kills: this.run.kills, callCharge: this.run.callCharge, goalsWon: this.run.goalsWon, upgrades: [...this.run.upgrades] };
    this.goal = null;
    this.goalsWon = this.run.goalsWon;
    this.fightMs = this.run.fightMs;
    this.chapter = CHAPTERS[this.run.chapter];
    this.leaving = false;
    this.score = this.run.score;
    this.kills = this.run.kills;
    this.boss = null;
    this.rain = null;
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
    this.mix = gentleMix(mixFor(this.run.mode, this.run.chapter));
    this.spawner.mix = this.mix;
    this.waves = new WaveManager({
      spawnPack: (size, spec) => this.spawner.spawnPack(size, spec, this.kiwi),
      spawnBoss: (spec) => {
        const boss = this.spawner.spawnBoss(spec, this.kiwi, this.chapter.boss, this.difficulty.speed) as BossLike | null;
        if (!boss) return 0;
        this.boss = boss;
        boss.onEnrage = () => {
          this.hud.announce(t('The {name} is enraged!', { name: t(boss.stats.name) }), t('Faster attacks. Keep moving!'), 1600);
          const roar = ROAR[boss.kind];
          if (roar) sfx.play(roar, boss, 1.3);
        };
        return 1;
      },
      aliveCount: () => this.activeEnemies().filter((e) => !e.piece).length,
      isOpen: (wave) => goalOf(this.run.mode, this.run.chapter, wave) !== null,
    }, WAVES, this.difficulty);

    this.physics.add.collider(this.kiwi, this.obstacles);
    this.physics.add.collider(this.enemies, this.obstacles, (e, o) => (e as Enemy).onHitObstacle(this.now, o as Phaser.Physics.Arcade.Image), (e) => !(e as Enemy).piece && !(e as Enemy).flies);
    this.physics.add.collider(this.enemies, this.enemies, undefined, (a, b) => !(a as Enemy).piece && !(b as Enemy).piece && (a as Enemy).flies === (b as Enemy).flies); // a centipede winds through a crowd
    this.physics.add.collider(this.bullets, this.obstacles, (b, o) => this.onShotHitsObstacle(b as Bullet, o as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.bullets, this.enemies, (b, e) => this.onBulletHitsEnemy(b as Bullet, e as Enemy));
    this.physics.add.overlap(this.specials, this.enemies, (p, e) => this.onSpecialHitsEnemy(p as SpecialProjectile, e as Enemy));
    this.physics.add.overlap(this.kiwi, this.enemies, (_k, e) => this.onEnemyTouchesKiwi(e as Enemy));
    this.physics.add.collider(this.enemyShots, this.obstacles, (b, o) => this.onShotHitsObstacle(b as Bullet, o as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.bullets, this.enemyShots, (a, b) => this.onShotsMeet(a as Bullet, b as Bullet));
    this.physics.add.overlap(this.kiwi, this.enemyShots, (_k, s) => this.onShotHitsKiwi(s as Bullet));

    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.startFollow(this.kiwi, true, 0.12, 0.12);

    this.input.setDefaultCursor('none');
    this.crosshair = new Crosshair(this);
    this.input.mouse?.disableContextMenu();

    this.hud = new Hud(this);
    this.fx = new Effects(this, this.viewBus);
    this.hazard = this.makeHazard(spawn);
    this.lanterns = new Lanterns(this);
    this.fields = new Fields(this, (e, n) => this.damageEnemy(e, n), (e) => this.viewBus.emit(e), (path, from) => this.fx.spark(path, from), (from, to, how) => this.releaseBee(from, to, how));
    this.rollers = new Rollers(this, this.rollersHost());
    this.ink = [];
    this.blocks = new Map();
    this.web = this.add.image(0, 0, 'webbed').setDepth(11).setVisible(false);
    this.waterRings = new RingWaves(this, this.kiwi, (n) => this.over || this.hurtKiwi(n));
    const been = loadWorlds();
    this.ways = offerWays(this.chapter.next, (to) => !been.has(CHAPTERS[to].id), this.rng);
    // Guards of a wanted animal are called in too, but they stay at its side: only a boss tells its helpers to hide.
    this.spawner.onArrival = (e, called) => {
      if (!called || this.boss) this.hazard?.onArrival(e, called);
    };
    this.mapDescription = this.describeMap();
    this.callMeter = new ChargeMeter(KIWI_CALL.maxCharge);
    this.callMeter.add(this.run.callCharge);
    this.callWasFull = this.callMeter.isFull;
    const weaponSlots: Slot[] = [
      ...this.weapons.map((_, i) => ({
        key: `${i + 1}`,
        label: () => t(this.weapons[i].stats.short),
        icon: () => weaponIcon(this.weapons[i].stats.short),
        progress: (now: number) => this.weapons[i].cooldown.progress(now),
        isActive: () => this.slot === i,
      })),
      {
        key: '4',
        label: () => t(this.power.item?.stats.short ?? ''),
        icon: () => weaponIcon(this.power.item?.stats.short),
        visible: () => !!this.power.item,
        progress: (now: number) => this.power.remaining(now) / PICKUPS.crateDurationMs,
        isActive: () => this.slot === this.power.index,
        color: 0xffb43a,
      },
    ];
    const dodge: Slot = {
      key: 'SPACE',
      label: () => (this.kiwi.dash.charges.max > 1 ? t('Dodge ×{n}', { n: this.kiwi.dash.charges.available(this.now) }) : t('Dodge')),
      icon: () => 'icon-dodge',
      progress: (now: number) => this.kiwi.dash.charges.progress(now),
      gapBefore: 24,
    };
    const call: Slot = { key: 'E', label: () => t('Kiwi Call'), icon: () => 'icon-call', progress: () => this.callMeter.fraction, readyColor: 0xffc04a };
    this.touch = null;
    this.slotBar = null;
    this.facing = 0;
    if (isTouch()) {
      this.touch = new TouchControls(this, {
        weapons: weaponSlots,
        dodge,
        call,
        activeWeapon: () => this.slot,
        pickWeapon: (i) => (this.slot = i),
        useDodge: () => this.dodge(),
        useCall: () => this.useKiwiCall(),
        pause: () => this.pauseGame(),
        now: () => this.now,
      });
      this.cameras.main.setZoom(PHONE_ZOOM_2D);
    } else this.slotBar = new SlotBar(this, [...weaponSlots, dodge, call]);
    this.arrows = new OffscreenArrows(this, STRAGGLER_ARROWS);
    this.pickupArrows = new OffscreenArrows(this, PICKUPS.maxOnMap, 'arrow-pickup');
    this.portals = new Portals(this);
    this.goArrows = new OffscreenArrows(this, 3, 'arrow-goal');
    this.alarmArrows = new OffscreenArrows(this, 3);
    this.homeSign = new HomeSign(this);
    this.nightShade = this.add.rectangle(0, 0, WORLD.width, WORLD.height, 0x040c22, 1).setOrigin(0, 0).setDepth(22).setAlpha(0);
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
    const mode = isJourney(this.run.mode) ? undefined : MODES.find((m) => m.id === this.run.mode);
    const single = this.run.mode === 'biome';
    if (mode) this.hud.announce(t(mode.name), t(this.chapter.name), WAVES.firstDelayMs - 300);
    else if (single) this.hud.announce(t(this.chapter.name), t('Five waves, and the last one is the boss'), 2600);
    else if (this.run.chapter === 0) this.hud.announce(t('Defend the bush!'), t('Rats incoming'));
    else this.hud.announce(t(this.chapter.name), t(this.chapter.subtitle), 2600);
    markWorld(this.chapter.id);
    const prev = CHAPTERS[single ? 0 : (this.run.path.at(-1) ?? -1)]; // a biome by itself: whatever differs from the Bush is new
    if (prev) {
      if (prev.mainWeapon !== this.chapter.mainWeapon) {
        this.time.delayedCall(mode ? WAVES.firstDelayMs + 3700 : 3200, () => this.hud.announce(t('New main weapon: {name}', { name: t(this.chapter.mainWeapon.name) }), t(this.chapter.mainWeaponHint), 2400));
      }
      const { kit } = this.chapter;
      if (kit && kit !== prev.kit) {
        const after = (mode ? WAVES.firstDelayMs + 3700 : 3200) + 2700;
        this.time.delayedCall(after, () => !this.over && this.hud.announce(`${t(kit.second.name)} + ${t(kit.heavy.name)}`, t(kit.hint), 3400));
      }
    }
    if (theme.snowfall) this.startSnowfall();
    if (this.chapter.biome === 'fiord') this.startRain();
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

    const { aim, fire } = this.touch ? this.aimByTouch(this.touch) : this.aimByMouse();

    const onIce = this.ice.some((e) => inEllipse(this.kiwi, e));
    const line = this.updateTide(time);
    this.kiwi.updateControl(aim.x, aim.y, time, onIce ? WINTER.iceGrip : null, delta, (this.kiwi.y > line ? COAST.waterSpeedMul : 1) * (this.hazard?.speedAt(this.kiwi) ?? 1) * (this.goal?.kiwiSpeed ?? 1) * Math.pow(LEECH.gripSlow, this.grips()) * this.inkSlow(time));
    this.kiwi.carry(this.hazard?.driftAt(this.kiwi, false) ?? null, time);

    if (fire) {
      const muzzle = this.kiwi.muzzle();
      if (this.weapon.tryFire(time, muzzle, aimAngle(muzzle, aim), aim)) {
        sfx.play(FIRE_SOUND[this.weapon.stats.short] ?? 'fern', this.kiwi, this.weapon.stats.short === 'Hail' ? 0.55 : 1);
        this.touch?.fired();
        if ('startlePx' in this.weapon.stats && this.weapon.stats.startlePx) this.startle(this.weapon.stats.startlePx);
        if ('recoilPx' in this.weapon.stats && this.weapon.stats.recoilPx) this.kiwi.shove(aimAngle(muzzle, aim) + Math.PI, this.weapon.stats.recoilPx, time);
      }
    }

    if (this.waves.state === 'active') this.fightMs += delta;
    for (const ev of this.waves.update(time)) this.onWaveEvent(ev);
    this.updateGoal(time);
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      if (!this.metKinds.has(e.kind)) {
        this.metKinds.add(e.kind);
        markMet(e.kind); // for the gallery
      }
      e.terrainMul = (e.y > line ? e.swims || COAST.waterSpeedMul : 1) * (e === this.boss || e.native ? 1 : (this.hazard?.speedAt(e) ?? 1));
      e.send(this.goal?.errand(e) ?? null, time);
      const lure = e === this.boss ? null : this.lanterns.lureFor(e);
      e.lured = !!lure;
      e.tick(lure ?? this.kiwi, time);
      const drift = e === this.boss || e.gripping ? null : this.hazard?.driftAt(e, e.native);
      if (drift) e.drag((drift.x * delta) / 1000, (drift.y * delta) / 1000);
      const fire = e.burnNow(time);
      if (!fire) continue;
      if (e.poisoned) this.fx.hit(e.x, e.y, 0x9dff4a);
      else this.fx.flame(e.x, e.y);
      this.damageEnemy(e, fire);
    }

    this.hazard?.update(time);
    this.lanterns.update(time);
    this.fields.update(time, delta, this.enemies.getChildren() as Enemy[]);
    for (const b of this.bullets.getChildren() as Bullet[]) {
      if (!b.active || !this.rollers.shoot(b, b.damage)) continue;
      this.fx.hit(b.x, b.y, 0xffffff);
      if (b.pierceLeft < 9) b.end();
    }
    this.rollers.update(delta, this.enemies.getChildren() as Enemy[], time);
    this.meltIce(time);
    this.web.setVisible(this.kiwi.isWebbed(time)).setPosition(this.kiwi.x, this.kiwi.y);
    this.waterRings.update(delta);
    if (this.over) return; // a rock or the lava got the kiwi

    this.updateHud(time);
    this.slotBar?.update(time);
    this.touch?.update();
    if (this.boss && !this.boss.active) this.boss = null;
    const wanted = this.goal?.hud().target;
    this.hud.updateBoss(this.boss ?? wanted ?? null, !!wanted);
    // Point at the last few enemies of a wave, so nobody hunts for a straggler.
    const stragglers =
      this.waves.state === 'active' && !this.waves.spec?.open && this.waves.remaining <= STRAGGLER_ARROWS
        ? this.activeEnemies().filter((e) => !e.piece)
        : [];
    const project = this.v3 ? (x: number, y: number) => this.v3!.worldToScreen(x, y) : undefined;
    this.arrows.update(stragglers, time, project);
    const way = this.goal?.arrows() ?? { go: [], alarm: [] };
    this.goArrows.update(way.go, time, project);
    this.alarmArrows.update(way.alarm, time, project);
    this.homeSign.update(this.goal?.outcome ? null : (this.goal?.home() ?? null), this.kiwi, time, project);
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
        this.hud.announce(t('3D set to Low quality'), t('For smoother play. Change it in the menu.'), 2200);
      }
    }
    if (!this.v3) this.fpsMonitor.push(this.game.loop.rawDelta); // keep the readout honest in 2D too
    if (this.showFps) this.hud.setFps(`${Math.round(this.fpsMonitor.fps)} fps · ${this.v3 ? `3D ${loadQuality()}` : '2D'}`);
    if (this.callMeter.isFull && !this.callWasFull) {
      this.floatText(this.kiwi.x, this.kiwi.y - 40, t('Kiwi Call ready!'), '#ffd23f');
      sfx.play('callReady');
    }
    this.callWasFull = this.callMeter.isFull;
  }

  private aimByMouse(): { aim: Phaser.Math.Vector2; fire: boolean } {
    const pointer = this.input.activePointer;
    // Pointer world position must be recomputed each frame, since the camera moves.
    // In 3D, aim where the mouse ray meets the ground; in 2D, through the 2D camera.
    const aim3 = this.v3?.screenToWorld(pointer.x, pointer.y);
    const aim = aim3 ? new Phaser.Math.Vector2(aim3.x, aim3.y) : (pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2);
    this.crosshair.setPosition(pointer, aim);
    return { aim, fire: pointer.leftButtonDown() };
  }

  /** Thumbs: the left one walks; the right one aims by hand (with a little help) or leaves it to the kiwi. */
  private aimByTouch(touch: TouchControls): { aim: Phaser.Math.Vector2; fire: boolean } {
    touch.read();
    const ground = (v: { x: number; y: number }) => this.v3?.pushToWorld(v) ?? v;
    const walk = ground(touch.walking);
    this.kiwi.stick = walk;

    const shot = touch.shot();
    const stats = this.weapon.stats;
    const mortar = stats.kind === 'mortar' ? stats : null;
    const foes = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.untargetable);
    let reach = AIM_REACH_PX;
    if (shot.how === 'aim') {
      const dir = ground(shot.dir);
      this.facing = Math.atan2(dir.y, dir.x);
      // The mortar lands where you put it, so pulling further throws further. No help needed there.
      if (mortar) reach = Phaser.Math.Linear(mortar.minRangePx, mortar.rangePx, shot.reach);
      else this.facing = assistAim(this.kiwi, this.facing, foes, AUTO_AIM_PX);
    } else if (shot.how === 'nearest') {
      const foe = nearest(this.kiwi, foes, AUTO_AIM_PX);
      if (foe) {
        const distance = Math.hypot(foe.x - this.kiwi.x, foe.y - this.kiwi.y);
        const speed = mortar ? (distance * 1000) / mortar.flightMs : 'bulletSpeed' in stats ? stats.bulletSpeed : 600;
        const at = lead(this.kiwi, foe, foe.body?.velocity ?? { x: 0, y: 0 }, speed);
        this.facing = aimAngle(this.kiwi, at);
        reach = Math.max(60, Math.hypot(at.x - this.kiwi.x, at.y - this.kiwi.y));
      }
    } else if (walk.x || walk.y) this.facing = Math.atan2(walk.y, walk.x);

    const aim = new Phaser.Math.Vector2(this.kiwi.x + Math.cos(this.facing) * reach, this.kiwi.y + Math.sin(this.facing) * reach);
    const cam = this.cameras.main;
    const at = this.v3?.worldToScreen(aim.x, aim.y) ?? { x: (aim.x - cam.worldView.x) * cam.zoom, y: (aim.y - cam.worldView.y) * cam.zoom };
    this.crosshair.setPosition(at, aim);
    this.crosshair.setVisible(shot.how !== 'none');
    return { aim, fire: shot.how !== 'none' };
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
    const ready = view3dReadyFor(this.chapter);
    if (ready) this.attachView3D(ready);
    else {
      void loadView3D(this.chapter).then((v3) => {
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
    this.rain?.setVisible(false); // it has its own
    this.fpsMonitor.reset();
  }

  private detachView3D(): void {
    this.offView3d?.();
    this.offView3d = null;
    view3dIfLoaded()?.hide();
    this.v3 = null;
    this.cams.setWorldVisible(true);
    this.rain?.setVisible(true);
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

  /** Every map brings its own main weapon, and some the other two as well; upgrades are applied to all three. */
  private buildLoadout(): Weapon[] {
    const owned = this.run.upgrades;
    const { second, heavy } = kitOf(this.chapter);
    return [
      this.makeWeapon(upgradeMainWeapon(this.chapter.mainWeapon, owned)),
      this.makeWeapon(upgradeSecondWeapon(second, owned)),
      this.makeWeapon(upgradeHeavyWeapon(heavy, owned)),
    ];
  }

  /** Once a wave is over: the cards it earned, then the way on (or the prize screen) if it was the map's last. */
  private roundOver(wave: number, last: boolean): void {
    if (this.over) return;
    if (last && (this.run.mode === 'biome' || isLastChapter(this.run.chapter))) return this.victory();
    if (last && this.v3) for (const next of this.ways) void loadView3D(CHAPTERS[next]); // whoever lives there
    const { mode, chapter } = this.run;
    const header = wave % WAVES.bossEvery === 0 ? 'BOSS DEFEATED' : goalOf(mode, chapter, wave) ? 'GOAL COMPLETE' : 'WAVE CLEARED';
    this.offerCards(cardsFor(mode, chapter, wave, this.goalWon), t(header), () => {
      if (last) this.openPortals();
    });
  }

  /** "Choose 1 of 3", as many times as earned, over the paused game. */
  private offerCards(picks: number, header: string, then: () => void): void {
    const cards = picks > 0 ? drawCards(this.run.upgrades, this.rng) : [];
    if (cards.length === 0) return then();
    const icon = (slot: number) => weaponIcon(this.weapons[slot].stats.short);
    const data: UpgradeSceneData = {
      header,
      more: picks - 1,
      cards,
      owned: [...this.run.upgrades],
      icons: { main: icon(0), second: icon(1), heavy: icon(2) },
      onPick: (id) => {
        this.applyUpgrade(id);
        this.scene.resume();
        this.input.setDefaultCursor('none');
        this.offerCards(picks - 1, header, then);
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

  /** Opens the ways on to the left and right of the kiwi, like a fork in the path, so that both can be seen and compared. */
  private openPortals(): void {
    const next = this.ways;
    const away = CHAPTER_FLOW.portalAwayPx;
    const visited = loadWorlds();
    const midX = Phaser.Math.Clamp(this.kiwi.x, away + 110, WORLD.width - away - 110);
    const y0 = Phaser.Math.Clamp(this.kiwi.y, 170, WORLD.height - 170);
    next.forEach((to, i) => {
      const { x, y } = this.clearSpotNear(midX + (i ? away : -away), y0);
      this.portals.open(to, x, y, !visited.has(CHAPTERS[to].id));
    });
    sfx.play('portalOpen');
    if (next.length > 1) this.hud.announce(t('Choose your way!'), t('Two portals, two worlds. Walk into one'), 2800);
    else this.hud.announce(t('Portal open!'), t('Walk into it to travel to {map}', { map: t(CHAPTERS[next[0]].name) }), 2600);
  }

  /** The nearest free spot to a point that isn't right at the kiwi's feet either. */
  private clearSpotNear(x0: number, y0: number): { x: number; y: number } {
    for (let r = 0; r <= 240; r += 20)
      for (let k = 0; k < (r ? 12 : 1); k++) {
        const x = x0 + Math.cos((k / 12) * Math.PI * 2) * Math.min(r, 90); // sideways not so far, or the two would meet
        const y = y0 + Math.sin((k / 12) * Math.PI * 2) * r;
        const inside = x > 70 && x < WORLD.width - 70 && y > 70 && y < WORLD.height - 70;
        if (inside && Math.hypot(x - this.kiwi.x, y - this.kiwi.y) > 170 && this.spawner.isClear(x, y, 10)) return { x, y };
      }
    return { x: x0, y: y0 };
  }

  private updatePortal(now: number): void {
    const to = this.portals.update(this.kiwi, CHAPTER_FLOW.portalRadius + KIWI.radius, now, this.v3 ? (x, y) => this.v3!.worldToScreen(x, y) : undefined);
    if (to !== null && !this.leaving) this.travel(to);
  }

  /** Fades out, then restarts this scene on map `to` with everything carried over. */
  private travel(to: number): void {
    this.leaving = true;
    sfx.play('portalEnter');
    this.kiwi.setVelocity(0, 0);
    this.tweens.add({ targets: this.kiwi, scale: 0, angle: 540, duration: CHAPTER_FLOW.travelFadeMs });
    const carried = nextChapter(
      this.run,
      {
        score: this.score,
        kills: this.kills,
        health: this.run.mode === 'bossRush' ? null : this.kiwi.health.current, // the marathon: rested for the next boss
        callCharge: this.callMeter.value,
        fightMs: this.fightMs,
        goalsWon: this.goalsWon,
      },
      to,
    );
    this.cams.fadeOut(CHAPTER_FLOW.travelFadeMs, () => {
      // A phone may still be fetching the next map's animals.
      const ready = this.v3 ? loadView3D(CHAPTERS[carried.chapter]) : Promise.resolve();
      void ready.then(() => this.scene.isActive() && this.scene.restart(carried));
    });
  }

  private makeHazard(spawn: { x: number; y: number }): Hazard | null {
    const { biome, mapSeed } = this.chapter;
    const Kind = biome === 'autumn' ? AutumnHazard : biome === 'caves' ? CavesHazard : biome === 'volcano' ? VolcanoHazard : biome === 'geysers' ? GeyserHazard : biome === 'fiord' ? FiordHazard : biome === 'swamp' ? SwampHazard : biome === 'desert' ? DesertHazard : null;
    return Kind && new Kind(this.hazardHost(), { rng: createRng(mapSeed + 1), spawn, clear: (x, y, extra) => this.spawnerReadyClear(x, y, extra) });
  }

  private hazardHost(): HazardHost {
    const scene = this;
    const active = (group: Phaser.Physics.Arcade.Group) => (group.getChildren() as Phaser.Physics.Arcade.Image[]).filter((o) => o.active);
    return {
      scene,
      kiwi: this.kiwi,
      get now() {
        return scene.now;
      },
      difficulty: this.difficulty,
      get fighting() {
        return scene.waves.state === 'active';
      },
      get guarding() {
        return scene.goal?.kind === 'nest';
      },
      enemies: () => active(this.enemies) as unknown as Enemy[],
      shots: () => [...active(this.bullets), ...active(this.specials)],
      hurtKiwi: (n) => this.over || this.hurtKiwi(n),
      hurtEnemy: (e, n) => this.damageEnemy(e, n, false),
      kiwiHeading: () => this.kiwi.heading,
      tossKiwi: (to, ms, n) => {
        if (this.over || this.leaving || this.kiwi.isInvulnerable(this.now)) return;
        this.hurtKiwi(n);
        if (this.over) return;
        this.kiwi.toss(to, ms, this.now);
        this.floatText(this.kiwi.x, this.kiwi.y - 40, t('WHEEE!'), '#bff6ff', 24);
      },
      emit: (e) => this.viewBus.emit(e),
      play: (name, at, gain) => sfx.play(name, at, gain),
      shake: (ms, intensity) => this.cameras.main.shake(ms, intensity),
      dust: (at, radius) => this.fx.rockDust(at.x, at.y, radius),
      announce: (title, hint) => this.hud.announce(title, hint, 2600),
    };
  }

  private victory(): void {
    this.over = true;
    sfx.hush(true);
    this.physics.pause();
    this.crosshair.setVisible(false);
    const data: PrizeData = {
      score: this.score,
      kills: this.kills,
      mode: this.run.mode,
      chapter: this.run.chapter,
      ms: Math.round(this.fightMs),
      goalsWon: this.goalsWon,
      upgrades: this.run.upgrades.length,
      difficulty: this.difficulty.label,
      ...recordBest(this.run.mode === 'bossRush' ? Math.round(this.fightMs) : this.score, undefined, this.run.difficulty, bestSlot(this.run.mode, this.run.chapter)),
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
          (x, y, r, dmg) => {
            if (stats.toss) return this.gush(x, y, r, dmg, stats.toss);
            this.onBlast(x, y, r, dmg, stats.roll ? 'snow' : stats.look === 'puffer' ? 'spray' : stats.look === 'hive' ? 'honey' : undefined);
            if (stats.spines && dmg === stats.damage) this.spines(x, y, stats.spines); // not from the little extra ones
          },
          (from, to, ms) => this.viewBus.emit({ type: 'lob', fromX: from.x, fromY: from.y, toX: to.x, toY: to.y, ms, blastRadius: stats.blastRadius, look: stats.look, standsMs: stats.trip ? undefined : stats.lureMs }),
          (at, ms) => {
            if (stats.pull) this.fields.addVortex(at, ms, stats.pull, this.now);
            else if (stats.look === 'geyser' || stats.look === 'buoy') this.fields.addStand(stats.look, at, ms, this.now, { zap: stats.zap });
            else if (stats.look === 'hive') this.fields.addStand('hive', at, ms, this.now, { bees: stats.bees });
            else this.lanterns.add(at, this.now + ms, stats.lurePx ?? 0);
          },
          (at) => stats.cloud && this.fields.addCloud(at, stats.blastRadius, stats.cloud, this.now),
          (at, burst) => this.fields.addMine(at, stats.lureMs!, stats.trip!, this.now, burst),
          (from, angle, far, burst) => this.rollers.roll(from, angle, far, stats.roll!, burst),
        );
      case 'boomerang':
        return new BoomerangWeapon(stats, this, this.specials, this.kiwi);
      case 'homing':
        return new HomingWeapon(stats, this, this.specials, (x, y, r) => this.nearestEnemy(x, y, r));
    }
  }

  /** A pufferfish goes off: spines in every direction. */
  private spines(x: number, y: number, { count, damage, rangePx }: NonNullable<MortarWeaponStats['spines']>): void {
    const turn = Math.random() * Math.PI;
    for (let i = 0; i < count; i++) {
      const s = this.bullets.get(x, y) as Bullet | null;
      s?.fire(x, y, turn + (i / count) * Math.PI * 2, 560, rangePx, damage, 'spine', 90, 90, 1);
    }
  }

  private releaseBee(from: { x: number; y: number }, to: { x: number; y: number }, { damage, speed, lifetimeMs, px }: NonNullable<MortarWeaponStats['bees']>): void {
    const a = aimAngle(from, to) + (Math.random() - 0.5) * 1.6;
    const bee = new HuhuBeetle(this, from.x, from.y, a, speed, 7, px, lifetimeMs, damage, (x, y, r) => this.nearestEnemy(x, y, r), 'bee');
    this.add.existing(bee);
    this.specials.add(bee);
    sfx.play('buzz', from, 0.5);
  }

  private rollersHost(): RollersHost {
    return {
      kiwi: this.kiwi,
      hurtEnemy: (e, n, charges) => this.damageEnemy(e, n, charges),
      hitKiwi: (n, from, push) => {
        if (this.over || this.kiwi.isInvulnerable(this.now)) return false;
        this.hurtKiwi(n);
        this.shoveKiwi(from, push);
        return true;
      },
      blocked: (x, y, r) =>
        this.obstacles.getChildren().some((o) => {
          const b = (o as Phaser.Physics.Arcade.Image).body as Phaser.Physics.Arcade.StaticBody;
          return x > b.x - r && x < b.right + r && y > b.y - r && y < b.bottom + r;
        }),
      puff: (at, r) => {
        this.fx.snowPuff(at.x, at.y);
        this.damageDriftsNear(at.x, at.y, r + 10, 30);
        sfx.play('snowBurst', at);
      },
    };
  }

  /** A block of ice round everyone who is frozen, until it thaws. */
  private meltIce(now: number): void {
    for (const e of this.activeEnemies()) {
      if (!e.isFrozen(now) || !e.visible) continue;
      let b = this.blocks.get(e);
      if (!b) this.blocks.set(e, (b = this.add.image(e.x, e.y, 'iceblock').setDepth(9)));
      b.setPosition(e.x, e.y).setScale((e.stats.radius * e.size * 2.9) / 64);
    }
    for (const [e, b] of this.blocks) {
      if (e.isFrozen(now) && e.visible) continue;
      this.fx.hit(b.x, b.y, 0xd8f4ff);
      sfx.play('thaw', b);
      b.destroy();
      this.blocks.delete(e);
    }
  }

  private inkSlow(now: number): number {
    this.ink = this.ink.filter((p) => now < p.until || (p.img.destroy(), false));
    let mul = 1;
    for (const p of this.ink) {
      p.img.setAlpha(Math.min(0.85, (p.until - now) / 700));
      if (Math.hypot(p.x - this.kiwi.x, p.y - this.kiwi.y) < p.r) mul = OCTOPUS.puddleSlow;
    }
    return mul;
  }

  private activeEnemies(): Enemy[] {
    return (this.enemies.getChildren() as Enemy[]).filter((e) => e.active);
  }

  /** The Echo rings round the cave: whatever hangs from the ceiling close by lets go. */
  private startle(radius: number): void {
    const { x, y } = this.kiwi;
    const ring = this.add.circle(x, y, 30).setStrokeStyle(3, 0x9fe8ff, 0.55).setDepth(23);
    this.tweens.add({ targets: ring, radius, alpha: 0, duration: 420, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
    let fell = 0;
    for (const e of this.activeEnemies()) if (Math.hypot(e.x - x, e.y - y) <= radius && e.startle(this.now)) fell++;
    if (fell) this.floatText(x, y - 40, t(this.chapter.biome === 'desert' ? 'Dug up!' : 'Shaken down!'), '#9fe8ff', 22);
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
      this.floatText(this.kiwi.x, this.kiwi.y - 40, t('{name} ran out', { name: t(expired.stats.name) }), '#ffb43a');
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
        this.floatText(x, y - 30, t('+{n} health', { n: PICKUPS.honeyHeal }), '#9dff7a');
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
        this.floatText(x, y - 30, t('{name}! {n} s', { name: t(stats.name), n: PICKUPS.crateDurationMs / 1000 }), '#ffb43a', 22);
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
    kb.on('keydown-SPACE', () => this.dodge());
    kb.on('keydown-E', () => this.useKiwiCall());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => p.rightButtonDown() && this.useKiwiCall());
  }

  private dodge(): void {
    if (!this.over && this.kiwi.tryDodge(this.now)) sfx.play('dash', this.kiwi);
  }

  /** Pause, mute, and unlocking audio on the first input (browsers require a gesture). */
  private bindSystemKeys(): void {
    const kb = this.input.keyboard!;
    const unlock = () => sfx.unlock();
    this.input.on('pointerdown', unlock);
    kb.on('keydown', unlock);
    kb.on('keydown-ESC', () => this.pauseGame());
    kb.on('keydown-P', () => this.pauseGame());
    kb.on('keydown-M', () => this.floatText(this.kiwi.x, this.kiwi.y - 40, t(sfx.toggleMute() ? 'Sound off' : 'Sound on'), '#ffffff'));
    kb.on('keydown-F', () => {
      this.showFps = !this.showFps;
      this.hud.setFps(this.showFps ? '…' : '');
    });
    kb.on('keydown-V', () => {
      if (this.over) return;
      const mode = this.setViewMode(otherMode(this.viewMode), true);
      this.floatText(this.kiwi.x, this.kiwi.y - 40, mode === '3d' ? '3D view' : '2D view', '#ffffff');
    });
    // Pause when the window loses focus, so tabbing away never costs a run.
    const onBlur = () => this.pauseGame();
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    // Leaving full screen (Android's back gesture) shrinks the picture under the thumbs: pause then too.
    const onFull = () => document.fullscreenElement || this.pauseGame();
    document.addEventListener('fullscreenchange', onFull);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, onBlur);
      document.removeEventListener('fullscreenchange', onFull);
    });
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
      this.goal?.onKiwiHurt();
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
      e.startle(now);
      this.damageEnemy(e, damage, false);
      if (!e.active) continue;
      e.knock(Phaser.Math.Angle.Between(x, y, e.x, e.y), knockback, 0, now, minKnockbackTaken);
      e.daze(stunMs, now);
    }
    for (const shot of this.enemyShots.getChildren() as Bullet[]) {
      if (shot.active && Phaser.Math.Distance.Between(x, y, shot.x, shot.y) <= radius) shot.kill();
    }

    this.hazard?.onBlast({ x, y }, radius);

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
    this.floatText(x, y - 40, t('KIWI CALL!'), '#ffd23f', 26);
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
  private onBlast(x: number, y: number, radius: number, damage: number, soft?: SoftBlast): void {
    if (this.over) return;
    sfx.play('boom', { x, y }, soft ? 0.45 : 1);
    if (soft) sfx.play(({ snow: 'snowBurst', spray: 'splash', honey: 'leaves' } as const)[soft], { x, y });
    this.fx.blast(x, y, radius, !soft, soft);
    const active = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.untargetable);
    for (const i of withinRadius(active, { x, y }, radius)) {
      this.damageEnemy(active[i], damage);
      active[i].crack(this.now);
    }
    this.damageDriftsNear(x, y, radius, damage);
    this.rollers.shoot({ x, y }, damage, radius);
    this.hazard?.onBlast({ x, y }, radius);
  }

  /** The Pocket Geyser: up they go. */
  private gush(x: number, y: number, radius: number, damage: number, toss: NonNullable<MortarWeaponStats['toss']>): void {
    if (this.over) return;
    sfx.play('geyser', { x, y });
    this.fx.gush(x, y, radius);
    const active = this.activeEnemies().filter((e) => !e.untargetable);
    for (const i of withinRadius(active, { x, y }, radius)) {
      const e = active[i];
      this.damageEnemy(e, damage);
      if (!e.active || e.stats.knockbackTaken <= 0 || e.piece) continue;
      e.launch(landingSpot({ x, y }, Math.random() * Math.PI * 2, Math.random() * toss.px, (a, b) => this.spawner.isClear(a, b, -30)), toss.ms, toss.dazeMs, this.now);
    }
    this.damageDriftsNear(x, y, radius, damage);
    this.hazard?.onBlast({ x, y }, radius);
  }

  /** Applies damage; damage actually dealt (not overkill) charges the Kiwi Call. */
  private damageEnemy(enemy: Enemy, damage: number, charges = true, fromAngle?: number): void {
    if (!enemy.active) return;
    const { x, y, kind } = enemy;
    const before = enemy.health.current;
    const { wholeKill, worth } = enemy;
    const pose = enemy.texture.key;
    const died = enemy.takeHit(damage, this.now, fromAngle);
    // Charge from what was really dealt (no overkill, no blocked damage).
    if (charges) this.callMeter.add((before - (died ? 0 : enemy.health.current)) * KIWI_CALL.chargePerDamage * this.callChargeMul);
    if (died) {
      if (wholeKill) this.kills++;
      this.score += worth;
      this.fx.death(x, y, kind, pose);
      this.goal?.onKill(enemy);
      if (enemy === this.boss) {
        sfx.play('bossDie');
        this.hud.announce(t('{name} defeated!', { name: t(enemy.stats.name) }), `+${enemy.stats.score}`, 2000);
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
      this.checkpoint = { wave: ev.wave, score: this.score, kills: this.kills, callCharge: this.callMeter.value, goalsWon: this.goalsWon, upgrades: [...this.run.upgrades] };
      const spec = this.waves.spec!;
      const fresh = newKindsInWave(ev.wave, this.mix).filter((m) => m.hint && !this.run.path.some((c) => castOf(CHAPTERS[c]).includes(m.kind)));
      sfx.play(spec.boss ? 'bossIntro' : 'waveStart');
      if (spec.open) {
        this.beginGoal(ev.wave);
        // First things first: the goal, then who else is new here.
        if (fresh.length && ev.wave !== this.run.firstWave) this.time.delayedCall(3900, () => !this.over && this.hud.announce(t('New predator!'), fresh.map((m) => t(m.hint ?? '')).join('  '), 2200, fresh[0].kind));
      } else if (spec.boss)
        this.hud.announce(this.run.mode === 'bossRush' ? t('Boss {n} of {all}', { n: this.chapter.stage + 1, all: STAGES }) : t('Wave {wave}: BOSS', { wave: ev.wave }), t(this.chapter.bossHint), 3200, this.chapter.boss);
      else if (fresh.length) this.hud.announce(t('Wave {wave}: new predator!', { wave: ev.wave }), fresh.map((m) => t(m.hint ?? '')).join('  '), 2600, fresh[0].kind);
      else this.hud.announce(t('Wave {wave}', { wave: ev.wave }), t('{n} predators', { n: spec.count }));
    } else {
      const bonus = WAVES.clearBonusPerWave * ev.wave;
      this.score += bonus;
      this.kiwi.health.heal(this.difficulty.healOnClear);
      const { boss, open } = this.waves.spec!;
      const last = isLastRound(this.run.mode, this.run.chapter, ev.wave);
      const lost = open && !this.goalWon;
      sfx.play(lost ? 'powerDown' : 'waveClear');
      if (last) this.waves.halt(); // no next wave: upgrade cards and the portal come first
      this.time.delayedCall(boss ? CHAPTER_FLOW.afterBossMs : GOALS.rewardDelayMs, () => this.roundOver(ev.wave, last));
      if (lost) this.hud.announce(t(GOAL_LOST[this.goalKind!]), t('No upgrade this time. On you go!'), 2000);
      else this.hud.announce(open ? t(GOAL_WON[this.goalKind!]) : t('Wave cleared!'), t('+{bonus} bonus · +{health} health', { bonus, health: this.difficulty.healOnClear }), 1800);
    }
  }

  private goalKind: GoalKind | null = null;

  private get isNight(): boolean {
    return this.goal?.kind === 'forage';
  }

  private updateHud(now: number): void {
    const { mode, chapter } = this.run;
    const { wave } = this.waves;
    const goal = this.goal && { title: this.goalTitle, msLeft: this.goal.timeLeft(now), hud: this.goal.hud() };
    const round = isJourney(mode) ? t('WAVE {wave}', { wave }) : mode === 'bossRush' ? t('BOSS {n} / {all}', { n: this.chapter.stage + 1, all: STAGES }) : t('ROUND {n}', { n: roundNumber(mode, chapter, wave) });
    this.hud.update(this.kiwi, this.weapon, this.waves, this.score, now, goal, mode === 'bossRush' ? this.fightMs : null, round);
  }

  /** Sets up what this wave is about and tells the player. */
  private beginGoal(wave: number): void {
    const { mode, chapter } = this.run;
    const kind = goalOf(mode, chapter, wave);
    if (!kind) return;
    this.goalKind = kind;
    this.goalWon = false;
    const host = this.goalHost();
    if (kind === 'forage') {
      const goal = new ForageRun(host);
      this.goal = goal;
      this.goalTitle = t('Night Foraging');
      this.hud.announce(this.goalTitle, t('Carry {n} grubs to your burrow, {carry} at a time at most', { n: goal.need, carry: GOALS.forage.carry }), 3200);
    } else if (kind === 'nest') {
      this.goal = new NestRun(host);
      this.goalTitle = t('Nest Guard');
      this.hud.announce(this.goalTitle, t('Stop the egg thieves! Touch a dropped egg to send it home'), 3200, this.mix.map((m) => m.kind).reverse().find((k) => GOALS.nest.raiders.includes(k)));
    } else {
      const b = bountyOf(mode, chapter, wave);
      const who = { ...b, kind: standIn(b.kind), guard: b.guard && standIn(b.guard) };
      const goal = new BountyRun(host, who, chapter);
      this.goal = goal;
      this.goalTitle = t('Wanted: {name}', { name: t(who.name) });
      this.hud.announce(this.goalTitle, t(goal.hint), 3200, who.kind);
    }
  }

  private updateGoal(now: number): void {
    this.nightShade.setAlpha(this.nightShade.alpha + ((this.isNight ? 0.5 : 0) - this.nightShade.alpha) * 0.04);
    if (!this.goal) return;
    this.goal.update(now);
    if (!this.goal.outcome) return;
    // Settled: everyone else loses interest, and the wave ends on the next frame.
    this.goalWon = this.goal.outcome === 'won';
    if (this.goalWon) this.goalsWon++;
    this.goal.destroy();
    this.goal = null;
    for (const e of this.enemies.getChildren() as Enemy[]) e.retreat(now, GOALS.retreatMs);
    for (const s of this.enemyShots.getChildren() as Bullet[]) if (s.active) s.kill();
    this.rollers.clear();
    this.waves.finish();
  }

  private goalHost(): GoalHost {
    const scene = this;
    return {
      scene,
      kiwi: this.kiwi,
      get now() {
        return scene.now;
      },
      rng: this.rng,
      difficulty: this.difficulty,
      spawner: this.spawner,
      spec: this.waves.spec!,
      enemies: () => this.activeEnemies().filter((e) => !e.piece),
      honey: () => this.pickups.filter((p) => p.kind === 'honey'),
      dropHoney: () => this.spawnPickup('honey', this.now),
      eat: (p) => {
        this.pickups = this.pickups.filter((q) => q !== p);
        p.destroy();
      },
      addSolid: (x, y, texture, radius) => {
        const o = this.obstacles.create(x, y, texture) as Phaser.Physics.Arcade.Image;
        const body = o.setDepth(5).body as Phaser.Physics.Arcade.StaticBody;
        body.setCircle(radius, o.width / 2 - radius, o.height / 2 - radius);
        body.reset();
        return o;
      },
      say: (x, y, text, color, size) => this.floatText(x, y, text, color, size),
      puff: (x, y) => this.fx.snowPuff(x, y),
      sparkle: (x, y, color) => this.fx.hit(x, y, color),
      play: (name, at, gain) => sfx.play(name, at, gain),
      addScore: (n) => (this.score += n),
    };
  }

  private onBulletHitsEnemy(bullet: Bullet, enemy: Enemy): void {
    if (!bullet.active || !enemy.active || enemy.untargetable || bullet.hits.has(enemy)) return;
    bullet.hits.add(enemy);
    const { damage, knockback, stunMs, rotation, slowMul, slowMs } = bullet;
    if (slowMs > 0) enemy.chill(slowMul, slowMs, this.now);
    if (bullet.freeze && enemy.frost(bullet.freeze.hits, bullet.freeze.ms, this.now)) sfx.play('freeze', enemy);
    if (bullet.crack) enemy.crack(this.now);
    if (bullet.pierceLeft > 0) bullet.pierceLeft--; // Piercing Shot: keeps flying
    else bullet.end();
    this.fx.hit(bullet.x, bullet.y);
    const { burnDamage, burnMs, venom, chain, chainRange, chainMul } = bullet;
    this.damageEnemy(enemy, damage, true, bullet.crack ? undefined : rotation);
    if (burnMs > 0 && enemy.active) venom ? enemy.poison(burnDamage, burnMs, venom, this.now) : enemy.ignite(burnDamage, burnMs, this.now);
    if (chain > 0) {
      bullet.chain = 0; // once per shot
      const others = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.untargetable);
      const next = sparkChain(enemy, others, chain, chainRange);
      if (next.length) this.fx.spark([enemy, ...next].map(({ x, y }) => ({ x, y })));
      for (const e of next) this.damageEnemy(e, damage * chainMul);
    }
    if (bullet.splashRadius > 0) {
      this.fx.splat(enemy.x, enemy.y, bullet.splashRadius);
      const others = (this.enemies.getChildren() as Enemy[]).filter((e) => e !== enemy && e.active && !e.untargetable);
      for (const i of withinRadius(others, enemy, bullet.splashRadius)) {
        others[i].chill(slowMul, slowMs, this.now);
        this.damageEnemy(others[i], damage * bullet.splashMul);
      }
    }
    if (knockback > 0) enemy.knock(rotation, knockback, stunMs, this.now);
    if (bullet.dizzyMs > 0 && enemy.active && enemy.stats.knockbackTaken >= 0.5) enemy.daze(bullet.dizzyMs, this.now);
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
    if (damage <= 0) return; // e.g. a rolling hedgehog that already hit this roll
    const safe = this.kiwi.isInvulnerable(now);
    this.hurtKiwi(damage);
    if (!safe && !this.over) enemy.onTouch(now);
  }

  private onShotHitsKiwi(shot: Bullet): void {
    if (this.over || !shot.active) return;
    const damage = shot.damage;
    const open = !this.kiwi.isInvulnerable(this.now);
    const web = shot.texture.key === 'web' && open;
    const snow = shot.texture.key === 'snowball' && open;
    shot.kill();
    this.hurtKiwi(damage);
    if (snow && !this.over) {
      this.fx.snowPuff(this.kiwi.x, this.kiwi.y);
      this.kiwi.numb(HARE.numbMul, HARE.numbMs, this.now);
    }
    if (!web || this.over) return;
    if (!this.kiwi.isWebbed(this.now)) this.floatText(this.kiwi.x, this.kiwi.y - 40, t('Caught! Dodge to tear free'), '#eef4ff', 20);
    this.kiwi.snare(SPIDER.webSlowMul, SPIDER.webSlowMs, this.now);
  }

  /** EnemyHost: the boar's ground-pound. Dodging (dash) avoids it like any other hit. */
  bossStomp(x: number, y: number, radius: number, damage: number, light = false): boolean {
    if (this.over) return false;
    const ring = this.add.circle(x, y, radius * 0.4, 0xe0583a, 0.5).setDepth(25);
    this.tweens.add({ targets: ring, scale: 1 / 0.4, alpha: 0, duration: 300, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
    this.cameras.main.shake(light ? 90 : 200, light ? 0.004 : 0.012);
    if (!light) sfx.play(this.chapter.biome === 'winter' ? 'erupt' : 'stomp', { x, y });
    this.fx.blast(x, y, radius, false);
    if (Phaser.Math.Distance.Between(x, y, this.kiwi.x, this.kiwi.y) > radius + KIWI.radius || damage <= 0 || this.kiwi.isInvulnerable(this.now)) return false;
    this.hurtKiwi(damage);
    return true;
  }

  /** EnemyHost: a tail caught it. */
  shoveKiwi(from: { x: number; y: number }, px: number): void {
    if (!this.over) this.kiwi.shove(Phaser.Math.Angle.Between(from.x, from.y, this.kiwi.x, this.kiwi.y), px, this.now);
  }

  /** EnemyHost: an eel's puddles. */
  puddles(): readonly { x: number; y: number; r: number }[] {
    return this.hazard?.water() ?? [];
  }

  /** EnemyHost: an eel lets go. */
  electrify(x: number, y: number, radius: number, damage: number): boolean {
    if (this.over) return false;
    this.fx.zap(x, y, radius);
    sfx.play('shock', { x, y });
    this.cameras.main.shake(110, 0.005);
    if (Phaser.Math.Distance.Between(x, y, this.kiwi.x, this.kiwi.y) > radius + KIWI.radius * 0.6 || this.kiwi.isInvulnerable(this.now)) return false;
    this.hurtKiwi(damage);
    return true;
  }

  /** EnemyHost */
  numbKiwi(mul: number, ms: number): void {
    if (this.over) return;
    this.kiwi.numb(mul, ms, this.now);
    this.floatText(this.kiwi.x, this.kiwi.y - 40, t('Bzzzt!'), '#bfeaff', 24);
  }

  /** EnemyHost: a crab's claws. */
  holdKiwi(mul: number, ms: number): void {
    if (this.over) return;
    this.kiwi.snare(mul, ms, this.now, false);
    this.floatText(this.kiwi.x, this.kiwi.y - 40, t('Pinched! Dodge to break free'), '#ffd0b8', 20);
  }

  /** EnemyHost: a tahr. */
  rollBall(from: { x: number; y: number }, angle: number): void {
    if (!this.over) this.rollers.butt(from, angle);
  }

  /** EnemyHost: an octopus. */
  throwInk(from: { x: number; y: number }, to: { x: number; y: number }, ms: number): void {
    if (this.over) return;
    const { inkRadius: r, inkDamage, puddleMs } = OCTOPUS;
    const [x0, y0, x1, y1] = [from.x, from.y, to.x, to.y];
    sfx.play('squirt', from);
    this.viewBus.emit({ type: 'lob', fromX: x0, fromY: y0, toX: x1, toY: y1, ms, blastRadius: r, look: 'ink' });
    const ball = this.add.image(x0, y0, 'inkball').setDepth(30);
    const run = { t: 0 };
    this.tweens.add({
      targets: run,
      t: 1,
      duration: ms,
      onUpdate: () => ball.setPosition(x0 + (x1 - x0) * run.t, y0 + (y1 - y0) * run.t - Math.sin(run.t * Math.PI) * 80).setScale(1 + Math.sin(run.t * Math.PI) * 0.5),
      onComplete: () => {
        ball.destroy();
        if (this.over) return;
        this.inkPool(x1, y1, r, puddleMs);
        if (Phaser.Math.Distance.Between(x1, y1, this.kiwi.x, this.kiwi.y) <= r + KIWI.radius * 0.4) this.hurtKiwi(inkDamage);
      },
    });
  }

  /** EnemyHost */
  inkPool(x: number, y: number, radius: number, ms: number): void {
    if (this.over) return;
    const img = this.add.image(x, y, 'inkpool').setDepth(3).setScale(0.3 * (radius / 64)).setRotation(Math.random() * 6);
    this.tweens.add({ targets: img, scale: radius / 64, duration: 220, ease: 'Cubic.Out' });
    this.ink.push({ x, y, r: radius, until: this.now + ms, img });
    this.viewBus.emit({ type: 'cloud', x, y, radius, ms, look: 'ink' });
    sfx.play('splash', { x, y }, 0.7);
  }

  /** EnemyHost: a weasel keeps its eyes open. */
  shotComing(at: { x: number; y: number }, px: number): number | null {
    for (const b of this.bullets.getChildren() as Bullet[]) {
      if (!b.active) continue;
      const [dx, dy] = [at.x - b.x, at.y - b.y];
      const d = Math.hypot(dx, dy);
      const { velocity: v } = b.body as Phaser.Physics.Arcade.Body;
      const speed = v.length() || 1;
      if (d < px && (dx * v.x + dy * v.y) / speed > d * 0.86) return Math.atan2(v.y, v.x);
    }
    return null;
  }

  /** EnemyHost */
  pileNear(at: { x: number; y: number }, px: number): { x: number; y: number } | null {
    return this.hazard?.hideout(at, px) ?? null;
  }

  /** EnemyHost */
  hideInPile(e: Enemy): boolean {
    return this.hazard?.takeIn(e) ?? false;
  }

  /** EnemyHost: a toad's tongue. */
  hitAlong(from: { x: number; y: number }, to: { x: number; y: number }, reach: number, damage: number): boolean {
    if (this.over || this.kiwi.isInvulnerable(this.now) || distanceToPath(this.kiwi, [from, to]) > reach + KIWI.radius) return false;
    this.hurtKiwi(damage);
    return true;
  }

  /** EnemyHost */
  emitTongue(from: { x: number; y: number }, to: { x: number; y: number }, ms: number): void {
    this.fx.tongue(from, to, ms);
  }

  /** EnemyHost: a bombardier beetle is about to go off. It doesn't care who is standing there. */
  fuse(x: number, y: number, radius: number, ms: number, damage: number, enemyDamage: number): void {
    const wait = ms * this.difficulty.warn;
    const ring = this.add.circle(x, y, radius, 0xe0583a, 0.18).setStrokeStyle(3, 0xe0583a, 0.9).setDepth(6).setScale(0.15);
    this.tweens.add({ targets: ring, scale: 1, duration: wait, ease: 'Sine.Out' });
    const shell = this.add.image(x, y, 'beetle-shell').setDepth(7);
    this.tweens.add({ targets: shell, scale: 1.35, angle: { from: -9, to: 9 }, duration: 70, yoyo: true, repeat: -1 });
    this.viewBus.emit({ type: 'ring', id: idOf(ring), x, y, radius, color: 0xe0583a, grow: true, untilMs: this.now + wait });
    this.viewBus.emit({ type: 'fuse', x, y, ms: wait });
    sfx.play('fuse', { x, y });
    this.time.delayedCall(wait, () => {
      this.viewBus.emit({ type: 'ringEnd', id: idOf(ring) });
      this.tweens.killTweensOf([ring, shell]);
      ring.destroy();
      shell.destroy();
      this.onBlast(x, y, radius, enemyDamage);
      if (!this.over && Phaser.Math.Distance.Between(x, y, this.kiwi.x, this.kiwi.y) <= radius + KIWI.radius * 0.5) this.hurtKiwi(damage);
    });
  }

  kiwiDodging(): boolean {
    return this.kiwi.dash.isActive(this.now);
  }

  /** EnemyHost: leeches hanging on. */
  grips(): number {
    return (this.enemies.getChildren() as Enemy[]).filter((e) => e.gripping).length;
  }

  /** EnemyHost: a boss shakes the crater, or the ceiling. */
  dropRocks(count: number): void {
    if (!this.over) this.hazard?.dropRocks(count);
  }

  /** EnemyHost: the Ferret's front doors. */
  nearestVent(to: { x: number; y: number }): { x: number; y: number } | null {
    return this.hazard?.nearestVent(to) ?? null;
  }

  /** EnemyHost: what skitters keep out of. */
  poolsOfLight(): readonly Light[] {
    return this.hazard?.lights() ?? [];
  }

  /** EnemyHost: somewhere to drop onto. */
  clearAt(x: number, y: number): boolean {
    return this.spawner.isClear(x, y, -38);
  }

  wakeVents(n: number, ms: number): { x: number; y: number }[] {
    return this.hazard?.wakeVents(n, ms) ?? [];
  }

  /** EnemyHost: the Wallaby's stomp. */
  ringWave(x: number, y: number): void {
    if (this.over) return;
    sfx.play('splash', { x, y });
    this.waterRings.add(x, y);
  }

  /** EnemyHost: the White Possum's screech. */
  dimLights(ms: number): void {
    this.hazard?.dim(ms);
  }

  /** EnemyHost: a boss calls in minions. */
  bossSummon(x: number, y: number, count: number, kind: EnemyKind = 'rat'): number {
    if (this.over || !this.waves.spec) return 0;
    this.floatText(x, y - 50, t(CALL_CRY[this.boss?.kind ?? 'boar'] ?? 'SQUEAL!'), '#ffd9c9', 22);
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
      terrain: this.hazard?.view() ?? {},
      waves: this.waterRings?.views() ?? [],
      portals: this.portals?.views() ?? [],
      removedObstacles: [...this.removedObstacles],
      crackedObstacles: [...this.crackedObstacles],
      tideLevel: this.tide ? this.tide.level(this.now) : null,
      props: [...(this.goal?.propViews() ?? []), ...this.lanterns.views(), ...this.fields.views(), ...this.rollers.views(), ...this.iceViews(), ...this.webViews()],
      marks: this.goal?.markViews() ?? [],
      night: this.isNight ? 1 : 0,
      camera: { x: view.centerX, y: view.centerY },
      aim: { x: this.crosshair.x, y: this.crosshair.y },
    };
  }

  private iceViews(): PropView[] {
    return [...this.blocks].map(([e, b]): PropView => ({ id: idOf(b), kind: 'ice', x: e.x, y: e.y, rotation: e.rotation, lift: e.lift, held: false, visible: e.visible, size: e.stats.radius * e.size }));
  }

  private webViews(): PropView[] {
    if (!this.kiwi.isWebbed(this.now)) return [];
    return [{ id: idOf(this.web), kind: 'web', x: this.kiwi.x, y: this.kiwi.y, rotation: 0, lift: 0, held: false, visible: true }];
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
      cracks: [],
      piles: [],
      lamps: [],
      vents: [],
      pools: [],
      ...this.hazard?.describe(),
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
    shot.end();
  }

  /** The whip swats what predators throw or spit. */
  private onShotsMeet(mine: Bullet, theirs: Bullet): void {
    if (!mine.active || !theirs.active || !mine.parry) return;
    this.fx.hit(theirs.x, theirs.y, 0xfff2b0);
    theirs.kill();
    sfx.play('tink', theirs);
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
      this.hud.announce(t('The tide is coming in!'), t('Get up the beach: the water slows everyone'), 2400);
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
  private spawnerReadyClear(x: number, y: number, extra = 0): boolean {
    const m = 60 + extra;
    return !this.obstacles.getChildren().some((o) => {
      const b = (o as Phaser.Physics.Arcade.Image).body as Phaser.Physics.Arcade.StaticBody;
      return x > b.x - m && x < b.right + m && y > b.y - m && y < b.bottom + m;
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

  private startRain(): void {
    const { width, height } = this.scale;
    this.rain = this.add
      .particles(0, -20, 'raindrop', {
        x: { min: 0, max: width * 1.2 },
        speedY: { min: 900, max: 1200 },
        speedX: -160,
        lifespan: (height + 60) / 0.9,
        alpha: { min: 0.25, max: 0.5 },
        quantity: 4,
        frequency: 16,
      })
      .setScrollFactor(0)
      .setDepth(90)
      .setVisible(!this.v3);
  }

  /** EnemyHost: possums throw through this. */
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number, texture = 'pebble'): void {
    if (this.over) return;
    const shot = this.enemyShots.get(x, y) as Bullet | null;
    shot?.fire(x, y, angle, speed, range, damage, texture);
    sfx.play(SHOT_SOUND[texture] ?? 'throw', { x, y });
  }

  private gameOver(): void {
    this.over = true;
    sfx.hush(true);
    sfx.play('gameOver');
    this.physics.pause();
    this.kiwi.setTint(0x888888).setAlpha(1);
    this.crosshair.setVisible(false);
    this.updateHud(this.now);
    const { mode, difficulty } = this.run;
    // A marathon that wasn't finished has no time to record.
    const best = mode === 'bossRush' ? { best: readBest(difficulty, undefined, mode), newBest: false } : recordBest(this.score, undefined, difficulty, bestSlot(mode, this.run.chapter));
    const data: GameOverData = { score: this.score, kills: this.kills, wave: this.waves.wave, run: { ...this.entered, fightMs: this.fightMs }, checkpoint: this.checkpoint, ...best };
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

const isFresh = (data: unknown): data is FreshRun => !!(data as FreshRun | undefined)?.fresh;

/** ?play&chapter=2&mode=nest&wave=8 starts there (handy for testing later maps). */
function runFromUrl(): RunState {
  const q = new URLSearchParams(window.location.search);
  const n = Number(q.get('chapter'));
  const wanted = q.get('mode');
  const mode: ModeId | undefined = wanted === 'biome' ? wanted : MODES.find((m) => m.id === wanted)?.id;
  const run = newRun(Number.isInteger(n) && n >= 1 ? Math.min(n, CHAPTERS.length) - 1 : 0, loadDifficulty(), mode);
  const wave = Number(q.get('wave'));
  return wave > run.firstWave && wave < run.firstWave + WAVES.bossEvery ? { ...run, firstWave: wave } : run;
}
