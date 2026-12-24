import * as THREE from 'three';
import { hurtAmount } from './fxTime';
import type { ActorView, MapDescription, SoftBlast, ViewEvent, WorldSnapshot } from '../view/types';
import { PX_PER_UNIT, cameraPosition, DEFAULT_RIG, groundHit, headingToYaw, PHONE_RIG, pushToGround, toScene, toWorld } from './coords';
import { geo, isShared } from './materials';
import { beetleShell, heatPool, tongue } from './arsenal';
import { inkBlob, inkPool } from './oddments';
import { buildBolt, buildLob, buildMark, buildPickup, buildPortal, buildProp, buildProjectile, isBolt, shotColor } from './models';
import { buildCharacter, type CharacterId, type CharacterRig } from './characters';
import { bodyScale, motion } from './anim';
import { buildScenery, sculptedObstacle, type Scenery } from './scenery';
import { Air, cloudTexture, environment, Lens, MOOD, type Mood } from './atmosphere';
import { Particles } from './particles';
import { SHARED } from './pbr';
import { glow, glowMap, scorchTexture } from './glow';
import { Sandstorm } from './sandstorm';
import { Terrain, fallingRock, lavaPool, leafBurst, lightning } from './terrain';
import { charge, jet, mudStain, ringWave, setRingWave, skyBolt, wetSamples } from './waterworks';
import { JELLYFISH, type EnemyKind, ENEMIES } from '../config/balance';
import { createRng } from '../systems/rng';
import { pixelRatio, ResolutionScaler, type Quality } from '../view/quality';
import { isTouch, onStage, stage } from '../view/stage';
import { castOf, CHAPTERS, type Biome, type ChapterDef } from '../config/chapters';
import { hasPlace, loadCharacters, loadPlace, model } from './assets';

const u = (px: number) => px / PX_PER_UNIT;

interface Fx {
  obj: THREE.Object3D;
  start: number;
  end: number;
  update(t: number): void; // t: 0 → 1
}

