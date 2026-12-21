import Phaser from 'phaser';
import { ENEMY_MIX, LOADOUT, OBSTACLES, WAVES, WORLD } from '../config/balance';
import { Kiwi } from '../entities/Kiwi';
import type { Enemy, EnemyHost } from '../entities/Enemy';
import { newKindsInWave } from '../systems/behaviours';
import { Bullet } from '../weapons/Bullet';
import type { Weapon } from '../weapons/Weapon';
import { BulletWeapon } from '../weapons/BulletWeapon';
import { MortarWeapon } from '../weapons/MortarWeapon';
import { WeaponBar } from '../ui/WeaponBar';
import { cycleSlot, withinRadius } from '../systems/aiming';
import { Hud } from '../ui/Hud';
import { createRng } from '../systems/rng';
import { aimAngle } from '../systems/movement';
import { Spawner } from '../systems/Spawner';
import { WaveManager, type WaveEvent } from '../systems/waves';
import { recordBest } from '../systems/bestScore';
import type { GameOverData } from './GameOverScene';

const MAP_SEED = 2026;

export class GameScene extends Phaser.Scene implements EnemyHost {
  private kiwi!: Kiwi;
  private weapons!: Weapon[];
  private slot = 0;
  private weaponBar!: WeaponBar;
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private spawner!: Spawner;
  private waves!: WaveManager;
  private crosshair!: Phaser.GameObjects.Image;
  private hud!: Hud;
  private score = 0;
  private kills = 0;
  private over = false;

  constructor() {
    super('Game');
  }

  create(): void {
    this.score = 0;
    this.kills = 0;
    this.over = false;

    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    this.add.tileSprite(0, 0, WORLD.width, WORLD.height, 'ground').setOrigin(0, 0);

    const spawn = { x: WORLD.width / 2, y: WORLD.height / 2 };
    this.obstacles = this.physics.add.staticGroup();
    this.placeObstacles(spawn, MAP_SEED);

    const kb = this.input.keyboard!;
    this.kiwi = new Kiwi(this, spawn.x, spawn.y, {
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    });

    this.bullets = this.physics.add.group({ classType: Bullet, maxSize: 200, runChildUpdate: false });
    this.weapons = LOADOUT.map((stats) =>
      stats.kind === 'bullet'
        ? new BulletWeapon(stats, this.bullets)
        : new MortarWeapon(stats, this, (x, y, r, dmg) => this.onBlast(x, y, r, dmg)),
    );
    this.slot = 0;

    this.enemyShots = this.physics.add.group({ classType: Bullet, maxSize: 60, runChildUpdate: false });
    this.enemies = this.physics.add.group({ runChildUpdate: false });
    this.spawner = new Spawner(this, this.enemies, this.obstacles, createRng(Date.now()));
    this.waves = new WaveManager({
      spawnPack: (size, spec) => this.spawner.spawnPack(size, spec, this.kiwi),
      aliveCount: () => this.enemies.countActive(true),
    });

    this.physics.add.collider(this.kiwi, this.obstacles);
    this.physics.add.collider(this.enemies, this.obstacles, (e) => (e as Enemy).onHitObstacle(this.time.now));
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.collider(this.bullets, this.obstacles, (b) => (b as Bullet).kill());
    this.physics.add.overlap(this.bullets, this.enemies, (b, e) => this.onBulletHitsEnemy(b as Bullet, e as Enemy));
    this.physics.add.overlap(this.kiwi, this.enemies, (_k, e) => this.onEnemyTouchesKiwi(e as Enemy));
    this.physics.add.collider(this.enemyShots, this.obstacles, (s) => (s as Bullet).kill());
    this.physics.add.overlap(this.kiwi, this.enemyShots, (_k, s) => this.onShotHitsKiwi(s as Bullet));

    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.startFollow(this.kiwi, true, 0.12, 0.12);

    this.input.setDefaultCursor('none');
    this.crosshair = this.add.image(0, 0, 'crosshair').setDepth(200);
    this.input.mouse?.disableContextMenu();

    this.hud = new Hud(this);
    this.weaponBar = new WeaponBar(this, this.weapons);
    this.bindWeaponKeys();
    this.waves.start(this.time.now);
    this.hud.announce('Defend the bush!', 'Rats incoming');
  }

