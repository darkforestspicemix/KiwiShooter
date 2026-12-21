import Phaser from 'phaser';
import { CHAPTER_FLOW, KIWI, KIWI_CALL, WINTER, OBSTACLES, PICKUPS, POWER_WEAPONS, WAVES, WEAPONS, WORLD, type PickupKind, type WeaponStats } from '../config/balance';
import { CHAPTERS, isLastChapter, type ChapterDef } from '../config/chapters';
import { inEllipse, type Ellipse } from '../systems/terrain';
import type { EnemyKind } from '../config/balance';
import { isRunState, newRun, nextChapter, type RunState } from '../systems/run';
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
import { OffscreenArrows } from '../ui/OffscreenArrows';
import { ChargeMeter } from '../systems/abilities';
import { cycleSlot, withinRadius } from '../systems/aiming';
import { Hud } from '../ui/Hud';
import { createRng } from '../systems/rng';
import { aimAngle } from '../systems/movement';
import { Spawner } from '../systems/Spawner';
import { WaveManager, type WaveEvent } from '../systems/waves';
import { recordBest } from '../systems/bestScore';
import type { GameOverData } from './GameOverScene';
import { Effects } from '../ui/Effects';
import { sfx, type SfxName } from '../audio/sfx';

/** Show edge arrows to enemies once this few are left in a wave. */
const STRAGGLER_ARROWS = 3;
/** Canopy fades while something is within this distance of a tree's centre. */
const CANOPY_RADIUS = 44;
/** Textures and mood per map. */
const THEMES = {
  bush: { ground: 'ground', tree: 'tree', log: 'log', logV: 'logV', background: '#12200f', snowfall: false },
  winter: { ground: 'ground-snow', tree: 'tree-snow', log: 'log-snow', logV: 'logV-snow', background: '#c9d6e0', snowfall: true },
} as const;

/** What the scene needs from whichever boss is out. */
type BossLike = Enemy & { enraged: boolean; onEnrage?: () => void };

/** Firing sound per weapon, by its short name. */
const FIRE_SOUND: Record<string, SfxName> = {
  Fern: 'fern',
  Frost: 'fern',
  Scatter: 'scatter',
  Mortar: 'mortarLaunch',
  Hail: 'fern',
  Boomerang: 'throw',
  Huhu: 'throw',
};

export class GameScene extends Phaser.Scene implements EnemyHost {
  private kiwi!: Kiwi;
  private weapons!: Weapon[];
  private slot = 0;
  private slotBar!: SlotBar;
  private arrows!: OffscreenArrows;
  private boss: BossLike | null = null;
  private ice: Ellipse[] = [];
  private callMeter!: ChargeMeter;
  private callWasFull = false;
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private spawner!: Spawner;
  private waves!: WaveManager;
  private crosshair!: Phaser.GameObjects.Image;
  private hud!: Hud;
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
  /** Game time in ms: advances only while this scene updates, so pausing freezes every timer. */
  private clock = 0;

  constructor() {
    super('Game');
  }