/** Every skinned model has its own bone texture on the graphics card. */
function freeBones(obj: THREE.Object3D): void {
  obj.traverse((o) => (o as THREE.SkinnedMesh).skeleton?.dispose());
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
  private portals: THREE.Object3D[] = [];
  private terrain: Terrain | null = null;
  private sandstorm: Sandstorm | null = null;
  /** Extra lamps for the maps that need them: lava, and shots in the dark. Hidden (and free) elsewhere. */
  private spots = Array.from({ length: 3 }, () => new THREE.PointLight(0xffffff, 0, 17, 1.7));
  private night = 0;
  private dark = false;
  /** Lightning lighting up the whole sky, 1 fading to 0; `sheet`: when some far away does so next. */
  private sky = 0;
  private sheet = 0;
  private now = 0;
  private lastFrame = 0;
  private shakeUntil = 0;
  private shakeAmp = 0;
  private raycaster = new THREE.Raycaster();
  /** Where the camera looks (scene units): follows the kiwi with a little lag, like the 2D camera. */
  private focus: THREE.Vector3 | null = null;
  private quality: Quality = 'high';
  private scaler = new ResolutionScaler();
  /** Resizing clears the canvas, so it waits until just before the next frame is drawn. */
  private resizeDue = false;
  private readonly touch = isTouch();
  private readonly rig = this.touch ? PHONE_RIG : DEFAULT_RIG;
  /** Who can turn up on this map. */
  private cast: readonly CharacterId[] = [];
  private back: THREE.DirectionalLight;
  private flash: THREE.PointLight;
  /** Follows the kiwi, so its face reads even in deep shade. */
  private lantern = new THREE.PointLight(0xffcf9a, 55, 20, 1.6);
  private flashUntil = 0;
  private sparks = new Particles(700, 'spark');
  private smoke = new Particles(260, 'smoke');
  private lens: Lens;
  private air: Air | null = null;
  private mood: Mood = MOOD.bush;
  private biome: MapDescription['biome'] = 'bush';
  private hurtAt = -1e9;
  private kiwiRig: CharacterRig | null = null;
  /** Quality and map combinations already drawn once in full; see warmUp. */
  private warm = new Set<string>();

  constructor(parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; // Low quality; High uses the lens' own film curve
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'view3d';
    parent.prepend(this.canvas); // behind Phaser's canvas

    this.camera = new THREE.PerspectiveCamera(DEFAULT_RIG.fovDeg, 1, 0.5, 400);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.back = new THREE.DirectionalLight(0xffffff, 1);
    this.flash = new THREE.PointLight(0xffb050, 0, 22, 1.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.touch ? 1024 : 2048, this.touch ? 1024 : 2048);
    const s = this.sun.shadow.camera;
    s.left = -34;
    s.right = 34;
    s.top = 30;
    s.bottom = -30;
    s.near = 1;
    s.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 2.5;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.back, this.back.target, this.flash, this.lantern, ...this.spots, this.mapGroup, this.actorGroup, this.smoke.points, this.sparks.points);
    this.lens = new Lens(this.renderer, this.scene, this.camera);

    onStage(() => this.resize());
    this.resize();
    this.hide();
  }

  /** High: shadows, sharper image, full decoration. Low: no shadows, lower resolution, half the decoration. */
  setQuality(q: Quality): void {
    if (q === this.quality) return;
    this.quality = q;
    this.resize();
    this.renderer.shadowMap.enabled = q === 'high';
    this.sun.castShadow = q === 'high';
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) mat.needsUpdate = true; // recompile for the shadow change
    });
    this.scenery?.setDensity(q === 'high' ? 1 : 0.5);
  }

  /** Pixels per CSS pixel: sharp on High without drowning 4K screens. */
  private ratio(): number {
    const { cssWidth, cssHeight } = stage();
    // A phone's screen is small and dense: at a computer's Low it would be a blur.
    if (this.quality === 'low') return this.touch ? pixelRatio(cssWidth, cssHeight, window.devicePixelRatio, 1.25, 700_000) : 0.75;
    const dense = this.touch ? pixelRatio(cssWidth, cssHeight, window.devicePixelRatio, 2, 1_200_000) : pixelRatio(cssWidth, cssHeight, window.devicePixelRatio, 1.5);
    return dense * this.scaler.scale;
  }

  /** Call every frame with its real duration: lowers the resolution on High if the graphics card can't keep up. */
  adaptResolution(frameMs: number): void {
    if (this.quality === 'high' && this.scaler.push(frameMs)) this.resizeDue = true;
  }

  /** Gets a map and everyone on it ready. They must be here before the map is shown. */
  async prepare(chapter: ChapterDef): Promise<void> {
    await Promise.all([loadCharacters(castOf(chapter)), loadPlace(chapter.biome)]);
  }

  has(chapter: ChapterDef): boolean {
    return hasPlace(chapter.biome) && castOf(chapter).every((id) => model(id));
  }

  /** A push of the thumb, as a direction in the world. */
  pushToWorld(v: { x: number; y: number }): { x: number; y: number } {
    return pushToGround(v, this.rig);
  }

  show(): void {
    this.canvas.style.display = 'block';
  }

  hide(): void {
    this.canvas.style.display = 'none';
  }

  private resize(): void {
    const { cssWidth: w, cssHeight: h } = stage();
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.setSize(w, h, true);
    this.lens?.setSize(w, h, this.ratio());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Builds the scenery for a chapter. Call once per chapter (each game scene start). */
  setMap(map: MapDescription): void {
    this.mapGroup.traverse((o) => {
      const m = o as THREE.InstancedMesh;
      if (m.isInstancedMesh) m.dispose(); // where its copies stand
      // Pools and ground were cut out for the old map alone; models and cached shapes are used again.
      if (m.isMesh && m.geometry.type !== 'BufferGeometry' && !isShared(m.geometry)) m.geometry.dispose();
    });
    for (const obj of [...this.mapGroup.children]) this.mapGroup.remove(obj);
    for (const obj of [...this.actorGroup.children]) this.release(obj);
    for (const f of this.fx) this.unmake(f.obj);
    for (const p of this.portals) this.scene.remove(p);
    this.air?.dispose();
    this.obstacles.clear();
    this.canopies = [];
    this.actors.clear();
    this.fx = [];
    this.rings.clear();
    this.sparks.clear();
    this.smoke.clear();
    this.portals = [];
    this.kiwiRig = null;
    this.focus = null; // snap to the kiwi on the first frame of a chapter
    // The game clock restarts at 0 with each map, so times from the last one would lie in the future:
    // the hurt effect, screen shake and flash would run wild until the clock caught up.
    this.now = this.lastFrame = this.shakeUntil = this.flashUntil = this.sky = this.sheet = 0;
    this.hurtAt = -1e9;

    this.biome = map.biome;
    this.cast = castOf(CHAPTERS.find((c) => c.biome === map.biome) ?? CHAPTERS[0]);
    const mood = (this.mood = MOOD[map.biome]);
    this.scene.background = new THREE.Color(mood.fog);
    this.scene.fog = new THREE.FogExp2(mood.fog, mood.fogDensity);
    this.scene.environment?.dispose();
    this.scene.environment = environment(this.renderer, mood);
    this.scene.environmentIntensity = 0.75;
    this.hemi.color.set(mood.hemi[0]);
    this.hemi.groundColor.set(mood.hemi[1]);
    this.hemi.intensity = mood.hemi[2];
    this.sun.color.set(mood.sun[0]);
    this.sun.intensity = mood.sun[1];
    this.back.color.set(mood.back[0]);
    this.back.intensity = mood.back[1];
    SHARED.uRim.value.setRGB(...mood.rim);
    this.lantern.intensity = mood.lantern;
    this.lantern.distance = mood.dark ?? 20;
    this.lantern.color.set(mood.dark ? 0xcfe6ff : 0xffcf9a);
    const lit = map.cracks.length > 0 || map.lamps.length > 0;
    for (const l of this.spots) l.visible = lit;
    this.terrain = map.cracks.length || map.piles.length || map.lamps.length || map.vents.length ? new Terrain(map, lit ? this.spots : []) : null;
    if (this.terrain) this.mapGroup.add(this.terrain.group);
    this.lens.setMood(mood);
    this.renderer.toneMappingExposure = mood.grade.exposure * 1.05;

    this.scenery = buildScenery(map);
    this.scenery.setDensity(this.quality === 'high' ? 1 : 0.5);
    this.air = new Air(mood, { w: u(map.width), h: u(map.height) }, createRng(map.width + 3));
    this.mapGroup.add(this.scenery.group, this.air.group);
    this.sandstorm = map.biome === 'desert' ? new Sandstorm() : null;
    if (this.sandstorm) this.mapGroup.add(this.sandstorm.group);
    for (const o of map.obstacles) {
      const obj = sculptedObstacle(o.type, map.biome, o.w, o.h, o.id);
      const p = toScene(o.x, o.y);
      obj.position.set(p.x, 0, p.z);
      this.obstacles.set(o.id, obj);
      if (obj.userData.canopy) this.canopies.push(obj);
      this.mapGroup.add(obj);
    }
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
      case 'leaves': {
        const { obj, update } = leafBurst(e.n, 1100);
        obj.position.copy(at(e.x, e.y));
        update(0);
        add(obj, 1100, update);
        this.smoke.burst({ n: 6, at: at(e.x, e.y, 0.5), color: 0x8a5a28, speed: 3, up: 1.5, size: 1.5, grow: 1.4, life: 600, alpha: 0.4, gravity: 0, drag: 3 }, this.now);
        break;
      }
      case 'spark': {
        const color = shotColor('glowbolt');
        const m = lightning(e.path, color, e.from);
        if (e.from) {
          this.light(at(e.path[1].x, e.path[1].y, 2), 0x8ac8ff, 40, 200);
          const hit = glow(0x3a8cff, 4.5, 0.9);
          hit.material.depthTest = false;
          hit.position.copy(at(e.path[1].x, e.path[1].y, 1.1));
          add(hit, 220, (t) => (hit.material.opacity = 0.9 * (1 - t)));
        }
        add(m, 240, (t) => ((m.material as THREE.MeshBasicMaterial).opacity = (1 - t * t) * (!e.from && Math.random() < 0.3 ? 0.4 : 1)));
        for (const p of e.path.slice(1)) this.sparks.burst({ n: 7, at: at(p.x, p.y, 1), color, speed: 5, up: 3, size: 0.15, life: 300, gain: 3, gravity: 8 }, this.now);
        break;
      }
      case 'zap': {
        // The whole circle is live for a moment.
        const r = u(e.radius);
        const p = at(e.x, e.y);
        const c = charge();
        c.position.set(p.x, 0.09, p.z);
        c.scale.setScalar(r);
        add(c, 620, (t) => (c.material.uniforms.uT.value = t));
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.random();
          const arc = lightning([{ x: e.x, y: e.y }, { x: e.x + Math.cos(a) * e.radius, y: e.y + Math.sin(a) * e.radius }], 0x5ac0ff);
          add(arc, 200 + 40 * i, () => ((arc.material as THREE.MeshBasicMaterial).opacity = Math.random() < 0.35 ? 0.2 : 1));
        }
        const flash = glow(0x8ad0ff, r * 2.4, 0.9);
        flash.material.depthTest = false;
        flash.position.copy(p).setY(1);
        add(flash, 260, (t) => (flash.material.opacity = 0.9 * (1 - t)));
        this.sparks.burst({ n: 26, at: p.clone().setY(0.5), color: 0x9adcff, speed: r * 3, up: 6, size: 0.16, life: 480, gain: 3, gravity: 15, drag: 1 }, this.now);
        this.light(p, 0x8ac8ff, 80, 280);
        break;
      }
      case 'tongue': {
        const m = tongue();
        const { rope, tip } = m.userData as Record<'rope' | 'tip', THREE.Object3D>;
        const from = at(e.x, e.y);
        const to = at(e.toX, e.toY);
        const [dx, dz] = [to.x - from.x, to.z - from.z];
        const long = Math.hypot(dx, dz);
        m.position.set(from.x + (dx / long) * 1.1, 1.05, from.z + (dz / long) * 1.1);
        m.rotation.y = Math.atan2(-dz, dx);
        const reach = Math.max(0.5, long - 1.1);
        add(m, e.ms, (t) => {
          const k = Math.sin(Math.min(1, t) * Math.PI) ** 0.6;
          rope.scale.set(Math.max(0.01, reach * k), 1 + 0.12 * Math.sin(t * 40), 1);
          tip.position.x = reach * k;
        });
        break;
      }
      case 'fuse': {
        const m = beetleShell();
        const { skin, hot } = m.userData as { skin: THREE.MeshStandardMaterial; hot: THREE.Sprite };
        m.position.copy(at(e.x, e.y));
        let next = 0;
        add(m, e.ms, (t) => {
          const beat = 0.5 + 0.5 * Math.sin(t * t * 60);
          m.scale.setScalar(1 + 0.25 * t + 0.10 * beat);
          m.rotation.y = Math.sin(this.now / 18) * 0.12 * t;
          skin.emissiveIntensity = 0.2 + 2.6 * t * beat;
          hot.scale.setScalar(2 + 2.4 * t * beat);
          if (this.now > next) {
            next = this.now + 40;
            this.sparks.burst({ n: 2, at: m.position.clone().setY(0.7), color: 0xffb030, speed: 2.4, up: 5, size: 0.15, life: 340, gain: 3, gravity: 10 }, this.now);
          }
        });
        break;
      }
      case 'gush': {
        const r = u(e.radius);
        const p = at(e.x, e.y);
        const j = jet();
        j.position.copy(p).setY(0.2);
        j.scale.set(r * 0.42, 0.85, r * 0.42);
        add(j, 620, (t) => (j.material.uniforms.uH.value = t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.35) / 0.65) ** 0.7));
        const foam = new THREE.Mesh(geo('ringEdge', () => new THREE.RingGeometry(0.95, 1, 64)), basic(0xe8faff, 0.9));
        foam.rotation.x = -Math.PI / 2;
        foam.position.copy(p).setY(0.12);
        add(foam, 420, (t) => {
          foam.scale.setScalar(r * (0.3 + 0.75 * t));
          (foam.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
        });
        this.smoke.burst({ n: 22, at: p.clone().setY(0.6), color: 0xf6fcff, speed: r * 2.4, up: 10, size: 0.42, life: 850, alpha: 0.95, gravity: 19, drag: 0.4, spread: r * 0.4 }, this.now);
        this.smoke.burst({ n: 7, at: p.clone().setY(0.6), color: 0xffffff, speed: r, up: 2.4, size: r * 0.6, grow: 1.5, life: 900, alpha: 0.4, gravity: -0.5, drag: 2.4, spread: r * 0.4 }, this.now);
        break;
      }
      case 'bolt': {
        const r = u(e.radius);
        const p = at(e.x, e.y);
        const m = skyBolt();
        m.position.copy(p);
        add(m, 420, (t) => {
          // Bright, a dip, bright again, gone: how a real one looks.
          m.material.opacity = t < 0.18 ? 1 : t < 0.32 ? 0.3 : Math.max(0, 1 - (t - 0.32) / 0.68) ** 1.6;
        });
        const c = charge();
        c.position.set(p.x, 0.09, p.z);
        c.scale.setScalar(r);
        add(c, e.puddle ? 900 : 380, (t) => (c.material.uniforms.uT.value = t));
        const flash = glow(0xbcd0ff, r * 2.6, 1);
        flash.material.depthTest = false;
        flash.position.copy(p).setY(1);
        add(flash, 300, (t) => (flash.material.opacity = 1 - t));
        this.sparks.burst({ n: 26, at: p.clone().setY(0.4), color: 0xaecbff, speed: r * 3.2, up: 7, size: 0.17, life: 520, gain: 3, gravity: 16, drag: 1 }, this.now);
        this.smoke.burst({ n: 8, at: p.clone().setY(0.4), color: e.puddle ? 0xdcecf4 : 0x6a7068, speed: r * 1.4, up: e.puddle ? 6 : 2, size: e.puddle ? 0.5 : 1.4, grow: 1.2, life: 700, alpha: 0.6, gravity: e.puddle ? 14 : -0.5, drag: 1.5, spread: r * 0.5 }, this.now);
        this.light(p, 0xa8c0ff, 130, 340);
        this.sky = 1;
        if (!e.puddle) {
          const s = new THREE.Mesh(geo('scorch', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: scorchTexture(), color: 0x07090a, transparent: true, opacity: 0.7, depthWrite: false }));
          s.rotation.set(-Math.PI / 2, 0, (e.x + e.y) % 6);
          s.scale.setScalar(r * 0.6);
          s.position.copy(at(e.x, e.y, 0.03));
          add(s, 3200, (t) => ((s.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.min(1, (1 - t) * 2)));
        }
        break;
      }
      case 'splat': {
        const r = u(e.radius);
        const p = at(e.x, e.y, 0.7);
        const m = mudStain(r * 0.85);
        m.position.x = p.x;
        m.position.z = p.z;
        add(m, 1500, (t) => (m.material.opacity = 0.9 * Math.min(1, (1 - t) * 2)));
        this.smoke.burst({ n: 11, at: p, color: 0x5a361c, speed: r * 2.2, up: 5, size: 0.42, life: 520, alpha: 1, gravity: 19, drag: 0.6, spread: 0.3 }, this.now);
        this.smoke.burst({ n: 4, at: p, color: 0x7a4e2c, speed: r * 1.2, up: 1.5, size: 1.2, grow: 1.2, life: 380, alpha: 0.6, gravity: 2, drag: 2 }, this.now);
        break;
      }
      case 'cloud': {
        const r = u(e.radius);
        if (e.look === 'lava') {
          const pool = lavaPool(r, r);
          const heat = heatPool(r, 0xff5a14);
          const g = new THREE.Group();
          g.add(pool, heat);
          g.position.copy(at(e.x, e.y, 0.02));
          g.traverse((o) => (o.renderOrder = 2));
          let next = 0;
          add(g, e.ms, (t) => {
            const k = Math.min(1, t * 12, (1 - t) * 6);
            pool.scale.setScalar(Math.max(0.01, r * 1.14 * (0.3 + 0.7 * k)));
            heat.material.opacity = 0.5 * k;
            if (this.now < next) return;
            next = this.now + 70;
            this.sparks.burst({ n: 1, at: g.position.clone().setY(0.2), color: Math.random() < 0.5 ? 0xff6a1e : 0xffb040, speed: 0.7, up: 3.4, size: 0.22, life: 700, gain: 2.6, gravity: 1, spread: r * 0.75 }, this.now);
          });
          break;
        }
        if (e.look === 'ink') {
          const pool = inkPool();
          pool.position.copy(at(e.x, e.y, 0.06));
          pool.renderOrder = 2;
          pool.rotation.y = e.x;
          add(pool, e.ms, (t) => {
            const k = Math.min(1, t * 14, (1 - t) * 5);
            pool.scale.setScalar(Math.max(0.01, r * (0.35 + 0.65 * k)));
            pool.material.opacity = 0.88 * Math.min(1, k * 1.5);
          });
          break;
        }
        const g = new THREE.Group();
        const puffs = Array.from({ length: 10 }, (_, i) => {
          const a = i * 2.4;
          const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), color: i % 2 ? 0x8a48c0 : 0xc080f0, transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
          m.position.set(Math.cos(a) * r * (i ? 0.2 + 0.062 * i : 0), 0.7 + (i % 3) * 0.45, Math.sin(a) * r * (i ? 0.2 + 0.062 * i : 0));
          g.add(m);
          return m;
        });
        g.position.copy(at(e.x, e.y));
        let seeds = 0;
        add(g, e.ms, (t) => {
          const k = Math.min(1, t * 9, (1 - t) * 5);
          puffs.forEach((m, i) => {
            m.material.opacity = 0.55 * k;
            m.material.rotation = this.now / 2600 + i;
            m.scale.setScalar(r * (1.05 + 0.12 * Math.sin(this.now / 420 + i)) * (0.5 + 0.5 * k));
          });
          if (this.now > seeds) {
            seeds = this.now + 60;
            this.sparks.burst({ n: 1, at: g.position.clone().setY(0.5), color: 0xe0a0ff, speed: 0.6, up: 1.1, size: 0.14, life: 900, gain: 2, gravity: -0.5, spread: r }, this.now);
          }
        });
        break;
      }
      case 'drop':
        this.drop(at(e.x, e.y), u(e.radius), e.look, e.landsAt);
        break;
      case 'hit': {
        const p = at(e.x, e.y, 0.9);
        const m = glow(e.tint, 1.6, 1);
        m.position.copy(p);
        add(m, 140, (t) => {
          m.scale.setScalar(1.6 + t * 1.4);
          m.material.opacity = 1 - t;
        });
        this.sparks.burst({ n: 9, at: p, color: e.tint, speed: 7, up: 5, size: 0.16, life: 320, gain: 2.5, gravity: 16 }, this.now);
        break;
      }
      case 'death':
        if (e.kind !== 'beetle') this.fall(e.x, e.y, e.kind, e.kind === 'centipede' ? e.pose : e.kind); // of a beetle, the shell is left
      // falls through: the same puff of dust
      case 'snowPuff': {
        const snow = e.type === 'snowPuff';
        const p = at(e.x, e.y, 0.5);
        this.smoke.burst({ n: snow ? 12 : 9, at: p, color: snow ? 0xf2f7ff : 0x9a938a, speed: 2.6, up: 2.2, size: 1.7, grow: 1.4, life: 650, alpha: snow ? 0.75 : 0.5, gravity: 0.4, drag: 3, spread: 0.6 }, this.now);
        if (!snow) this.smoke.burst({ n: 12, at: p, color: 0x4a3a2c, speed: 5, up: 6, size: 0.30, life: 800, alpha: 1, gravity: 9, drag: 2.2, spread: 0.5 }, this.now);
        break;
      }
      case 'blast': {
        const r = u(e.radius);
        const p = at(e.x, e.y, 0.5);
        // Where the ground is soft, a body landing throws up what it lands in, and no fire.
        const dust = e.look ? SOFT[e.look] : e.scorch ? undefined : DUST[this.biome];
        if (dust) {
          this.smoke.burst({ n: 14, at: p, color: dust[0], speed: r * 2.2, up: 2.2, size: r * 0.5, grow: 1.6, life: 800, alpha: 0.5, gravity: -0.4, drag: 3, spread: r * 0.5 }, this.now);
          this.smoke.burst({ n: 26, at: p, color: dust[1], speed: r * 2.8, up: r * 2.6, size: 0.3, life: 700, alpha: 1, gravity: 18, drag: 0.8, spread: r * 0.4 }, this.now);
          break;
        }
        const flash = glow(0xffc070, r * 3, 1);
        flash.material.depthTest = false; // or the ground would cut it off in a straight line
        flash.position.set(p.x, 1.2, p.z);
        add(flash, 240, (t) => (flash.material.opacity = 1 - t));
        this.sparks.burst({ n: 26, at: p, color: 0xff7a26, speed: r * 2.6, up: r * 1.6, size: r * 0.62, grow: 0.8, life: 300, gain: 1.6, gravity: 1, drag: 4, spread: r * 0.4 }, this.now);
        this.sparks.burst({ n: 34, at: p, color: 0xffb04a, speed: r * 5, up: r * 3.2, size: 0.17, life: 750, gain: 3, gravity: 15, drag: 1.2 }, this.now);
        this.smoke.burst({ n: 16, at: p, color: 0x2c2723, speed: r * 1.5, up: 3, size: r * 0.75, grow: 1.3, life: 1300, alpha: 0.6, gravity: -1.2, drag: 2.4, spread: r * 0.5 }, this.now);
        this.smoke.burst({ n: 14, at: p, color: 0x3a2c1e, speed: r * 3, up: r * 3, size: 0.26, life: 900, alpha: 1, gravity: 18, drag: 0.8 }, this.now);
        this.light(p, 0xff9a40, 90, 260);
        if (e.scorch) {
          const s = new THREE.Mesh(geo('scorch', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: scorchTexture(), color: 0x0c0806, transparent: true, opacity: 0.75, depthWrite: false }));
          s.rotation.set(-Math.PI / 2, 0, (e.x + e.y) % 6);
          s.scale.setScalar(r * 0.95);
          s.position.copy(at(e.x, e.y, 0.03));
          add(s, 5000, (t) => ((s.material as THREE.MeshBasicMaterial).opacity = t < 0.6 ? 0.75 : 0.75 * (1 - (t - 0.6) / 0.4)));
        }
        break;
      }
      case 'shockwave': {
        this.kiwiRig?.call?.();
        const m = new THREE.Mesh(geo('fxWave', () => new THREE.TorusGeometry(1, 0.08, 8, 48)), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.5), transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.copy(at(e.x, e.y, 0.4));
        add(m, 400, (t) => {
          m.scale.setScalar(0.5 + u(e.radius) * t);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
        });
        this.sparks.burst({ n: 60, at: at(e.x, e.y, 0.5), color: 0xffd26a, speed: u(e.radius) * 3, up: 3, size: 0.2, life: 600, gain: 2.4, gravity: 5, drag: 2.5 }, this.now);
        this.smoke.burst({ n: 18, at: at(e.x, e.y, 0.2), color: 0xb9ab92, speed: u(e.radius) * 2.2, up: 0.8, size: 1.8, grow: 1.2, life: 700, alpha: 0.35, gravity: 0, drag: 3 }, this.now);
        this.light(at(e.x, e.y, 1.5), 0xffd070, 80, 380);
        const flash = glow(0xffd23f, 6, 1);
        flash.material.depthTest = false;
        flash.position.copy(at(e.x, e.y, 1.2));
        add(flash, 450, (t) => {
          flash.scale.setScalar(6 + u(e.radius) * 1.5 * t);
          flash.material.opacity = 1 - t;
        });
        break;
      }
      case 'lob': {
        const m = e.look ? buildLob(e.look) : new THREE.Mesh(geo('fxEgg', eggShape), eggMaterial());
        if (!e.look) m.scale.set(0.9, 1.2, 0.9);
        m.castShadow = true;
        const from = at(e.fromX, e.fromY);
        const to = at(e.toX, e.toY);
        const marker = new THREE.Mesh(geo('ringMarker', () => new THREE.RingGeometry(0.93, 1, 48)), basic(0xffd27a, 0.8));
        marker.rotation.x = -Math.PI / 2;
        marker.scale.setScalar(u(e.blastRadius));
        marker.position.set(to.x, 0.04, to.z);
        add(marker, e.ms + (e.standsMs ?? 0), () => {});
        const tumble = m.userData.tumble as THREE.Object3D | undefined;
        add(m, e.ms, (t) => {
          m.position.set(from.x + (to.x - from.x) * t, 1 + Math.sin(t * Math.PI) * 4, from.z + (to.z - from.z) * t);
          if (!tumble) return;
          tumble.rotation.set(t * 7, t * 5, 0);
          this.sparks.burst({ n: 1, at: m.position, color: 0xff6a1e, speed: 0.8, size: 0.32, life: 380, gain: 2, gravity: 2, spread: 0.3 }, this.now);
        });
        break;
      }
      case 'ring': {
        const r = u(e.radius);
        const g = new THREE.Group();
        const edge = new THREE.Mesh(geo('ringEdge', () => new THREE.RingGeometry(0.95, 1, 64)), basic(e.color, 0.9));
        const fill = new THREE.Mesh(geo('disc', () => new THREE.CircleGeometry(1, 40)), basic(e.color, 0.2));
        for (const m of [edge, fill]) m.rotation.x = -Math.PI / 2;
        const inner = new THREE.Group();
        inner.add(edge, fill);
        g.add(inner);
        if (e.grow) {
          const reach = new THREE.Mesh(geo('ringEdge', () => new THREE.RingGeometry(0.95, 1, 64)), basic(e.color, 0.45)); // how far it will go, from the start
          reach.rotation.x = -Math.PI / 2;
          g.add(reach);
        }
        g.position.copy(at(e.x, e.y, 0.1));
        g.scale.setScalar(r);
        g.traverse((o) => (o.renderOrder = 3)); // over puddles and hot pools
        const start = this.now;
        const f = add(g, Math.max(50, e.untilMs - start) + 200, (t) => inner.scale.setScalar(e.grow ? Math.min(1, 0.08 + t * 1.1) : 1));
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
        this.hurtAt = this.now; // the lens reacts; the red screen-edge flash is part of the HUD
    }
  }

  /** A rock on its way down, and what it does to the ground. */
  private drop(to: THREE.Vector3, r: number, look: 'boulder' | 'stalactite', landsAt: number): void {
    const FALL = 460;
    const rock = fallingRock(look, r);
    rock.position.set(to.x, 40, to.z);
    rock.visible = false;
    this.scene.add(rock);
    let down = false;
    this.fx.push({
      obj: rock,
      start: landsAt - FALL,
      end: landsAt + 260,
      update: () => {
        const left = landsAt - this.now;
        rock.visible = left < FALL;
        if (left > 0) {
          rock.position.set(to.x - (left / FALL) * (look === 'boulder' ? 7 : 0), 24 * (left / FALL) ** 0.8, to.z - (left / FALL) * (look === 'boulder' ? 4 : 0));
          if (look === 'boulder') {
            rock.rotation.set(left / 90, left / 130, 0);
            if (rock.visible) this.sparks.burst({ n: 2, at: rock.position, color: 0xff6a1e, speed: 1, size: 0.3, life: 350, gain: 2, spread: 0.6 }, this.now);
          }
          return;
        }
        rock.position.copy(to);
        rock.scale.setScalar(Math.max(0.01, 1 + left / 260)); // breaks up as the dust rises
        if (down) return;
        down = true;
        const hot = look === 'boulder';
        const color = hot ? 0x6e5a50 : 0x8496b0;
        const p = to.clone().setY(0.4);
        this.smoke.burst({ n: 14, at: p, color, speed: r * 1.9, up: 2, size: r * 0.6, grow: 1.4, life: 900, alpha: 0.42, gravity: -0.3, drag: 3, spread: r * 0.4 }, this.now);
        this.smoke.burst({ n: 14, at: p, color: hot ? 0x1c1412 : 0x3c4a5c, speed: r * 2.4, up: r * 2.4, size: 0.34, life: 800, alpha: 1, gravity: 20, drag: 0.6 }, this.now);
        if (hot) {
          this.sparks.burst({ n: 18, at: p, color: 0xff7a26, speed: r * 3.4, up: r * 2, size: 0.17, life: 600, gain: 3, gravity: 14, drag: 1 }, this.now);
          this.light(p, 0xff7a30, 60, 260);
        }
      },
    });
  }

  /** New models topple over before they vanish: a stand-in plays the fall where the animal was. */
  private fall(x: number, y: number, kind: CharacterId, pose: string): void {
    const p = toScene(x, y);
    let last: THREE.Object3D | undefined;
    let closest = 1.5;
    for (const o of this.actors.values()) {
      const d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
      if (o.userData.model === `char:${kind}` && d < closest) [last, closest] = [o, d];
    }
    if (!last || !(last.userData.rig as CharacterRig).die) return;
    const rig = buildCharacter(kind);
    rig.root.position.set(p.x, 0, p.z);
    rig.root.rotation.y = last.rotation.y;
    rig.root.scale.copy(last.scale);
    const size = last.scale.x;
    rig.die?.();
    this.scene.add(rig.root);
    let before = this.now;
    this.fx.push({
      obj: rig.root,
      start: this.now,
      end: this.now + 620,
      update: (t) => {
        rig.animate({ dtMs: this.now - before, time: this.now, speed: 0, pose });
        before = this.now;
        rig.root.scale.setScalar(size * (1 - Math.max(0, (t - 0.72) / 0.28) ** 2));
      },
    });
  }

  /** A brief burst of light on everything around it. One lamp, reused: the newest flash wins. */
  private light(at: THREE.Vector3, color: number, power: number, ms: number): void {
    this.flash.position.set(at.x, 2.4, at.z);
    this.flash.color.set(color);
    this.flash.userData = { power, ms };
    this.flashUntil = this.now + ms;
  }

  /** Draws one frame from the game's snapshot. */
  render(s: WorldSnapshot): void {
    if (this.resizeDue) {
      this.resizeDue = false;
      this.resize();
    }
    const dtMs = this.lastFrame ? Math.min(100, Math.max(0, s.time - this.lastFrame)) : 16;
    this.lastFrame = s.time;
    this.now = s.time;
    const seen = new Set<number>();

    SHARED.uTime.value = s.time / 1000;
    this.kiwiRig = this.syncCharacter(s.kiwi, 'kiwi', s.kiwi.pose, 1, dtMs, seen).userData.rig as CharacterRig;
    for (const e of s.enemies) {
      // Underground: the game hides it; the 3D view shows what moves above it.
      const burrowed = DIGS.has(e.kind) && e.untargetable && !e.visible;
      this.syncCharacter({ ...e, visible: e.visible || burrowed }, e.kind, burrowed ? 'burrowed' : e.pose, (e.boss ? 1.15 : 1) * e.size, dtMs, seen, e.link);
      if (!e.visible && (e.kind === 'whitepossum' || e.kind === 'spider')) this.shade(e.id, e.x, e.y, e.kind === 'spider' ? 0.62 : 1, seen);
      if (e.pose === 'jellyfish-lit' && e.visible) this.sting(e.id, e.x, e.y, seen);
      if (burrowed && e.kind !== 'matriarch' && Math.random() < 0.5) {
        const p = toScene(e.x, e.y);
        const mud = e.kind === 'croc';
        this.smoke.burst({ n: 1, at: new THREE.Vector3(p.x, 0.4, p.z), color: mud ? 0x3a3418 : 0xe0b478, speed: 1.6, up: mud ? 4 : 2.4, size: mud ? 0.4 : 0.8, grow: mud ? 0 : 1, life: 520, alpha: mud ? 1 : 0.55, gravity: mud ? 14 : 1, spread: mud ? 1.8 : 0.9 }, this.now);
      }
      if (e.poisoned && Math.random() < 0.4) {
        const p = toScene(e.x, e.y);
        this.sparks.burst({ n: 1, at: new THREE.Vector3(p.x, 0.6 + Math.random(), p.z), color: Math.random() < 0.5 ? 0x7ae030 : 0xc0f050, speed: 0.5, up: 1.8, size: 0.26, life: 620, gain: 1.6, gravity: -1.2, spread: u(ENEMIES[e.kind].radius) * 0.9 }, this.now);
      } else if (e.burning && Math.random() < 0.55) {
        const p = toScene(e.x, e.y);
        this.sparks.burst({ n: 1, at: new THREE.Vector3(p.x, 0.5 + Math.random(), p.z), color: Math.random() < 0.5 ? 0xff5a14 : 0xffa030, speed: 0.6, up: 3.2, size: 0.42, grow: -0.4, life: 420, gain: 2, gravity: -2, spread: u(ENEMIES[e.kind].radius) * 0.8 }, this.now);
      }
    }
    const lamps: { at: THREE.Vector3; color: number }[] = [];
    for (const p of s.projectiles) {
      const pos = toScene(p.x, p.y);
      const fresh = !this.actors.has(p.id);
      const cannon = p.hostile ? undefined : this.kiwiRig?.muzzle;
      const bolt = !!cannon && isBolt(p.texture);
      const obj = this.ensure(p.id, `shot:${p.texture}:${bolt}`, () => (bolt ? buildBolt(p.texture) : buildProjectile(p.texture, p.hostile)), seen);
      if (fresh) obj.userData.off = null;
      if (fresh && !p.hostile) {
        // Muzzle flash and recoil.
        this.kiwiRig?.kick?.();
        this.kiwiRig?.glow?.(shotColor(p.texture));
        const at = cannon ? cannon().clone() : new THREE.Vector3(pos.x, 1.2, pos.z);
        // It leaves the barrel, then slides onto its true path.
        if (cannon) obj.userData.off = { x: at.x - pos.x, y: at.y - 1.1, z: at.z - pos.z, from: this.now };
        const m = glow(shotColor(p.texture), cannon ? 2.6 : 1.9, 0.9);
        m.position.copy(at);
        this.scene.add(m);
        this.fx.push({ obj: m, start: this.now, end: this.now + 70, update: (t) => (m.material.opacity = 0.9 * (1 - t)) });
        this.sparks.burst({ n: 4, at, color: shotColor(p.texture), speed: 5, up: 2, size: 0.13, life: 200, gain: 2.5 }, this.now);
      }
      const off = obj.userData.off as { x: number; y: number; z: number; from: number } | null | undefined;
      const k = off ? Math.max(0, 1 - (this.now - off.from) / 130) ** 2 : 0;
      obj.position.set(pos.x + (off?.x ?? 0) * k, (off?.y ?? 0) * k, pos.z + (off?.z ?? 0) * k);
      obj.rotation.y = headingToYaw(p.rotation);
      const spinner = obj.userData.spinner as THREE.Object3D | undefined;
      if (spinner) spinner.rotation.y = this.now / 45;
      const whirl = obj.userData.whirl as THREE.Object3D | undefined;
      if (whirl) whirl.rotation.y = -this.now / 95;
      const wings = obj.userData.wings as THREE.Object3D | undefined;
      if (wings) wings.scale.set(1, 1, 0.6 + 0.4 * Math.sin(this.now / 9));
      if (!p.hostile) lamps.push({ at: new THREE.Vector3(pos.x, 1.6, pos.z), color: shotColor(p.texture) });
      const swell = obj.userData.swell as [number, number, number] | undefined;
      if (swell) {
        const born = (obj.userData.born ??= this.now) as number;
        obj.scale.setScalar(swell[0] + (swell[1] - swell[0]) * Math.min(1, (this.now - born) / swell[2]) ** 0.7);
      }
      const flicker = obj.userData.flicker as THREE.Object3D | undefined;
      if (flicker) flicker.scale.set(0.8 + Math.random() * 0.5, 1, (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.8));
      if (p.texture === 'flame') {
        // Fire hangs about where it has just been: together, the licks make one jet.
        const at = obj.position.clone().setY(obj.position.y + 1);
        this.sparks.burst({ n: 1, at, color: Math.random() < 0.5 ? 0xff5a10 : 0xff8a1e, speed: 0.9, up: 1.2, size: obj.scale.x * 1.25, grow: 0.6, life: 240, gain: 0.8, gravity: -2, spread: 0.35 }, this.now);
        if (Math.random() < 0.3) this.sparks.burst({ n: 1, at, color: 0xffa838, speed: 1.6, up: 2.6, size: 0.15, life: 420, gain: 2.8, gravity: -1.5, spread: 0.4 }, this.now);
      }
      if (p.texture === 'flurry' && Math.random() < 0.6) this.smoke.burst({ n: 1, at: obj.position.clone().setY(1), color: 0xe8f6ff, speed: 1, up: 0.6, size: 0.7, grow: 0.9, life: 320, alpha: 0.35, gravity: 1, spread: 0.4 }, this.now);
      if (p.texture === 'leafwhirl') this.smoke.burst({ n: 1, at: obj.position.clone().setY(0.3), color: 0xd89a50, speed: 1.4, up: 1, size: 0.8, grow: 0.9, life: 380, alpha: 0.3, gravity: 0, spread: 0.7 }, this.now);
      if (p.texture === 'fireball') this.sparks.burst({ n: 1, at: obj.position.clone().setY(obj.position.y + 1.1), color: 0xff6a1e, speed: 0.7, up: 0.8, size: 0.4, life: 260, gain: 1.8, gravity: -1.5 }, this.now);
    }
    for (const p of s.pickups) {
      const obj = this.ensure(p.id, `pickup:${p.kind}`, () => {
        const pick = buildPickup(p.kind);
        const halo = glow(p.kind === 'honey' ? 0xffb52e : p.kind === 'feather' ? 0x4fc0ff : 0xff7a3a, 4.2, 0.55);
        halo.position.y = 0.9;
        halo.material.depthTest = false; // or the ground would cut it off in a straight line
        pick.add(halo);
        return pick;
      }, seen);
      const pos = toScene(p.x, p.y);
      obj.position.set(pos.x, 0, pos.z);
      obj.visible = p.visible;
      const spin = obj.userData.spin as THREE.Object3D;
      spin.rotation.y = p.kind === 'feather' ? -Math.PI / 2 + Math.sin(s.time / 600) * 0.7 : s.time / 700; // a feather is flat: it sways, facing the camera
      spin.position.y = 0.35 + Math.sin(s.time / 320) * 0.14;
    }
    for (const p of s.props) {
      const obj = this.ensure(p.id, `prop:${p.kind}`, () => buildProp(p.kind), seen);
      const pos = toScene(p.x, p.y);
      obj.position.set(pos.x, p.lift, pos.z);
      obj.visible = p.visible;
      if (p.kind === 'grub') obj.rotation.y = headingToYaw(p.rotation);
      if (obj.userData.halo) (obj.userData.halo as THREE.Object3D).visible = !p.held;
      const item = obj.userData.item as THREE.Object3D;
      if (p.kind === 'lantern') {
        lamps.push({ at: new THREE.Vector3(pos.x, 3.2, pos.z), color: 0x3ce070 });
        item.rotation.z = Math.sin(s.time / 90) * 0.06;
        if (Math.random() < 0.3) this.sparks.burst({ n: 1, at: new THREE.Vector3(pos.x, 1, pos.z), color: 0x7dffa0, speed: 1.2, up: 2.4, size: 0.16, life: 900, gain: 2.4, gravity: -0.8, spread: 0.5 }, this.now);
      }
      if (p.kind === 'geyser' && Math.random() < 0.4) this.smoke.burst({ n: 1, at: new THREE.Vector3(pos.x, 1.1, pos.z), color: 0xf6fcff, speed: 0.8, up: 2.6, size: 0.8, grow: 1.3, life: 700, alpha: 0.4, gravity: -0.4, spread: 0.2 }, this.now);
      if (p.kind === 'buoy') {
        lamps.push({ at: new THREE.Vector3(pos.x, 3, pos.z), color: 0x5ab4ff });
        item.rotation.set(Math.sin(s.time / 310) * 0.08, 0, Math.sin(s.time / 240) * 0.10);
        (obj.userData.orb as THREE.Sprite).scale.setScalar(3.4 + Math.random() * 1.6);
      }
      if (p.kind === 'snowball') {
        const r = u(p.size ?? 20);
        obj.rotation.y = headingToYaw(p.rotation);
        item.position.y = r * 0.92;
        item.scale.setScalar(r);
        (obj.userData.ball as THREE.Object3D).rotation.z = -(p.spin ?? 0) / (p.size ?? 20);
        this.smoke.burst({ n: 1, at: new THREE.Vector3(pos.x, 0.25, pos.z), color: 0xf0f8ff, speed: 1.6, up: 1.2, size: r * 0.8, grow: 0.9, life: 380, alpha: 0.45, gravity: 1, spread: r * 0.7 }, this.now);
      }
      if (p.kind === 'ice') {
        obj.rotation.y = headingToYaw(p.rotation);
        item.scale.setScalar(u(p.size ?? 20) * 1.35 + 0.35);
      }
      if (p.kind === 'puffer') {
        const swell = p.size ?? 1;
        const fish = obj.userData.fish as THREE.Object3D;
        obj.rotation.y = p.id + Math.sin(s.time / 900) * 0.3;
        fish.scale.setScalar(swell * (1 + 0.03 * Math.sin(s.time / 180)));
        fish.position.y = 0.6 * swell;
        (obj.userData.spines as THREE.Object3D).scale.setScalar(0.72 + 0.42 * Math.min(1, (swell - 1) * 2.4));
      }
      if (p.kind === 'hive') {
        item.rotation.set(Math.sin(s.time / 40) * 0.035, 0, Math.sin(s.time / 53) * 0.035);
        if (Math.random() < 0.35) this.sparks.burst({ n: 1, at: new THREE.Vector3(pos.x, 1.2, pos.z), color: 0xffc030, speed: 3, up: 1.6, size: 0.16, life: 420, gain: 1.8, gravity: 0, spread: 1 }, this.now);
      }
      if (p.kind === 'vortex') {
        const born = (obj.userData.born ??= this.now) as number;
        item.scale.setScalar(Math.min(1, 0.15 + (this.now - born) / 260));
        this.smoke.burst({ n: 1, at: new THREE.Vector3(pos.x, 0.3, pos.z), color: 0xd8a868, speed: 5, up: 2.5, size: 1.1, grow: 1.2, life: 520, alpha: 0.45, gravity: 0, drag: 2, spread: 2.6 }, this.now);
      }
      if (p.kind === 'grub') item.scale.set(1 + 0.09 * Math.sin(s.time / 130 + p.id), 1, 1);
      if (p.kind === 'egg') item.rotation.z = p.lift > 0.2 ? Math.sin(s.time / 90) * 0.18 : p.lift ? Math.sin(p.id * 2.4) * 0.22 : 1.2; // jolting on a back, upright in the nest, lying on the ground
    }
    for (const m of s.marks) {
      const obj = this.ensure(MARK_ID + m.id, `mark:${m.kind}`, () => buildMark(m.kind), seen);
      const pos = toScene(m.x, m.y);
      obj.position.set(pos.x, 0, pos.z);
      obj.scale.setScalar((m.radius / 20) * (1.25 + 0.08 * Math.sin(s.time / 160)));
    }
    for (const w of s.waves) setRingWave(this.ringMesh(w.id, w.x, w.y, seen), w);
    this.darken(s.night);
    this.storm(dtMs);
    for (const [id, obj] of this.actors) {
      if (!seen.has(id)) {
        this.release(obj);
        this.actors.delete(id);
      }
    }

    // The ways on.
    s.portals.forEach((view, i) => {
      if (!this.portals[i]) this.scene.add((this.portals[i] = buildPortal(view.color)));
      const p = toScene(view.x, view.y);
      this.portals[i].position.set(p.x, 0, p.z);
      if (Math.random() < 0.3) this.sparks.burst({ n: 1, at: new THREE.Vector3(p.x, 0.3, p.z), color: view.color, speed: 0.6, up: 3.5, size: 0.2, life: 1300, gain: 2.4, gravity: -0.6, spread: 1.6 }, this.now);
      this.portals[i].lookAt(this.camera.position.x, 0, this.camera.position.z);
    });

    // Snowdrifts: cracked ones shrink a little, broken ones go.
    for (const id of s.crackedObstacles) this.obstacles.get(id)?.scale.setScalar(0.85);
    for (const id of s.removedObstacles) {
      const o = this.obstacles.get(id);
      if (o) {
        this.mapGroup.remove(o);
        this.obstacles.delete(id);
      }
    }

    // Crowns fade when the kiwi or an enemy is under them, or hidden behind them from the camera.
    const movers = [s.kiwi, ...s.enemies].map((a) => toScene(a.x, a.y));
    for (const c of this.canopies) {
      const under = movers.some((m) => {
        const dz = c.position.z - m.z;
        return Math.abs(m.x - c.position.x) < 3.8 && dz > -3 && dz < 8;
      });
      fadeLeaves(c, under ? 0.22 : 1);
    }

    // Water: waves, and the tide sliding in from the sea.
    this.scenery?.update(s.time, s.tideLevel);

    const here = toScene(s.kiwi.x, s.kiwi.y);
    this.terrain?.update(s.terrain, s.time, new THREE.Vector3(here.x, 0, here.z), lamps, this.sparks, this.smoke);

    // Effects.
    this.fx = this.fx.filter((f) => {
      const t = Math.min(1, Math.max(0, s.time - f.start) / Math.max(1, f.end - f.start));
      f.update(t);
      if (s.time >= f.end) {
        this.unmake(f.obj);
        freeBones(f.obj);
        return false;
      }
      return true;
    });

    const viewHeight = this.canvas.height;
    this.sparks.update(s.time, viewHeight);
    this.smoke.update(s.time, viewHeight);
    const left = this.flashUntil - s.time;
    const f = this.flash.userData as { power?: number; ms?: number };
    this.flash.intensity = left > 0 ? (f.power ?? 0) * (left / (f.ms ?? 1)) : 0;

    const aim = toScene(s.aim.x, s.aim.y);

    // Camera: angled, following the kiwi with a little lag (the 2D camera is switched off in 3D, so it
    // doesn't update and can't be used); plus shake.
    // It also leans a little toward the crosshair, to show more of what you're shooting at.
    const k = toScene(s.kiwi.x, s.kiwi.y);
    if (this.mood.dark) {
      // The kiwi's own light, and all there is; the White Possum's screech makes it shrink.
      const reach = s.terrain.light ?? 1;
      this.lantern.position.set(k.x, 6.5, k.z + 1.5);
      this.lantern.distance = this.mood.dark * reach;
      this.lantern.intensity = this.mood.lantern * reach * reach * (1 + 0.03 * Math.sin(s.time / 90));
    } else this.lantern.position.set(k.x + 1.5, 8, k.z + 5);
    k.x += Math.max(-2.5, Math.min(2.5, (aim.x - k.x) * 0.1));
    k.z += Math.max(-2.5, Math.min(2.5, (aim.z - k.z) * 0.1));
    if (!this.focus) this.focus = new THREE.Vector3(k.x, 0, k.z);
    else this.focus.lerp(new THREE.Vector3(k.x, 0, k.z), 0.12);
    const target = { x: this.focus.x, y: 0, z: this.focus.z };
    const cam = cameraPosition(target, this.rig);
    const shake = s.time < this.shakeUntil ? this.shakeAmp : 0;
    this.camera.position.set(cam.x + (Math.random() - 0.5) * shake, cam.y, cam.z + (Math.random() - 0.5) * shake);
    this.camera.lookAt(target.x, 0, target.z);
    // Sun and its shadow box follow the action.
    // Snapped to whole shadow pixels, or shadow edges would crawl as the camera moves.
    const step = 68 / this.sun.shadow.mapSize.x;
    const sx = Math.round(target.x / step) * step;
    const sz = Math.round((target.z - 3) / step) * step;
    const [ax, ay, az] = this.mood.sunAt;
    this.sun.position.set(sx + ax * 1.6, ay * 1.6, sz + az * 1.6);
    this.sun.target.position.set(sx, 0, sz);
    this.back.position.set(target.x + 18, 16, target.z - 26);
    this.back.target.position.set(target.x, 0, target.z);
    this.air?.update(s.time / 1000, this.focus, viewHeight);
    if (this.sandstorm) {
      const level = s.terrain.storm ?? 0;
      this.sandstorm.update(s.time / 1000, this.focus, level, s.terrain.wind ?? 0);
      (this.scene.fog as THREE.FogExp2).density = this.mood.fogDensity * (1 + 1.3 * level);
      this.sun.intensity = this.mood.sun[1] * (1 - 0.72 * (this.dark ? this.night : 0)) * (1 - 0.35 * level);
    }

    this.warmUp();
    this.draw();
  }

  /** Eases into night and back: moonlight instead of sun, and the kiwi's own warm light stands out. */
  private darken(night: number): void {
    const n = (this.night += (night - this.night) * 0.04);
    if (n < 0.002 && !night && !this.dark) return;
    this.dark = n >= 0.002;
    const { mood } = this;
    const k = this.dark ? n : 0;
    this.sun.color.set(mood.sun[0]).lerp(MOON, k * 0.85);
    this.sun.intensity = mood.sun[1] * (1 - 0.72 * k);
    this.hemi.intensity = mood.hemi[2] * (1 - 0.45 * k);
    if (!mood.dark) this.lantern.intensity = mood.lantern + (NIGHT_LANTERN - mood.lantern) * k;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    fog?.color.set(mood.fog).lerp(NIGHT_FOG, k * 0.8);
  }

  /** Takes an effect away, with whatever was made for that one alone. */
  private unmake(obj: THREE.Object3D): void {
    this.scene.remove(obj);
    obj.traverse((o) => o.userData.once && (o as THREE.Mesh).geometry.dispose());
  }

  private ringMesh(id: number, x: number, y: number, seen: Set<number>): THREE.Mesh {
    const m = this.ensure(WAVE_ID + id, 'ringWave', ringWave, seen) as THREE.Mesh;
    const p = toScene(x, y);
    m.position.set(p.x, 0, p.z);
    return m;
  }

  /** The sky lights up with every bolt, and now and then with one behind the mountains. Always a soft fade, never a flicker. */
  private storm(dtMs: number): void {
    const { mood } = this;
    if (!mood.rain) return;
    if (!this.sheet) this.sheet = this.now + 4000;
    if (this.now > this.sheet) {
      this.sheet = this.now + 6000 + Math.random() * 7000;
      this.sky = Math.max(this.sky, 0.45);
    }
    this.sky *= Math.exp(-dtMs / 210);
    const k = this.sky;
    this.hemi.intensity = mood.hemi[2] * (1 - 0.45 * this.night) + 1.5 * k;
    this.scene.environmentIntensity = 0.75 + 0.5 * k;
  }

  private draw(): void {
    if (this.quality === 'high') this.lens.render(this.now / 1000, hurtAmount(this.now - this.hurtAt));
    else this.renderer.render(this.scene, this.camera);
  }

  /**
   * Draws everything that can appear later once, out of sight, so the graphics card prepares it while the
   * map loads. Otherwise the first shot, blast, new predator or faded tree would freeze the game for a moment.
   */
  private warmUp(): void {
    const key = `${this.quality}:${this.mood.fog}`;
    if (this.warm.has(key) || !this.focus) return;
    this.warm.add(key);
    const g = new THREE.Group();
    for (const id of this.cast) {
      const rig = buildCharacter(id);
      rig.root.add(contactShadow(rig, id));
      g.add(rig.root);
    }
    g.add(buildBolt('seed'));
    if (this.terrain) {
      const burst = leafBurst(4, 1000);
      burst.update(0.2);
      g.add(burst.obj, fallingRock('boulder', 2), fallingRock('stalactite', 2), lightning([{ x: 0, y: 0 }, { x: 60, y: 0 }], 0xffffff));
    }
    g.add(buildBolt('leaf'), buildBolt('mudball'), buildBolt('wave'), buildBolt('echo'), buildProjectile('web', true), buildProjectile('leaf', true), ...wetSamples(this.biome));
    if (this.biome === 'winter') g.add(buildBolt('flurry'), buildProjectile('snowball', true), buildProp('snowball'), buildProp('ice'));
    if (this.biome === 'coast') g.add(buildBolt('pincers'), buildBolt('spine'), buildProp('puffer'), inkBlob(), inkPool());
    if (this.biome === 'autumn') g.add(buildBolt('leafwhirl'), buildBolt('bee'), buildProp('hive'));
    if (this.biome === 'swamp') g.add(buildBolt('dart'), buildBolt('whip'), buildLob('pot'), buildProjectile('spit', true));
    if (this.biome === 'desert') g.add(buildBolt('cactus'), buildBolt('sandpuff'), buildLob('vortex'), buildProp('vortex'), buildProjectile('venom', true));
    if (this.biome === 'volcano') g.add(buildBolt('flame'), buildLob('lavaball'), buildProjectile('flame', true), buildProjectile('acid', true), lavaPool(1, 1), heatPool(1, 0xff5a14), beetleShell());
    if (this.biome === 'geysers') g.add(buildBolt('steam'), buildLob('geyser'), buildProp('geyser'), tongue());
    if (this.biome === 'fiord') g.add(buildBolt('zap'), buildLob('buoy'), buildProp('buoy'));
    for (const t of ['seed', 'kauri']) g.add(buildProjectile(t), buildProjectile(t, true));
    for (const k of ['honey', 'feather', 'crate'] as const) g.add(buildPickup(k));
    for (const k of ['grub', 'egg', 'nest', 'burrow', 'lantern', 'web'] as const) g.add(buildProp(k));
    g.add(buildMark('bounty'));
    g.add(buildPortal(), textSprite('!', '#ffffff', 20));
    const egg = new THREE.Mesh(geo('fxEgg', eggShape), eggMaterial());
    egg.castShadow = true;
    const plain = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const scorch = new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false });
    const quad = geo('scorch', () => new THREE.PlaneGeometry(2, 2));
    g.add(egg, new THREE.Mesh(quad, plain), new THREE.Mesh(quad, scorch));
    g.traverse((o) => (o.frustumCulled = false));
    g.position.copy(this.focus);
    this.scene.add(g);

    // One tree of each kind, faded, next to the kiwi.
    const kinds = new Map(this.canopies.map((c) => [c.userData.leaves ? 'sculpted' : c.id, c]));
    const trees = [...kinds.values()].slice(0, 3).map((tree) => ({ tree, at: tree.position.clone() }));
    for (const { tree } of trees) {
      tree.position.copy(this.focus);
      fadeLeaves(tree, 0.5);
    }
    this.draw();
    for (const { tree, at } of trees) {
      tree.position.copy(at);
      for (let i = 0; i < 40; i++) fadeLeaves(tree, 1); // eases back to solid
    }
    this.scene.remove(g);
  }

  /** World point (pixels) under a screen point (pixels), for aiming. */
  screenToWorld(sx: number, sy: number): { x: number; y: number } | null {
    const { width, height } = stage();
    const ndc = new THREE.Vector2((sx / width) * 2 - 1, -(sy / height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = groundHit(this.raycaster.ray.origin, this.raycaster.ray.direction);
    return hit ? toWorld(hit) : null;
  }

  /** Screen point (pixels) of a world point (pixels), for HUD arrows. */
  worldToScreen(x: number, y: number): { x: number; y: number } {
    const p = toScene(x, y);
    const v = new THREE.Vector3(p.x, 0, p.z).project(this.camera);
    const { width, height } = stage();
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  }

  /** Someone up on the ceiling (the White Possum, spiders): all you see is a shadow, creeping along the floor. */
  private shade(id: number, x: number, y: number, size: number, seen: Set<number>): void {
    const obj = this.ensure(SHADE_ID + id, 'shade', () => {
      const m = new THREE.Mesh(geo('contact', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowMap(), color: 0x000000, transparent: true, opacity: 0.9, depthWrite: false }));
      m.renderOrder = 2;
      return m;
    }, seen);
    const p = toScene(x, y);
    obj.position.set(p.x, 0.09, p.z);
    obj.scale.set(8.5 * size, 1, 6.5 * size);
    if (Math.random() < 0.25 * size) this.smoke.burst({ n: 1, at: new THREE.Vector3(p.x, 9, p.z), color: 0x6a7890, speed: 0.6, up: 0, size: 0.3, life: 1100, alpha: 0.9, gravity: 14, spread: 1.6 * size }, this.now); // grit from above
  }

  /** A lit jellyfish: this is how far it stings. */
  private sting(id: number, x: number, y: number, seen: Set<number>): void {
    const r = u(JELLYFISH.stingPx + 14);
    const obj = this.ensure(SHADE_ID + id, 'sting', () => {
      const g = new THREE.Group();
      const flat = (o: THREE.Object3D, at: number) => ((o.renderOrder = 3), o.position.setY(at), g.add(o));
      flat(new THREE.Mesh(geo('stingEdge', () => new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.35, 0.9), transparent: true, opacity: 0.9, depthWrite: false })), 0.09);
      flat(new THREE.Mesh(geo('stingFill', () => new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0xff3a9a, transparent: true, opacity: 0.16, depthWrite: false })), 0.08);
      const halo = glow(0xff70c8, 1.3, 0.55);
      halo.position.y = 1.4 / r;
      g.add(halo);
      return g;
    }, seen);
    const p = toScene(x, y);
    obj.position.set(p.x, 0, p.z);
    obj.scale.setScalar(r * (1 + 0.05 * Math.sin(this.now / 60)));
  }

  private release(obj: THREE.Object3D): void {
    this.actorGroup.remove(obj);
    freeBones(obj);
  }

  private ensure(id: number, model: string, build: () => THREE.Object3D, seen: Set<number>): THREE.Object3D {
    seen.add(id);
    let obj = this.actors.get(id);
    if (obj && obj.userData.model !== model) {
      this.release(obj); // a pooled object reused for something else (e.g. a bullet of another weapon)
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
  private syncCharacter(a: ActorView, id: CharacterId, pose: string, size: number, dtMs: number, seen: Set<number>, link = 0): THREE.Object3D {
    const obj = this.ensure(a.id, `char:${id}`, () => {
      const rig = buildCharacter(id);
      rig.root.userData.rig = rig;
      rig.root.userData.tintTarget = rig.body;
      rig.root.add((rig.root.userData.contact = contactShadow(rig, id)));
      return rig.root;
    }, seen);
    const rig = obj.userData.rig as CharacterRig;
    const p = toScene(a.x, a.y);
    const m = motion(obj.userData.prev as { x: number; z: number } | undefined, p, dtMs);
    obj.userData.prev = { x: p.x, z: p.z };
    const { lift } = a;
    obj.position.set(p.x, lift, p.z);
    // Its shadow stays on the ground.
    const contact = obj.userData.contact as THREE.Object3D | undefined;
    if (contact) contact.position.y = 0.025 - lift / size;
    // A rolling ball faces where it's going; everything else faces where the game says.
    const rolling = pose.endsWith('ball') || pose.endsWith('curled');
    if (!rolling) obj.rotation.y = headingToYaw(a.rotation);
    else if (m.speed > 0.5) obj.rotation.y = m.heading;
    // Crouches and lunges are subtle in 2D; doubled here so they read from the angled camera.
    const amp = (v: number) => 1 + (v - 1) * 2;
    const sc = rig.posed ? { length: 1, height: 1, width: 1 } : bodyScale(amp(a.scaleX), amp(a.scaleY));
    obj.scale.set(sc.length * size, sc.height * size, sc.width * size);
    obj.visible = a.visible && a.alpha > 0.5; // the kiwi blinks while it can't be hurt
    const act = a.scaleX < 0.95 && a.scaleY > 1 ? 'crouch' : a.scaleX > 1.05 && a.scaleY < 0.85 ? 'crouch' : a.scaleX > 1.05 && a.scaleY < 1 ? 'lunge' : a.scaleX > 1.05 ? 'rear' : null;
    rig.animate({ dtMs, time: this.now, speed: m.speed, pose, dir: m.heading - obj.rotation.y, yaw: obj.rotation.y, act, lift, link });
    if (a.tint === 0xffffff && obj.userData.tint !== a.tint) rig.flinch?.();
    obj.userData.tint = a.tint;
    // Hit flash and frost tint, on the whole character (or just the body of a code-built one).
    const mats = rig.materials ?? [(obj.userData.tintTarget as THREE.Mesh).material as THREE.MeshStandardMaterial];
    for (const mat of mats) {
      if (!mat.emissive) continue;
      mat.emissive.set(a.tint ?? 0x000000);
      mat.emissiveIntensity = a.tint === 0xffffff ? 0.75 : 0.28;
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

/** Rings under predators share their ids, out of the way of everything else's. */
const MARK_ID = 1e9;
/** Dust and clods of maps where bosses and tails hit soft ground. */
/** What flies about when something bursts without fire: a cloud, and drops or clods. */
const SOFT: Record<SoftBlast, [cloud: number, drops: number]> = { spray: [0xd4f0ff, 0xffd070], snow: [0xf4faff, 0xffffff], honey: [0xf0c060, 0xe89a18] };
const DUST: Partial<Record<Biome, [dust: number, clods: number]>> = { swamp: [0x6a6440, 0x2e2814], desert: [0xe8bc80, 0xb07840], geysers: [0xe6d8ba, 0x9a7c52], fiord: [0x9ab0b8, 0x3e4a44] };
const DIGS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['matriarch', 'viper', 'croc']);
const SHADE_ID = 2e9;
const WAVE_ID = 3e9;
const MOON = new THREE.Color(0x8fb4ff);
const NIGHT_FOG = new THREE.Color(0x060d18);
const NIGHT_LANTERN = 130;

const eggShape = () => new THREE.SphereGeometry(0.35, 12, 8);
const eggMaterial = () => new THREE.MeshStandardMaterial({ color: 0xf1e6cc, roughness: 0.35 });

/** Eases a tree's crown toward an opacity. The cut-out threshold follows, or faint leaves would vanish entirely. */
function fadeLeaves(tree: THREE.Object3D, target: number): void {
  const leaves = tree.userData.leaves as THREE.MeshStandardMaterial[] | undefined;
  const mats = leaves ?? [];
  if (!leaves)
    tree.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!o.userData.ownMat) {
        mesh.material = (mesh.material as THREE.Material).clone(); // fade this tree only
        o.userData.ownMat = true;
      }
      mats.push(mesh.material as THREE.MeshStandardMaterial);
    });
  for (const m of mats) {
    const next = m.opacity + (target - m.opacity) * 0.2;
    m.opacity = Math.abs(next - target) < 0.01 ? target : next;
    const clear = m.opacity < 1;
    if (m.transparent !== clear) {
      m.transparent = clear;
      if (leaves) m.alphaToCoverage = !clear; // smooth edges while solid; plain blending while faded
      m.needsUpdate = true;
    }
    if (leaves) m.alphaTest = (m.userData.cut as number) * m.opacity;
  }
}

