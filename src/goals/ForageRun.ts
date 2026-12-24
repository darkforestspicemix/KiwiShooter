import type Phaser from 'phaser';
import { GOALS, WORLD } from '../config/balance';
import { t } from '../i18n';
import { Forage, Trail } from '../systems/goals';
import type { Vec2 } from '../systems/movement';
import { pickSpawnPoint } from '../systems/spawnPoint';
import { GoalRun, type GoalArrows, type GoalHome, type GoalHost, type GoalHud } from './GoalRun';

const F = GOALS.forage;

/** Night Foraging: grubs lie about in the dark. The kiwi leads up to five at a time home to its burrow. */
export class ForageRun extends GoalRun {
  readonly kind = 'forage';
  private rules: Forage;
  private burrow: Phaser.Physics.Arcade.Image;
  private grubs: { img: Phaser.GameObjects.Image; from: number; turn: number }[] = [];
  private following: Phaser.GameObjects.Image[] = [];
  private trail = new Trail(F.trailGapPx);
  private nextGrowth = 0;
  private toldFullAt = -Infinity;

  constructor(host: GoalHost) {
    super(host, F.seconds * 1000 * host.difficulty.goalTime, GOALS.readyMs);
    this.rules = new Forage(Math.round(F.need * host.difficulty.goalNeed), F.carry, F.slowPerGrub);
    const at = this.centralSpot(30);
    this.burrow = host.addSolid(at.x, at.y, 'goal-burrow', 34);
    this.adopt(this.burrow, 'burrow');
    while (this.grubs.length < F.onMap && this.grow()) {
      /* as many as fit */
    }
  }

  get need(): number {
    return this.rules.need;
  }

  update(now: number): void {
    const { kiwi } = this.host;
    this.trail.push(kiwi);
    for (const g of [...this.grubs]) {
      g.img.setRotation(g.turn + Math.sin(now / 260 + g.turn * 5) * 0.25); // they wriggle
      if (now >= g.from && this.near(g.img, kiwi, F.reachPx)) this.pick(g, now);
    }
    this.following.forEach((img, i) => {
      const p = this.trail.at(i);
      const ahead = i === 0 ? kiwi : this.following[i - 1];
      img.setPosition(p.x, p.y).setRotation(Math.atan2(ahead.y - p.y, ahead.x - p.x));
    });
    if (this.rules.carried > 0 && this.near(this.burrow, kiwi, F.burrowReachPx)) this.deliver();
    if (now >= this.nextGrowth) {
      this.nextGrowth = now + F.regrowMs;
      // Never more than are still needed: the last few are worth a walk.
      if (this.grubs.length < Math.min(F.onMap, this.rules.need - this.rules.delivered - this.rules.carried)) this.grow();
    }
    this.kiwiSpeed = this.rules.speedMul;
    this.outcome = this.rules.outcome(this.timeUp(now));
  }

  onKiwiHurt(): void {
    const n = this.rules.spill(Math.max(1, Math.round(F.spill * this.host.difficulty.goalNeed)));
    for (let i = 0; i < n; i++) {
      const img = this.following.pop()!;
      this.hold(img, false);
      const a = this.host.rng() * Math.PI * 2;
      const r = 50 + this.host.rng() * 30;
      const [x, y] = [clamp(this.host.kiwi.x + Math.cos(a) * r, WORLD.width), clamp(this.host.kiwi.y + Math.sin(a) * r, WORLD.height)];
      this.host.scene.tweens.add({ targets: img, x, y, duration: 260, ease: 'Quad.Out' });
      this.grubs.push({ img, from: this.host.now + F.spillGraceMs, turn: a });
    }
    if (n) this.host.say(this.host.kiwi.x, this.host.kiwi.y - 50, `−${n}`, '#ff9a7a', 22);
  }

  hud(): GoalHud {
    return {
      progress: { have: this.rules.delivered, need: this.rules.need, icon: 'icon-grub' },
      pips: Array.from({ length: F.carry }, (_, i) => ({ icon: 'icon-grub', state: i < this.rules.carried ? 'on' : 'off' })),
    };
  }

  arrows(): GoalArrows {
    const { kiwi } = this.host;
    if (this.enough) return { go: [], alarm: [] };
    const near = [...this.grubs].sort((a, b) => dist(a.img, kiwi) - dist(b.img, kiwi)).slice(0, 2).map((g) => g.img);
    return { go: near, alarm: [] };
  }

  /** The burrow is hard to spot at night, so its sign is there from the start. */
  home(): GoalHome {
    return { at: this.burrow, picture: 'icon-burrow', call: this.enough };
  }

  /** A full load, or all that is still needed: nothing left to do but go home. */
  private get enough(): boolean {
    return this.rules.carried >= F.carry || this.rules.carried + this.rules.delivered >= this.rules.need;
  }

  private pick(g: { img: Phaser.GameObjects.Image }, now: number): void {
    const { host } = this;
    if (!this.rules.take()) {
      if (now - this.toldFullAt > 3000) {
        this.toldFullAt = now;
        host.say(host.kiwi.x, host.kiwi.y - 50, t('Full! Take them home'), '#ffe27a', 20);
      }
      return;
    }
    this.grubs = this.grubs.filter((o) => o !== g);
    this.following.push(g.img);
    this.hold(g.img, true);
    host.sparkle(g.img.x, g.img.y, 0xffe9b0);
    host.play('pickup', undefined, 0.5 + 0.1 * this.rules.carried);
  }

  private deliver(): void {
    const n = this.rules.deliver();
    for (const img of this.following) this.removeProp(img);
    this.following = [];
    this.host.addScore(n * F.scorePerGrub * (n === F.carry ? 2 : 1)); // a full load counts double
    this.host.sparkle(this.burrow.x, this.burrow.y, 0x9dff7a);
    this.host.say(this.burrow.x, this.burrow.y - 60, `+${n}`, '#9dff7a', 28);
    this.host.play('powerUp');
  }

  /** A small patch of grubs in a clear spot, a walk away from the burrow. Returns whether there was room. */
  private grow(): boolean {
    const { host } = this;
    const { spawner, rng } = host;
    const spot = pickSpawnPoint(rng, { width: WORLD.width, height: WORLD.height, margin: 90 }, this.burrow, F.minFromBurrow, (p) => dist(p, this.burrow) <= F.maxFromBurrow && !this.near(p, host.kiwi, 120) && spawner.isClear(p.x, p.y, -30), 60);
    if (!spot) return false;
    const n = Math.min(1 + Math.floor(rng() * F.clusterMax), F.onMap - this.grubs.length);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const p = i ? { x: spot.x + Math.cos(a) * 46, y: spot.y + Math.sin(a) * 46 } : spot;
      if (i && !spawner.isClear(p.x, p.y, -40)) continue;
      const img = this.prop('grub', p.x, p.y, 23); // above the night
      img.setAlpha(0);
      host.scene.tweens.add({ targets: img, alpha: 1, duration: 350 });
      this.grubs.push({ img, from: host.now + 300, turn: a });
    }
    return true;
  }
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, size: number) => Math.min(size - 50, Math.max(50, v));
