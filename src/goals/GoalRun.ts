import Phaser from 'phaser';
import type { Enemy, Errand } from '../entities/Enemy';
import type { Kiwi } from '../entities/Kiwi';
import type { Pickup } from '../entities/Pickup';
import type { Difficulty } from '../config/difficulty';
import type { GoalKind } from '../config/balance';
import type { SfxName } from '../audio/sfx';
import type { Outcome } from '../systems/goals';
import type { Vec2 } from '../systems/movement';
import type { Spawner } from '../systems/Spawner';
import type { WaveSpec } from '../systems/waves';
import type { MarkKind, MarkView, PropKind, PropView } from '../view/types';
import { idOf } from '../view/ids';

/** What a goal may ask of the game scene. */
export interface GoalHost {
  readonly scene: Phaser.Scene;
  readonly kiwi: Kiwi;
  readonly now: number;
  readonly rng: () => number;
  readonly difficulty: Difficulty;
  readonly spawner: Spawner;
  readonly spec: WaveSpec;
  enemies(): Enemy[];
  /** Pots of honey lying on the map. */
  honey(): Pickup[];
  dropHoney(): void;
  eat(p: Pickup): void;
  /** A round thing nobody walks through. Removed with the goal. */
  addSolid(x: number, y: number, texture: string, radius: number): Phaser.Physics.Arcade.Image;
  say(x: number, y: number, text: string, color: string, size?: number): void;
  puff(x: number, y: number): void;
  sparkle(x: number, y: number, color: number): void;
  play(name: SfxName, at?: Vec2, gain?: number): void;
  addScore(points: number): void;
}

/** What the screen shows about a goal, besides its name and the time left. */
export interface GoalHud {
  /** Done so far, out of how many. */
  progress?: { have: number; need: number; icon: string };
  /** One small picture each: grubs on the kiwi's back, eggs in the nest. */
  pips?: { icon: string; state: 'on' | 'off' | 'alarm' | 'gone' }[];
  /** Whose health to show, under its own name. */
  target?: Enemy | null;
}

/** Points to show at the edge of the screen: gold for where to go, red for what is going wrong. */
export interface GoalArrows {
  go: Vec2[];
  alarm: Vec2[];
}

/** The place to bring things back to, shown by a sign of its own. */
export interface GoalHome {
  at: Vec2;
  /** Texture of the picture on the sign. */
  picture: string;
  /** Time to go there now. */
  call: boolean;
}

/** One goal being played: its things on the map, what predators do about them, and whether it is settled. */
export abstract class GoalRun {
  abstract readonly kind: GoalKind;
  outcome: Outcome = null;
  /** Slows the kiwi down while it carries something. */
  kiwiSpeed = 1;
  protected endsAt: number;
  private props = new Map<Phaser.GameObjects.Image, { kind: PropKind; lift: number; held: boolean }>();
  protected marks: { enemy: Enemy; kind: MarkKind }[] = [];

  constructor(
    protected host: GoalHost,
    ms: number,
    readyMs: number,
  ) {
    this.endsAt = host.now + readyMs + ms;
  }

  /** Runs once per frame while the goal is open. */
  abstract update(now: number): void;
  abstract hud(): GoalHud;
  abstract arrows(): GoalArrows;
  home(): GoalHome | null {
    return null;
  }
  /** What this predator should be doing instead of hunting the kiwi; null: hunt. */
  errand(_e: Enemy): Errand | null {
    return null;
  }
  onKill(_e: Enemy): void {}
  onKiwiHurt(): void {}

  timeLeft(now: number): number {
    return Math.max(0, this.endsAt - now);
  }

  protected timeUp(now: number): boolean {
    return now >= this.endsAt;
  }

  protected near(a: Vec2, b: Vec2, px: number): boolean {
    return Math.hypot(a.x - b.x, a.y - b.y) <= px;
  }

  /** A clear spot close to the middle of the map, but not on top of the kiwi. */
  protected centralSpot(extra: number, centre: Vec2 = { x: 1200, y: 920 }): Vec2 {
    for (let r = 0; r < 700; r += 40) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const p = { x: centre.x + Math.cos(a) * r, y: centre.y + Math.sin(a) * r };
        if (!this.near(p, this.host.kiwi, 150) && this.host.spawner.isClear(p.x, p.y, extra)) return p;
      }
    }
    return centre;
  }

  /** Puts a thing on the map. `lift`: how high it sits, in 3D units. */
  protected prop(kind: PropKind, x: number, y: number, depth = 6, lift = 0): Phaser.GameObjects.Image {
    const img = this.host.scene.add.image(x, y, `goal-${kind}`).setDepth(depth);
    this.props.set(img, { kind, lift, held: false });
    return img;
  }

  protected adopt(img: Phaser.GameObjects.Image, kind: PropKind): void {
    this.props.set(img, { kind, lift: 0, held: false });
  }

  protected lift(img: Phaser.GameObjects.Image, height: number): void {
    const p = this.props.get(img);
    if (p) p.lift = height;
  }

  /** Someone has it now: it stops shining for attention. */
  protected hold(img: Phaser.GameObjects.Image, held: boolean): void {
    const p = this.props.get(img);
    if (p) p.held = held;
  }

  protected removeProp(img: Phaser.GameObjects.Image): void {
    this.props.delete(img);
    img.destroy();
  }

  propViews(): PropView[] {
    return [...this.props].map(([img, { kind, lift, held }]) => ({ id: idOf(img), kind, held, x: img.x, y: img.y, rotation: img.rotation, lift, visible: img.visible && img.alpha > 0.3 }));
  }

  markViews(): MarkView[] {
    return this.marks.filter((m) => m.enemy.active && m.enemy.visible).map((m) => ({ id: idOf(m.enemy), x: m.enemy.x, y: m.enemy.y, kind: m.kind, radius: m.enemy.stats.radius * m.enemy.size }));
  }

  destroy(): void {
    for (const img of this.props.keys()) img.destroy();
    this.props.clear();
    this.marks = [];
  }
}