  create(data?: unknown): void {
    // A carried run (next chapter), a fresh run (menu, play again), or the first start (?chapter= may apply).
    this.run = isRunState(data) ? data : newRun(data && (data as { fresh?: boolean }).fresh ? 0 : startChapterFromUrl());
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
    this.cameras.main.setBackgroundColor(theme.background);
    this.add.tileSprite(0, 0, WORLD.width, WORLD.height, theme.ground).setOrigin(0, 0);

    const spawn = { x: WORLD.width / 2, y: WORLD.height / 2 };
    this.obstacles = this.physics.add.staticGroup();
    this.trees = [];
    this.ice = [];
    this.placeObstacles(spawn, this.chapter.mapSeed);
    if (this.chapter.biome === 'winter') this.placeWinter(spawn, this.chapter.mapSeed + 1);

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
    this.pickupDirector = new PickupDirector(PICKUPS, this.rng);

    this.enemyShots = this.physics.add.group({ classType: Bullet, maxSize: 60, runChildUpdate: false });
    this.enemies = this.physics.add.group({ runChildUpdate: false });
    this.spawner = new Spawner(this, this.enemies, this.obstacles, createRng(Date.now()), () => this.now);
    this.spawner.mix = this.chapter.mix;
    this.waves = new WaveManager({
      spawnPack: (size, spec) => this.spawner.spawnPack(size, spec, this.kiwi),
      spawnBoss: (spec) => {
        const boss = this.spawner.spawnBoss(spec, this.kiwi, this.chapter.boss) as BossLike | null;
        if (!boss) return 0;
        this.boss = boss;
        boss.onEnrage = () => this.hud.announce(`The ${boss.stats.name} is enraged!`, 'Faster attacks. Keep moving!', 1600);
        return 1;
      },
      aliveCount: () => this.enemies.countActive(true),
    });

    this.physics.add.collider(this.kiwi, this.obstacles);
    this.physics.add.collider(this.enemies, this.obstacles, (e) => (e as Enemy).onHitObstacle(this.now));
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
    this.crosshair = this.add.image(0, 0, 'crosshair').setDepth(200);
    this.input.mouse?.disableContextMenu();

    this.hud = new Hud(this);
    this.fx = new Effects(this);
    this.callMeter = new ChargeMeter(KIWI_CALL.maxCharge);
    this.callMeter.add(this.run.callCharge);
    this.callWasFull = this.callMeter.isFull;
    this.slotBar = new SlotBar(this, [
      ...this.weapons.map((_, i) => ({
        label: () => `${i + 1}  ${this.weapons[i].stats.short}`,
        progress: (now: number) => this.weapons[i].cooldown.progress(now),
        isActive: () => this.slot === i,
      })),
      {
        label: () => `4  ${this.power.item?.stats.short ?? ''}`,
        visible: () => !!this.power.item,
        progress: (now: number) => this.power.remaining(now) / PICKUPS.crateDurationMs,
        isActive: () => this.slot === this.power.index,
        color: 0xffb43a,
      },
      {
        label: () => (this.kiwi.dash.charges.max > 1 ? `Space  Dodge ×${this.kiwi.dash.charges.available(this.now)}` : 'Space  Dodge'),
        progress: (now: number) => this.kiwi.dash.charges.progress(now),
        gapBefore: 24,
      },
      { label: 'E  Kiwi Call', progress: () => this.callMeter.fraction, readyColor: 0xffd23f },
    ]);
    this.arrows = new OffscreenArrows(this, STRAGGLER_ARROWS);
    this.pickupArrows = new OffscreenArrows(this, PICKUPS.maxOnMap, 'arrow-pickup');
    this.portalArrow = new OffscreenArrows(this, 1, 'arrow-portal');
    this.pickupDirector.start(this.now);
    this.bindWeaponKeys();
    this.bindAbilityKeys();
    this.bindSystemKeys();
    this.waves.start(this.now, this.run.firstWave);
    if (this.run.chapter === 0) this.hud.announce('Defend the bush!', 'Rats incoming');
    else {
      this.hud.announce(this.chapter.name, this.chapter.subtitle, 2600);
      const prev = CHAPTERS[this.run.chapter - 1];
      if (prev.mainWeapon !== this.chapter.mainWeapon) {
        this.time.delayedCall(3200, () => this.hud.announce(`New main weapon: ${this.chapter.mainWeapon.name}`, this.chapter.mainWeaponHint, 2400));
      }
    }
    if (theme.snowfall) this.startSnowfall();
    this.cameras.main.fadeIn(400);
  }

