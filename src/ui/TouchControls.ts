import Phaser from 'phaser';
import { AimStick, arrange, type Shot, Stick, walk } from '../systems/touch';
import type { Vec2 } from '../systems/movement';
import { stage } from '../view/stage';
import type { Slot } from './SlotBar';
import { INK } from './theme';

const MOVE_R = 92;
const AIM_R = 84;
/** Around a button, this much more still counts as hitting it. */
const SLACK = 12;

export interface TouchActions {
  weapons: Slot[];
  dodge: Slot;
  call: Slot;
  activeWeapon(): number;
  pickWeapon(i: number): void;
  useDodge(): void;
  useCall(): void;
  pause(): void;
  now(): number;
}

interface Pad {
  x: number;
  y: number;
  r: number;
  icon: Phaser.GameObjects.Image;
  slot: Slot | null;
  shown: boolean;
  /** Pressed this long ago (ms of game time), for a short flash. */
  hitAt: number;
  tap(): void;
}

/**
 * On-screen controls for phones and tablets. Left half: a stick that appears under the thumb. Right half: another one
 * that aims and fires, showing the weapon in use, with the other weapons, dodge, Kiwi Call around it.
 */
export class TouchControls {
  private back: Phaser.GameObjects.Graphics;
  private front: Phaser.GameObjects.Graphics;
  private move = new Stick(MOVE_R);
  private aim = new AimStick(AIM_R);
  private moveFinger: Phaser.Input.Pointer | null = null;
  private aimFinger: Phaser.Input.Pointer | null = null;
  private aimIcon: Phaser.GameObjects.Image;
  private order: number[] = [];
  private swaps: Pad[];
  private dodge: Pad;
  private call: Pad;
  private menu: Pad;

