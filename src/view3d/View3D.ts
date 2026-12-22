import * as THREE from 'three';
import type { ActorView, MapDescription, ViewEvent, WorldSnapshot } from '../view/types';
import { PX_PER_UNIT, cameraPosition, DEFAULT_RIG, groundHit, headingToYaw, toScene, toWorld } from './coords';
import { geo, toon } from './materials';
import { buildObstacle, buildPickup, buildPortal, buildProjectile } from './models';
import { buildCharacter, type CharacterId, type CharacterRig } from './characters';
import { bodyScale, motion } from './anim';
import { mergeStatic } from './merge';
import { buildScenery, LOOK, type Scenery } from './scenery';
import type { Quality } from '../view/quality';

const u = (px: number) => px / PX_PER_UNIT;

interface Fx {
  obj: THREE.Object3D;
  start: number;
  end: number;
  update(t: number): void; // t: 0 → 1
}



/**
 * The 3D view (Three.js). It draws only from plain data: the map description, each frame's snapshot
 * and the effect events. It never touches game logic, so it cannot change how the game plays.
 * Its canvas sits behind Phaser's (transparent) canvas, so the Phaser HUD and input stay on top.
 */
export class View3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private mapGroup = new THREE.Group();
  private actorGroup = new THREE.Group();
  private obstacles = new Map<number, THREE.Object3D>();
  private canopies: THREE.Object3D[] = [];
  private actors = new Map<number, THREE.Object3D>();
  private fx: Fx[] = [];
  private rings = new Map<number, Fx>();
  private scenery: Scenery | null = null;
  private crosshair: THREE.Mesh;
  private portal: THREE.Object3D | null = null;
  private now = 0;
  private lastFrame = 0;
  private shakeUntil = 0;
  private shakeAmp = 0;
  private raycaster = new THREE.Raycaster();
  /** Where the camera looks (scene units): follows the kiwi with a little lag, like the 2D camera. */
  private focus: THREE.Vector3 | null = null;
  private quality: Quality = 'high';

  constructor(parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'view3d';
    parent.prepend(this.canvas); // behind Phaser's canvas

    this.camera = new THREE.PerspectiveCamera(DEFAULT_RIG.fovDeg, 1, 0.5, 400);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.4);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera;
    s.left = -40;
    s.right = 40;
    s.top = 40;
    s.bottom = -40;
    s.near = 1;
    s.far = 160;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.mapGroup, this.actorGroup);

    this.crosshair = new THREE.Mesh(
      geo('crosshair', () => new THREE.RingGeometry(0.45, 0.6, 32)),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }),
    );
    this.crosshair.rotation.x = -Math.PI / 2;
    this.crosshair.renderOrder = 10;
    this.scene.add(this.crosshair);

    const resize = () => this.resize();
    window.addEventListener('resize', resize);
    this.resize();
    this.hide();
  }

  /** High: shadows, sharper image, full decoration. Low: no shadows, lower resolution, half the decoration. */
  setQuality(q: Quality): void {
    if (q === this.quality) return;
    this.quality = q;
    this.renderer.setPixelRatio(q === 'high' ? Math.min(window.devicePixelRatio, 1.5) : 0.75);
    this.resize();
    this.renderer.shadowMap.enabled = q === 'high';
    this.sun.castShadow = q === 'high';
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) mat.needsUpdate = true; // recompile for the shadow change
    });
    this.scenery?.setDensity(q === 'high' ? 1 : 0.5);
  }

  show(): void {
    this.canvas.style.display = 'block';
  }

  hide(): void {
    this.canvas.style.display = 'none';
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Builds the scenery for a chapter. Call once per chapter (each game scene start). */
  setMap(map: MapDescription, groundSource: CanvasImageSource | null): void {
    for (const obj of [...this.mapGroup.children]) this.mapGroup.remove(obj);
    for (const obj of [...this.actorGroup.children]) this.actorGroup.remove(obj);
    this.obstacles.clear();
    this.canopies = [];
    this.actors.clear();
    this.fx = [];
    this.rings.clear();
    this.portal = null;
    this.focus = null; // snap to the kiwi on the first frame of a chapter

    const look = LOOK[map.biome];
    this.scene.background = new THREE.Color(look.horizon);
    this.scene.fog = new THREE.Fog(look.horizon, 90, 260);
    this.hemi.color.set(look.hemi[0]);
    this.hemi.groundColor.set(look.hemi[1]);
    this.hemi.intensity = look.hemi[2];
    this.sun.color.set(look.sun[0]);
    this.sun.intensity = look.sun[1];

    const W = u(map.width);
    const H = u(map.height);
    // Ground, textured with the same tile the 2D view uses.
    const groundMat = new THREE.MeshToonMaterial({ color: groundSource ? 0xffffff : look.horizon });
    if (groundSource) {
      const tex = new THREE.CanvasTexture(groundSource as HTMLCanvasElement);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(map.width / 64, map.height / 64);
      tex.colorSpace = THREE.SRGBColorSpace;
      groundMat.map = tex;
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(W / 2, 0, H / 2);
    ground.receiveShadow = true;
    // Sky, decoration, edges and water around and on the arena.
    this.scenery = buildScenery(map);
    this.scenery.setDensity(this.quality === 'high' ? 1 : 0.5);
    this.mapGroup.add(ground, this.scenery.group);

    for (const o of map.obstacles) {
      const obj = buildObstacle(o.type, map.biome, o.w, o.h, o.id);
      mergeStatic(obj);
      const p = toScene(o.x, o.y);
      obj.position.set(p.x, 0, p.z);
      obj.rotation.y = (o.id * 1.7) % (Math.PI * 2) * (o.type === 'tree' || o.type === 'rock' ? 1 : 0); // vary trees and rocks
      this.obstacles.set(o.id, obj);
      if (obj.userData.canopy) this.canopies.push(obj);
      this.mapGroup.add(obj);
    }
    const flat = (e: { x: number; y: number; rx: number; ry: number }, color: number, y: number, opacity: number) => {
      const m = new THREE.Mesh(geo('disc', () => new THREE.CircleGeometry(1, 40)), new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.15, transparent: true, opacity }));
      m.rotation.x = -Math.PI / 2;
      m.scale.set(u(e.rx), u(e.ry), 1);
      const p = toScene(e.x, e.y, y);
      m.position.set(p.x, y, p.z);
      m.receiveShadow = true;
      this.mapGroup.add(m);
    };
    for (const e of map.ice) {
      flat(e, 0xcdeeff, 0.02, 0.9);
      // Light streaks so it reads as glossy ice.
      for (const k of [-0.3, 0.15]) {
        const streak = new THREE.Mesh(geo('streak', () => new THREE.PlaneGeometry(1, 0.12)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
        streak.rotation.set(-Math.PI / 2, 0, 0.6);
        streak.scale.set(u(e.rx) * 0.7, u(e.ry) * 0.8, 1);
        const p = toScene(e.x + e.rx * k, e.y - e.ry * k * 0.6);
        streak.position.set(p.x, 0.03, p.z);
        this.mapGroup.add(streak);
      }
    }
    for (const e of map.rockPools) flat(e, 0x2f7f9b, 0.02, 0.9);

  }

  /** Visual effect from the game: build it now, animate it in render(). */
  onEvent(e: ViewEvent): void {
    const add = (obj: THREE.Object3D, ms: number, update: (t: number) => void) => {
      this.scene.add(obj);
      const f = { obj, start: this.now, end: this.now + ms, update };
      this.fx.push(f);
      return f;
    };
    const at = (x: number, y: number, h = 0) => {
      const p = toScene(x, y, h);
      return new THREE.Vector3(p.x, h, p.z);
    };
    const basic = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    switch (e.type) {
      case 'hit': {
        const m = glow(e.tint, 1.4, 0.9);
        m.position.copy(at(e.x, e.y, 0.9));
        add(m, 160, (t) => {
          m.scale.setScalar(1.4 + t * 1.2);
          m.material.opacity = 0.9 * (1 - t);
        });
        break;
      }
      case 'death':
      case 'snowPuff': {
        const color = e.type === 'snowPuff' ? 0xffffff : 0xdddddd;
        const m = new THREE.Mesh(geo('fxPuff', () => new THREE.SphereGeometry(1, 12, 8)), basic(color, 0.7));
        m.position.copy(at(e.x, e.y, 0.6));
        add(m, 320, (t) => {
          m.scale.setScalar(0.5 + t * 1.6);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t);
        });
        break;
      }
      case 'blast': {
        const r = u(e.radius);
        const m = new THREE.Mesh(geo('fxBlast', () => new THREE.SphereGeometry(1, 20, 12)), basic(0xfff1c4, 0.7));
        m.position.copy(at(e.x, e.y, 0.2));
        add(m, 280, (t) => {
          m.scale.set(r * (0.4 + t * 0.7), r * 0.5 * (1 - t), r * (0.4 + t * 0.7));
          (m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t);
        });
        const flash = glow(0xffd890, r * 2.6, 1);
        flash.position.copy(at(e.x, e.y, 1.2));
        add(flash, 260, (t) => (flash.material.opacity = 1 - t));
        if (e.scorch) {
          const s = new THREE.Mesh(geo('disc', () => new THREE.CircleGeometry(1, 40)), basic(0x1b120a, 0.35));
          s.rotation.x = -Math.PI / 2;
          s.scale.setScalar(r * 0.55);
          s.position.copy(at(e.x, e.y, 0.03));
          add(s, 4000, (t) => ((s.material as THREE.MeshBasicMaterial).opacity = t < 0.6 ? 0.35 : 0.35 * (1 - (t - 0.6) / 0.4)));
        }
        break;
      }
      case 'shockwave': {
        const m = new THREE.Mesh(geo('fxWave', () => new THREE.TorusGeometry(1, 0.08, 8, 48)), basic(0xffd23f, 0.9));
        m.rotation.x = -Math.PI / 2;
        m.position.copy(at(e.x, e.y, 0.4));
        add(m, 400, (t) => {
          m.scale.setScalar(0.5 + u(e.radius) * t);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
        });
        const flash = glow(0xffd23f, 6, 1);
        flash.position.copy(at(e.x, e.y, 1.2));
        add(flash, 450, (t) => {
          flash.scale.setScalar(6 + u(e.radius) * 1.5 * t);
          flash.material.opacity = 1 - t;
        });
        break;
      }
      case 'lob': {
        const m = new THREE.Mesh(geo('fxEgg', () => new THREE.SphereGeometry(0.35, 12, 8)), toon(0xf4ecd8));
        m.scale.set(0.9, 1.2, 0.9);
        m.castShadow = true;
        const from = at(e.fromX, e.fromY);
        const to = at(e.toX, e.toY);
        const marker = new THREE.Mesh(geo('ringMarker', () => new THREE.RingGeometry(0.93, 1, 48)), basic(0xffd27a, 0.8));
        marker.rotation.x = -Math.PI / 2;
        marker.scale.setScalar(u(e.blastRadius));
        marker.position.set(to.x, 0.04, to.z);
        add(marker, e.ms, () => {});
        add(m, e.ms, (t) => m.position.set(from.x + (to.x - from.x) * t, 1 + Math.sin(t * Math.PI) * 4, from.z + (to.z - from.z) * t));
        break;
      }
      case 'ring': {
        const r = u(e.radius);
        const g = new THREE.Group();
        const edge = new THREE.Mesh(geo('ringEdge', () => new THREE.RingGeometry(0.95, 1, 64)), basic(e.color, 0.9));
        const fill = new THREE.Mesh(geo('disc', () => new THREE.CircleGeometry(1, 40)), basic(e.color, 0.2));
        for (const m of [edge, fill]) m.rotation.x = -Math.PI / 2;
        g.add(edge, fill);
        g.position.copy(at(e.x, e.y, 0.05));
        const start = this.now;
        const f = add(g, Math.max(50, e.untilMs - start) + 200, (t) => g.scale.setScalar(e.grow ? r * Math.min(1, 0.08 + t * 1.1) : r));
        this.rings.set(e.id, f);
        break;
      }
      case 'ringEnd': {
        const f = this.rings.get(e.id);
        if (f) f.end = this.now;
        this.rings.delete(e.id);
        break;
      }
      case 'floatText': {
        const sprite = textSprite(e.text, e.color, e.size);
        sprite.position.copy(at(e.x, e.y, 3));
        add(sprite, 1100, (t) => {
          sprite.position.y = 3 + t * 2;
          sprite.material.opacity = 1 - t;
        });
        break;
      }
      case 'shake':
        this.shakeUntil = this.now + e.ms;
        this.shakeAmp = Math.min(1.2, e.intensity * 60);
        break;
      case 'kiwiHurt':
        break; // the red screen-edge flash is part of the HUD, already on top
    }
  }

  /** Draws one frame from the game's snapshot. */
  render(s: WorldSnapshot): void {
    const dtMs = this.lastFrame ? Math.min(100, Math.max(0, s.time - this.lastFrame)) : 16;
    this.lastFrame = s.time;
    this.now = s.time;
    const seen = new Set<number>();

    this.syncCharacter(s.kiwi, 'kiwi', s.kiwi.pose, 1, dtMs, seen);
    for (const e of s.enemies) {
      // Underground (the Matriarch tunnelling): the game hides her; the 3D view shows her snow mound.
      const burrowed = e.untargetable && !e.visible;
      this.syncCharacter({ ...e, visible: e.visible || burrowed }, e.kind, burrowed ? 'burrowed' : e.pose, e.boss ? 1.15 : 1, dtMs, seen);
    }
    for (const p of s.projectiles) {
      const obj = this.ensure(p.id, `shot:${p.texture}`, () => buildProjectile(p.texture), seen);
      const pos = toScene(p.x, p.y);
      obj.position.set(pos.x, 0, pos.z);
      obj.rotation.y = headingToYaw(p.rotation);
    }
    for (const p of s.pickups) {
      const obj = this.ensure(p.id, `pickup:${p.kind}`, () => {
        const pick = buildPickup(p.kind);
        const halo = glow(p.kind === 'honey' ? 0xffd23f : p.kind === 'feather' ? 0x6fd0ff : 0xff7a3a, 2.6, 0.7);
        halo.position.y = 0.9;
        pick.add(halo);
        return pick;
      }, seen);
      const pos = toScene(p.x, p.y);
      obj.position.set(pos.x, 0, pos.z);
      obj.visible = p.visible;
      const spin = obj.userData.spin as THREE.Object3D;
      spin.rotation.y = s.time / 400;
      spin.position.y = 0.9 + Math.sin(s.time / 220) * 0.15;
    }
    for (const [id, obj] of this.actors) {
      if (!seen.has(id)) {
        this.actorGroup.remove(obj);
        this.actors.delete(id);
      }
    }

    // Portal.
    if (s.portal && !this.portal) {
      this.portal = buildPortal();
      const halo = glow(0x9b7aff, 7, 0.9);
      halo.position.y = 1.9;
      this.portal.add(halo);
      this.scene.add(this.portal);
    }
    if (this.portal) {
      if (!s.portal) {
        this.scene.remove(this.portal);
        this.portal = null;
      } else {
        const p = toScene(s.portal.x, s.portal.y);
        this.portal.position.set(p.x, 0, p.z);
        (this.portal.userData.spin as THREE.Object3D).rotation.z = s.time / 300;
        this.portal.lookAt(this.camera.position.x, 0, this.camera.position.z);
      }
    }

    // Snowdrifts: cracked ones shrink a little, broken ones go.
    for (const id of s.crackedObstacles) this.obstacles.get(id)?.scale.setScalar(0.85);
    for (const id of s.removedObstacles) {
      const o = this.obstacles.get(id);
      if (o) {
        this.mapGroup.remove(o);
        this.obstacles.delete(id);
      }
    }

    // Canopies fade when the kiwi or an enemy is under them, like in 2D.
    const movers = [s.kiwi, ...s.enemies].map((a) => toScene(a.x, a.y));
    for (const c of this.canopies) {
      const under = movers.some((m) => Math.hypot(m.x - c.position.x, m.z - c.position.z) < 2.6);
      setOpacity(c, under ? 0.35 : 1);
    }

    // Water: waves, and the tide sliding in from the sea.
    this.scenery?.update(s.time, s.tideLevel);

    // Effects.
    this.fx = this.fx.filter((f) => {
      const t = Math.min(1, (s.time - f.start) / Math.max(1, f.end - f.start));
      f.update(t);
      if (s.time >= f.end) {
        this.scene.remove(f.obj);
        return false;
      }
      return true;
    });

    // Crosshair on the ground.
    const aim = toScene(s.aim.x, s.aim.y);
    this.crosshair.position.set(aim.x, 0.06, aim.z);

    // Camera: angled, following the kiwi with a little lag (the 2D camera is switched off in 3D, so it
    // doesn't update and can't be used); plus shake.
    const k = toScene(s.kiwi.x, s.kiwi.y);
    if (!this.focus) this.focus = new THREE.Vector3(k.x, 0, k.z);
    else this.focus.lerp(new THREE.Vector3(k.x, 0, k.z), 0.12);
    const target = { x: this.focus.x, y: 0, z: this.focus.z };
    const cam = cameraPosition(target);
    const shake = s.time < this.shakeUntil ? this.shakeAmp : 0;
    this.camera.position.set(cam.x + (Math.random() - 0.5) * shake, cam.y, cam.z + (Math.random() - 0.5) * shake);
    this.camera.lookAt(target.x, 0, target.z);
    // Sun and its shadow box follow the action.
    this.sun.position.set(target.x - 25, 50, target.z - 15);
    this.sun.target.position.set(target.x, 0, target.z);

    this.renderer.render(this.scene, this.camera);
  }

  /** World point (pixels) under a screen point (pixels), for aiming. */
  screenToWorld(sx: number, sy: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2((sx / rect.width) * 2 - 1, -(sy / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = groundHit(this.raycaster.ray.origin, this.raycaster.ray.direction);
    return hit ? toWorld(hit) : null;
  }

  /** Screen point (pixels) of a world point (pixels), for HUD arrows. */
  worldToScreen(x: number, y: number): { x: number; y: number } {
    const p = toScene(x, y);
    const v = new THREE.Vector3(p.x, 0, p.z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height };
  }

  private ensure(id: number, model: string, build: () => THREE.Object3D, seen: Set<number>): THREE.Object3D {
    seen.add(id);
    let obj = this.actors.get(id);
    if (obj && obj.userData.model !== model) {
      this.actorGroup.remove(obj); // a pooled object reused for something else (e.g. a bullet of another weapon)
      obj = undefined;
    }
    if (!obj) {
      obj = build();
      obj.userData.model = model;
      this.actors.set(id, obj);
      this.actorGroup.add(obj);
    }
    return obj;
  }

  /** Places, poses and animates a character from its snapshot entry. */
  private syncCharacter(a: ActorView, id: CharacterId, pose: string, size: number, dtMs: number, seen: Set<number>): THREE.Object3D {
    const obj = this.ensure(a.id, `char:${id}`, () => {
      const rig = buildCharacter(id);
      rig.root.userData.rig = rig;
      rig.root.userData.tintTarget = rig.body;
      return rig.root;
    }, seen);
    const rig = obj.userData.rig as CharacterRig;
    const p = toScene(a.x, a.y);
    const m = motion(obj.userData.prev as { x: number; z: number } | undefined, p, dtMs);
    obj.userData.prev = { x: p.x, z: p.z };
    obj.position.set(p.x, 0, p.z);
    // A rolling ball faces where it's going; everything else faces where the game says.
    const rolling = pose.endsWith('ball') || pose.endsWith('curled');
    if (!rolling) obj.rotation.y = headingToYaw(a.rotation);
    else if (m.speed > 0.5) obj.rotation.y = m.heading;
    // Crouches and lunges are subtle in 2D; doubled here so they read from the angled camera.
    const amp = (v: number) => 1 + (v - 1) * 2;
    const sc = bodyScale(amp(a.scaleX), amp(a.scaleY));
    obj.scale.set(sc.length * size, sc.height * size, sc.width * size);
    obj.visible = a.visible && a.alpha > 0.5; // the kiwi blinks while it can't be hurt
    rig.animate({ dtMs, time: this.now, speed: m.speed, pose });
    // Hit flash and frost tint on the body.
    const body = obj.userData.tintTarget as THREE.Mesh | undefined;
    if (body) {
      const mat = body.material as THREE.MeshToonMaterial;
      if (mat.emissive) {
        mat.emissive.set(a.tint ?? 0x000000);
        mat.emissiveIntensity = a.tint === 0xffffff ? 0.9 : 0.45;
      }
    }
    // "!" before attacks, stars while dazed.
    let icon = obj.userData.icon as THREE.Sprite | undefined;
    if (a.status) {
      if (!icon || icon.userData.kind !== a.status) {
        if (icon) obj.remove(icon);
        icon = textSprite(a.status === 'alert' ? '!' : '✦✦✦', a.status === 'alert' ? '#ffd23f' : '#ffe27a', 30);
        icon.userData.kind = a.status;
        icon.position.y = rig.iconHeight;
        obj.add(icon);
        obj.userData.icon = icon;
      }
    } else if (icon) {
      obj.remove(icon);
      obj.userData.icon = undefined;
    }
    return obj;
  }
}

function setOpacity(obj: THREE.Object3D, target: number): void {
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!m || (o as THREE.Mesh).material === undefined) return;
    if (!o.userData.ownMat) {
      (o as THREE.Mesh).material = m.clone(); // fade this tree only
      o.userData.ownMat = true;
    }
    const mat = (o as THREE.Mesh).material as THREE.Material;
    mat.transparent = true;
    mat.opacity += (target - mat.opacity) * 0.25;
  });
}