const LOW_SHADOW: Partial<Record<CharacterId, number>> = { spider: 0.8, skitter: 0.8, centipede: 0.8, scorpion: 0.8, lizard: 0.75, basilisk: 0.75, croc: 0.85, salamander: 0.75, beetle: 0.8 };
const SNAKES = new Set<CharacterId>(['rattler', 'viper', 'cobra', 'eel']);

/** A soft dark patch under a character: grounds it in both qualities, and is the only shadow in Low. */
function contactShadow(rig: CharacterRig, id: CharacterId): THREE.Mesh {
  const box = new THREE.Box3().setFromObject(rig.root);
  const size = box.getSize(new THREE.Vector3());
  const m = new THREE.Mesh(
    geo('contact', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ map: glowMap(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  if (LOW_SHADOW[id]) size.multiplyScalar(LOW_SHADOW[id]!); // long and winding, or a body between spread legs
  m.scale.set(size.x * (id === 'kiwi' ? 0.95 : 1.05), 1, size.z * 1.35 * (LOW_SHADOW[id] ?? 1));
  m.position.y = 0.025;
  if (SNAKES.has(id)) {
    // It is hardly ever straight: a wide, faint patch about its middle.
    m.scale.set(size.x * 0.62, 1, size.x * 0.34);
    m.position.x = -size.x * 0.12;
    m.material.opacity = 0.32;
  } else if (id === 'lizard' || id === 'basilisk' || id === 'croc') m.position.x = (box.min.x + box.max.x) / 2;
  m.userData.contact = true;
  return m;
}

const textCache = new Map<string, THREE.SpriteMaterial>();

/** A camera-facing text label (icons, floating text). */
function textSprite(text: string, color: string, size: number): THREE.Sprite {
  const key = `${text}|${color}|${size}`;
  let mat = textCache.get(key);
  if (!mat) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = `700 ${size * 2}px 'Barlow Condensed', sans-serif`;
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

export { loadAssets } from './assets';

/** Creates the 3D view; null if WebGL isn't available (then the game stays 2D). */
export function createView3D(): View3D | null {
  try {
    return new View3D(document.getElementById('game') ?? document.body);
  } catch (err) {
    console.warn('3D view unavailable, staying in 2D', err);
    return null;
  }
}