  update(_time: number, delta: number): void {
    if (this.over) return;
    this.clock += delta;
    const time = this.clock;

    const pointer = this.input.activePointer;
    // Pointer world position must be recomputed each frame, since the camera moves.
    const aim = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    this.crosshair.setPosition(aim.x, aim.y);

    const onIce = this.ice.some((e) => inEllipse(this.kiwi, e));
    this.kiwi.updateControl(aim.x, aim.y, time, onIce ? WINTER.iceGrip : null, delta);

    if (pointer.leftButtonDown()) {
      const muzzle = this.kiwi.muzzle();
      if (this.weapon.tryFire(time, muzzle, aimAngle(muzzle, aim), aim)) sfx.play(FIRE_SOUND[this.weapon.stats.short] ?? 'fern');
    }

    for (const ev of this.waves.update(time)) this.onWaveEvent(ev);
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (e.active) e.tick(this.kiwi, time);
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
    this.arrows.update(stragglers, time);
    this.fadeCanopies();
    this.updatePickups(time);
    this.updatePortal(time);
    if (this.callMeter.isFull && !this.callWasFull) {
      this.floatText(this.kiwi.x, this.kiwi.y - 40, 'Kiwi Call ready!', '#ffd23f');
      sfx.play('callReady');
    }
    this.callWasFull = this.callMeter.isFull;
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
    this.portalArrow.update(this.portal ? [this.portal] : [], now);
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
    this.cameras.main.fadeOut(CHAPTER_FLOW.travelFadeMs, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart(carried));
  }

  private victory(): void {
    this.over = true;
    this.physics.pause();
    this.crosshair.setVisible(false);
    const data: PrizeData = {
      score: this.score,
      kills: this.kills,
      wave: this.waves.wave,
      upgrades: this.run.upgrades.length,
      ...recordBest(this.score),
    };
    this.scene.launch('Prize', data);
  }

  private makeWeapon(stats: WeaponStats): Weapon {
    switch (stats.kind) {
      case 'bullet':
        return new BulletWeapon(stats, this.bullets);
      case 'mortar':
        return new MortarWeapon(stats, this, (x, y, r, dmg) => this.onBlast(x, y, r, dmg));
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
    this.pickupArrows.update(this.pickups, now);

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
      if (!this.over && this.kiwi.tryDodge(this.now)) sfx.play('dash');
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
    const died = this.kiwi.takeHit(damage, this.now);
    if (this.kiwi.health.current < before) {
      sfx.play('kiwiHurt');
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
    this.floatText(x, y - 40, 'KIWI CALL!', '#ffd23f', 26);
    sfx.play('kiwiCall');
  }

  private floatText(x: number, y: number, text: string, color: string, size = 18): void {
    const t = this.add
      .text(x, y, text, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, stroke: '#0b1a08', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1100, ease: 'Cubic.Out', onComplete: () => t.destroy() });
  }

  /** Mortar landing: damage every active enemy in the blast. */
  private onBlast(x: number, y: number, radius: number, damage: number): void {
    if (this.over) return;
    sfx.play('boom');
    this.fx.blast(x, y, radius);
    const active = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.untargetable);
    for (const i of withinRadius(active, { x, y }, radius)) this.damageEnemy(active[i], damage);
    this.damageDriftsNear(x, y, radius, damage);
  }

  /** Applies damage; damage actually dealt (not overkill) charges the Kiwi Call. */
  private damageEnemy(enemy: Enemy, damage: number, charges = true): void {
    if (!enemy.active) return;
    if (charges) this.callMeter.add(Math.min(damage, enemy.health.current) * KIWI_CALL.chargePerDamage * this.callChargeMul);
    const { x, y, kind } = enemy;
    if (enemy.takeHit(damage, this.now)) {
      this.kills++;
      this.score += enemy.stats.score;
      this.fx.death(x, y, kind);
      if (kind === 'boar') {
        sfx.play('bossDie');
        this.hud.announce('Wild Boar defeated!', `+${enemy.stats.score}`, 2000);
      } else {
        sfx.play('enemyDie');
      }
    } else {
      sfx.play('hit');
    }
  }