const textCache = new Map<string, THREE.SpriteMaterial>();

/** A camera-facing text label (icons, floating text). */
function textSprite(text: string, color: string, size: number): THREE.Sprite {
  const key = `${text}|${color}|${size}`;
  let mat = textCache.get(key);
  if (!mat) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = `bold ${size * 2}px sans-serif`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width) + 24;
    canvas.height = size * 2 + 24;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0b1a08';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    textCache.set(key, mat);
  }
  const sprite = new THREE.Sprite(mat.clone());
  const h = size / 18;
  sprite.scale.set((h * (mat.map!.image as HTMLCanvasElement).width) / (mat.map!.image as HTMLCanvasElement).height, h, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/** Creates the 3D view; null if WebGL isn't available (then the game stays 2D). */
export function createView3D(): View3D | null {
  try {
    return new View3D(document.getElementById('game') ?? document.body);
  } catch (err) {
    console.warn('3D view unavailable, staying in 2D', err);
    return null;
  }
}

let glowTexture: THREE.CanvasTexture | null = null;

/** A soft additive light sprite: cheap glow for effects, portal and pickups. */
export function glow(color: number, size: number, opacity = 0.8): THREE.Sprite {
  if (!glowTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    glowTexture = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, blending: THREE.AdditiveBlending, transparent: true, opacity, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}