  constructor(
    private scene: Phaser.Scene,
    private act: TouchActions,
  ) {
    const fix = <T extends Phaser.GameObjects.Graphics | Phaser.GameObjects.Image>(o: T, d: number) => o.setScrollFactor(0).setDepth(d) as T;
    this.back = fix(scene.add.graphics(), 96);
    this.front = fix(scene.add.graphics(), 98);
    const pad = (r: number, slot: Slot | null, tap: () => void): Pad => ({ x: 0, y: 0, r, icon: fix(scene.add.image(0, 0, '__DEFAULT').setVisible(false), 97), slot, shown: true, hitAt: -1e9, tap });
    this.aimIcon = fix(scene.add.image(0, 0, '__DEFAULT').setVisible(false), 99);
    this.swaps = act.weapons.slice(1).map((_, i) => pad(40, null, () => act.pickWeapon(this.order[i + 1])));
    this.dodge = pad(48, act.dodge, () => act.useDodge());
    this.call = pad(45, act.call, () => act.useCall());
    this.menu = pad(36, null, () => act.pause());

    const down = (p: Phaser.Input.Pointer) => this.down(p);
    const letGo = () => this.letGo();
    scene.input.on('pointerdown', down);
    // Fingers lifted while the game is frozen are never reported, so start clean.
    scene.events.on(Phaser.Scenes.Events.PAUSE, letGo);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', down);
      scene.events.off(Phaser.Scenes.Events.PAUSE, letGo);
    });
    this.place();
  }

  /** Where to walk: length 0 to 1. */
  get walking(): Vec2 {
    return walk(this.move.value);
  }

  shot(): Shot {
    return this.aim.shot(this.act.now());
  }

  fired(): void {
    this.aim.fired();
  }

  private get pads(): Pad[] {
    return [...this.swaps, this.dodge, this.call, this.menu];
  }

  private down(p: Phaser.Input.Pointer): void {
    if (p === this.moveFinger) this.dropMove();
    if (p === this.aimFinger) this.dropAim();
    const hit = this.pads.find((b) => b.shown && Math.hypot(p.x - b.x, p.y - b.y) <= b.r + SLACK);
    if (hit) {
      hit.hitAt = this.act.now();
      hit.tap();
      return;
    }
    if (p.x < this.scene.scale.width * 0.45) {
      if (this.moveFinger) return;
      this.moveFinger = p;
      this.move.press(p.x, p.y);
    } else if (!this.aimFinger) {
      this.aimFinger = p;
      this.aim.start(p.x, p.y, this.act.now());
    }
  }

  private dropMove(): void {
    this.moveFinger = null;
    this.move.release();
  }

  private dropAim(): void {
    this.aimFinger = null;
    this.aim.end(this.act.now());
  }

  private letGo(): void {
    this.dropMove();
    this.aimFinger = null;
    this.aim.cancel();
  }

  /** Reads the fingers. Call before asking where to walk or shoot. */
  read(): void {
    if (this.moveFinger) this.moveFinger.isDown ? this.move.move(this.moveFinger.x, this.moveFinger.y) : this.dropMove();
    if (this.aimFinger) this.aimFinger.isDown ? this.aim.move(this.aimFinger.x, this.aimFinger.y) : this.dropAim();
  }

  private rest = { move: { x: 0, y: 0 }, aim: { x: 0, y: 0 } };

  /** Positions, counted from the corners the thumbs reach, clear of notch and home bar. */
  private place(): void {
    const { width, height } = this.scene.scale;
    const { safe } = stage();
    const l = Math.max(safe.left, 18);
    const r = width - Math.max(safe.right, 18);
    const b = height - Math.max(safe.bottom, 12);
    this.rest = { move: { x: l + 138, y: b - 132 }, aim: { x: r - 118, y: b - 118 } };
    const at = (p: Pad, x: number, y: number) => ((p.x = x), (p.y = y));
    at(this.dodge, r - 286, b - 66);
    at(this.call, r - 262, b - 184);
    const spots = [[r - 152, b - 266], [r - 48, b - 266], [r - 256, b - 298]];
    this.swaps.forEach((p, i) => at(p, spots[i][0], spots[i][1]));
    at(this.menu, r - 38, Math.max(safe.top, 10) + 38);
  }

  /** Draws everything where it is now. */
  update(): void {
    this.place();
    const now = this.act.now();
    const { weapons } = this.act;
    const active = this.act.activeWeapon();
    this.order = arrange(this.order, active, weapons.flatMap((w, i) => (w.visible?.() ?? true ? [i] : [])));
    this.swaps.forEach((p, i) => (p.slot = weapons[this.order[i + 1]] ?? null));
    for (const p of this.swaps) p.shown = !!p.slot;

    const [g, f] = [this.back.clear(), this.front.clear()];
    this.stick(this.move, this.rest.move, 42, 0x7fc4ff);
    this.stick(this.aim, this.rest.aim, 47, 0xe2452f);
    const knob = this.aim.held ? this.aim.knob : this.rest.aim;
    this.picture(this.aimIcon, weapons[active]?.icon(), knob.x, knob.y, 66, 1);
    this.ring(knob.x, knob.y, 47, weapons[active], now);

    for (const p of this.pads) {
      p.icon.setVisible(false);
      if (!p.shown) continue;
      const pressed = now - p.hitAt < 130;
      g.fillStyle(pressed ? 0x4a3a1e : INK, 0.62).fillCircle(p.x, p.y, p.r);
      g.lineStyle(2, 0xe8d9b0, 0.45).strokeCircle(p.x, p.y, p.r);
      if (p === this.menu) {
        f.fillStyle(0xefe6d2, 0.95).fillRect(p.x - 10, p.y - 12, 7, 24).fillRect(p.x + 3, p.y - 12, 7, 24);
        continue;
      }
      if (!p.slot) continue;
      const ready = p.slot.progress(now) >= 1 || !!p.slot.color;
      this.picture(p.icon, p.slot.icon(), p.x, p.y, p.r * 1.42, ready ? 1 : 0.5);
      this.ring(p.x, p.y, p.r, p.slot, now);
    }
  }

  private stick(s: Stick, rest: Vec2, knobR: number, color: number): void {
    const g = this.back;
    const base = s.held ? s.base : rest;
    const knob = s.held ? s.knob : rest;
    // Dark glass under light lines, so it shows on snow as well as in the forest.
    g.fillStyle(INK, s.held ? 0.38 : 0.26).fillCircle(base.x, base.y, s.radius);
    g.lineStyle(3, s === this.aim ? 0xff7a68 : 0xffffff, s.held ? 0.8 : 0.5).strokeCircle(base.x, base.y, s.radius);
    g.fillStyle(color, s.held ? 0.95 : 0.72).fillCircle(knob.x, knob.y, knobR);
    g.lineStyle(3, 0xffffff, s.held ? 0.95 : 0.7).strokeCircle(knob.x, knob.y, knobR);
  }

  private picture(img: Phaser.GameObjects.Image, tex: string | undefined, x: number, y: number, size: number, alpha: number): void {
    const has = !!tex && this.scene.textures.exists(tex);
    img.setVisible(has);
    if (has) img.setTexture(tex).setDisplaySize(size, size).setPosition(x, y).setAlpha(alpha);
  }

  /** Round the rim: how far a weapon or ability has recharged; a pulse when something special is ready. */
  private ring(x: number, y: number, r: number, slot: Slot | undefined, now: number): void {
    if (!slot) return;
    const p = Phaser.Math.Clamp(slot.progress(now), 0, 1);
    const f = this.front;
    if (p < 1) {
      f.lineStyle(5, slot.color ?? 0xf4cd86, 0.95).beginPath();
      f.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p).strokePath();
    } else if (slot.readyColor) {
      f.lineStyle(5, slot.readyColor, 0.5 + 0.5 * Math.sin(now / 160)).strokeCircle(x, y, r + 3);
    }
  }
}