  private onWaveEvent(ev: WaveEvent): void {
    if (ev.type === 'waveStarted') {
      const spec = this.waves.spec!;
      const fresh = newKindsInWave(ev.wave, this.chapter.mix).filter((m) => m.hint);
      sfx.play(spec.boss ? 'bossIntro' : 'waveStart');
      if (spec.boss)
        this.hud.announce(`Wave ${ev.wave}: BOSS`, this.chapter.bossHint, 3200);
      else if (fresh.length) this.hud.announce(`Wave ${ev.wave}: new predator!`, fresh.map((m) => m.hint).join('  '), 2600);
      else this.hud.announce(`Wave ${ev.wave}`, `${spec.count} predators`);
    } else {
      const bonus = WAVES.clearBonusPerWave * ev.wave;
      this.score += bonus;
      this.kiwi.health.heal(WAVES.healOnClear);
      sfx.play('waveClear');
      if (this.waves.spec?.boss) {
        this.waves.halt(); // no next wave: upgrade cards and the portal come first
        this.time.delayedCall(CHAPTER_FLOW.afterBossMs, () => this.chapterComplete());
      }
      this.hud.announce('Wave cleared!', `+${bonus} bonus · +${WAVES.healOnClear} health`, 1800);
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
    this.damageEnemy(enemy, damage);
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
    this.hurtKiwi(enemy.contactDamage);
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
    sfx.play('stomp');
    this.fx.blast(x, y, radius, false);
    if (Phaser.Math.Distance.Between(x, y, this.kiwi.x, this.kiwi.y) <= radius + KIWI.radius) this.hurtKiwi(damage);
  }

  /** EnemyHost: a boss calls in minions. */
  bossSummon(x: number, y: number, count: number, kind: EnemyKind = 'rat'): number {
    if (this.over || !this.waves.spec) return 0;
    this.floatText(x, y - 50, 'SQUEAL!', '#ffd9c9', 22);
    sfx.play('squeal');
    return this.spawner.spawnAround(kind, { x, y }, count, this.waves.spec);
  }

  ratsAlive(kind: EnemyKind = 'rat'): number {
    return (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && e.kind === kind).length;
  }

  /** Shots stop at obstacles; snowdrifts take the damage and break. */
  private onShotHitsObstacle(shot: Bullet, obstacle: Phaser.Physics.Arcade.Image): void {
    const damage = shot.damage;
    shot.kill();
    if (obstacle.getData('hp') !== undefined) this.damageDrift(obstacle, damage);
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
    if (hp <= WINTER.driftHealth / 2 && drift.texture.key === 'drift') drift.setTexture('drift-cracked');
    if (hp <= 0) {
      this.fx.snowPuff(drift.x, drift.y);
      sfx.play('hit');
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
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number): void {
    if (this.over) return;
    const shot = this.enemyShots.get(x, y) as Bullet | null;
    shot?.fire(x, y, angle, speed, range, damage, 'pebble');
    sfx.play('throw');
  }

  private gameOver(): void {
    this.over = true;
    sfx.play('gameOver');
    this.physics.pause();
    this.kiwi.setTint(0x888888).setAlpha(1);
    this.crosshair.setVisible(false);
    this.hud.update(this.kiwi, this.weapon, this.waves, this.score, this.now);
    const data: GameOverData = { score: this.score, kills: this.kills, wave: this.waves.wave, ...recordBest(this.score) };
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
        obj.setDepth(key === 'tree' ? 20 : 5); // canopies draw over the kiwi
        if (key === 'tree') this.trees.push(obj);
        const body = obj.body as Phaser.Physics.Arcade.StaticBody;
        if (key === 'tree') {
          // Only the trunk blocks, not the whole canopy. reset() applies the offset to the position;
          // setCircle alone leaves the circle in the top-left corner of the sprite.
          const r = 40 * bodyScale;
          body.setCircle(r, 40 - r, 40 - r);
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