  update(time: number): void {
    if (this.over) return;

    const pointer = this.input.activePointer;
    // Pointer world position must be recomputed each frame, since the camera moves.
    const aim = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    this.crosshair.setPosition(aim.x, aim.y);

    this.kiwi.updateControl(aim.x, aim.y, time);

    if (pointer.leftButtonDown()) {
      const muzzle = this.kiwi.muzzle();
      this.weapon.tryFire(time, muzzle, aimAngle(muzzle, aim), aim);
    }

    for (const ev of this.waves.update(time)) this.onWaveEvent(ev);
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (e.active) e.tick(this.kiwi, time);
    }

    this.hud.update(this.kiwi, this.weapon, this.waves, this.score, time);
    this.weaponBar.update(this.slot, time);
  }

  private get weapon(): Weapon {
    return this.weapons[this.slot];
  }

  private bindWeaponKeys(): void {
    const kb = this.input.keyboard!;
    const keys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const;
    this.weapons.forEach((_, i) => kb.on(`keydown-${keys[i]}`, () => (this.slot = i)));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      this.slot = cycleSlot(this.slot, dy, this.weapons.length);
    });
  }

  /** Mortar landing: damage every active enemy in the blast. */
  private onBlast(x: number, y: number, radius: number, damage: number): void {
    if (this.over) return;
    const active = (this.enemies.getChildren() as Enemy[]).filter((e) => e.active);
    for (const i of withinRadius(active, { x, y }, radius)) this.damageEnemy(active[i], damage);
  }

  private damageEnemy(enemy: Enemy, damage: number): void {
    if (!enemy.active) return;
    if (enemy.takeHit(damage, this.time.now)) {
      this.kills++;
      this.score += enemy.stats.score;
    }
  }

  private onWaveEvent(ev: WaveEvent): void {
    if (ev.type === 'waveStarted') {
      const spec = this.waves.spec!;
      const fresh = newKindsInWave(ev.wave, ENEMY_MIX).filter((m) => m.hint);
      if (fresh.length) this.hud.announce(`Wave ${ev.wave}: new predator!`, fresh.map((m) => m.hint).join('  '), 2600);
      else this.hud.announce(`Wave ${ev.wave}`, `${spec.count} predators`);
    } else {
      const bonus = WAVES.clearBonusPerWave * ev.wave;
      this.score += bonus;
      this.kiwi.health.heal(WAVES.healOnClear);
      this.hud.announce('Wave cleared!', `+${bonus} bonus · +${WAVES.healOnClear} health`, 1800);
    }
  }

  private onBulletHitsEnemy(bullet: Bullet, enemy: Enemy): void {
    if (!bullet.active || !enemy.active) return;
    const { damage, knockback, stunMs, rotation } = bullet;
    bullet.kill();
    this.damageEnemy(enemy, damage);
    if (knockback > 0) enemy.knock(rotation, knockback, stunMs, this.time.now);
  }

  private onEnemyTouchesKiwi(enemy: Enemy): void {
    if (this.over || !enemy.active) return;
    const now = this.time.now;
    if (!enemy.contact.tryUse(now)) return;
    if (this.kiwi.takeHit(enemy.contactDamage, now)) this.gameOver();
  }

  private onShotHitsKiwi(shot: Bullet): void {
    if (this.over || !shot.active) return;
    const damage = shot.damage;
    shot.kill();
    if (this.kiwi.takeHit(damage, this.time.now)) this.gameOver();
  }

  /** EnemyHost: possums throw through this. */
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number): void {
    if (this.over) return;
    const shot = this.enemyShots.get(x, y) as Bullet | null;
    shot?.fire(x, y, angle, speed, range, damage, 'pebble');
  }

  private gameOver(): void {
    this.over = true;
    this.physics.pause();
    this.kiwi.setTint(0x888888).setAlpha(1);
    this.crosshair.setVisible(false);
    this.hud.update(this.kiwi, this.weapon, this.waves, this.score, this.time.now);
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
        const obj = this.obstacles.create(x, y, key) as Phaser.Physics.Arcade.Image;
        if (key === 'log') obj.setAngle(rng() < 0.5 ? 0 : 90);
        obj.setDepth(key === 'tree' ? 20 : 5); // canopies draw over the kiwi
        const body = obj.body as Phaser.Physics.Arcade.StaticBody;
        if (key === 'tree') {
          // Only the trunk area blocks, not the whole canopy.
          const r = 40 * bodyScale;
          body.setCircle(r, 40 - r, 40 - r);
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
