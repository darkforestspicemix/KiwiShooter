import * as THREE from 'three';
import { createRng } from '../systems/rng';
import { loadCharacters, loadPlace, model } from './assets';
import { isTouch, pageToStage, stage } from '../view/stage';
import { Air, environment, Lens, MOOD, type Mood } from './atmosphere';
import { buildCharacter, type CharacterId, type CharacterRig } from './characters';
import { groundMaterial, SHARED } from './pbr';
import { dress } from './sculpted';
import { plumes, pool, type Plume } from './waterworks';
import type { Biome } from '../config/chapters';

export { loadAssets } from './assets';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const HOME: Partial<Record<CharacterId, Biome>> = { stoat: 'winter', matriarch: 'winter', hedgehog: 'coast', bighog: 'coast', stag: 'autumn', whitepossum: 'caves', goat: 'volcano', ferret: 'geysers', wallaby: 'fiord', skitter: 'caves', spider: 'caves', centipede: 'caves', leech: 'swamp', lizard: 'swamp', basilisk: 'swamp', croc: 'swamp', rattler: 'desert', viper: 'desert', scorpion: 'desert', cobra: 'desert', salamander: 'volcano', beetle: 'volcano', toad: 'geysers', dartfrog: 'geysers', eel: 'fiord', otter: 'fiord' };
/** Those who do something worth seeing when they stop. */
const AT_REST: Partial<Record<CharacterId, string>> = { rattler: 'rattler-coiled', cobra: 'cobra-reared' };
/** Studio settings per place: haze colour and thickness, ambient and key light. */
const STUDIO: Record<Biome, { fog: number; density: number; hemi: number; key: number }> = {
  bush: { fog: 0x0d2224, density: 0.036, hemi: 1.3, key: 6 },
  winter: { fog: 0x7f9cb3, density: 0.026, hemi: 0.5, key: 3.2 },
  coast: { fog: 0x9a917c, density: 0.024, hemi: 0.6, key: 4.6 },
  autumn: { fog: 0x6a4a28, density: 0.030, hemi: 0.8, key: 5 },
  caves: { fog: 0x04101e, density: 0.030, hemi: 0.9, key: 3.2 },
  volcano: { fog: 0x34160e, density: 0.030, hemi: 0.9, key: 4.6 },
  geysers: { fog: 0x8a9a9a, density: 0.026, hemi: 0.6, key: 4.4 },
  fiord: { fog: 0x20323a, density: 0.030, hemi: 1.0, key: 4.2 },
  swamp: { fog: 0x2a3820, density: 0.032, hemi: 1.0, key: 5 },
  desert: { fog: 0xa87c4c, density: 0.024, hemi: 0.55, key: 4.8 },
};
/** The stage's middle, in the coordinates of the air around it. */
const CENTRE = new THREE.Vector3(12, 0, 12);
const SILHOUETTE = new THREE.MeshStandardMaterial({ color: 0x020404, roughness: 1 });

/**
 * A film-set for one character (the gallery): lit like the key art, in the place it lives. Its own
 * canvas sits over a rectangle of the page, so dragging on it turns the model and the wheel zooms.
 */
export class ModelViewer {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  private holder = new THREE.Group();
  private set = new THREE.Group();
  private lens: Lens;
  private air: Air | null = null;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1.3);
  private key = new THREE.DirectionalLight(0xffd9a8, 6);
  private rimL = new THREE.DirectionalLight(0x9fe8ee, 1.9);
  private rimR = new THREE.DirectionalLight(0xffa860, 1.6);
  private biome: Biome | null = null;
  private props: THREE.Object3D[] = [];
  private rig: CharacterRig | null = null;
  private yaw = 0.75;
  private pitch = 0.16;
  private zoom = 1;
  private fit = 6;
  private mid = 1;
  private dragging = false;
  private raf = 0;
  /** Fingers on the stage, for pinching. */
  private fingers = new Map<number, { x: number; y: number }>();
  /** The rest of a centipede. */
  private train: CharacterRig[] = [];
  private wanted: CharacterId | null = null;
  private shown: CharacterId = 'kiwi';
  private last = performance.now();
  /** Show the walk cycle (true) or standing still. */
  walking = true;

  /** `hole` leaves a square of the page beneath visible (the 2D sprite), in canvas coordinates. */
  constructor(parent: HTMLElement, rect: Rect, hole?: { x: number; y: number; size: number }) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'model-viewer';
    Object.assign(this.canvas.style, { position: 'absolute', zIndex: '2', cursor: 'grab', touchAction: 'none' });
    if (hole) {
      const [a, b, c, d] = [hole.x, hole.y, hole.x + hole.size, hole.y + hole.size];
      this.canvas.style.clipPath = `path(evenodd, 'M0 0H${rect.width}V${rect.height}H0Z M${a} ${b}H${c}V${d}H${a}Z')`;
    }
    parent.appendChild(this.canvas);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(isTouch() ? 1024 : 2048, isTouch() ? 1024 : 2048);
    this.key.shadow.bias = -0.0005;
    this.key.shadow.normalBias = 0.03;
    Object.assign(this.key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
    this.scene.add(this.hemi, this.key, this.rimL, this.rimR, this.set, this.holder);
    this.lens = new Lens(this.renderer, this.scene, this.camera);
    this.setRect(rect);

    this.canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.loop();
  }

  setRect(r: Rect): void {
    Object.assign(this.canvas.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
    this.renderer.setSize(r.width, r.height, false);
    this.lens.setSize(r.width, r.height, this.renderer.getPixelRatio());
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
  }

  /** Shows a character; `silhouette` hides everything but its outline shape (not met yet). */
  async show(id: CharacterId, silhouette: boolean): Promise<void> {
    this.wanted = id;
    await Promise.all([loadCharacters([id]), loadPlace(HOME[id] ?? 'bush')]); // phones fetch them one by one
    if (this.wanted !== id || !this.canvas.isConnected) return; // moved on meanwhile
    this.dress(HOME[id] ?? 'bush');
    this.holder.clear();
    this.rig = buildCharacter(id);
    this.shown = id;
    this.train = id === 'centipede' ? Array.from({ length: 5 }, () => buildCharacter(id)) : [];
    this.train.forEach((r, i) => {
      // Lies in a gentle curve behind its head.
      r.root.position.set(-1.12 * (i + 1), 0, 0.05 * (i + 1) ** 2);
      r.root.rotation.y = 0.1 * (i + 1);
      this.rig!.root.add(r.root);
    });
    if (silhouette) this.rig.root.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).material = SILHOUETTE) : undefined));
    this.rig.root.traverse((o) => (o.castShadow = true));
    // Centre it and frame it, whatever its size.
    const box = (this.rig.box ?? new THREE.Box3().setFromObject(this.rig.root)).clone();
    if (this.train.length) box.min.x -= 4.4;
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    this.rig.root.position.set(-centre.x, 0, -centre.z);
    const across = Math.max(size.x, size.z) / Math.min(1.35, this.camera.aspect);
    this.fit = Math.max(across, size.y) * 1.95 + 0.7;
    this.mid = size.y * 0.5;
    this.yaw = 0.75;
    this.zoom = 1;
    this.holder.add(this.rig.root);
  }

  /** Builds the place around the stage: ground, a backdrop of plants or rocks, mist and light. */
  private dress(biome: Biome): void {
    if (biome === this.biome) return;
    this.biome = biome;
    this.air?.dispose();
    this.set.clear();
    const mood: Mood = MOOD[biome];
    this.scene.background = new THREE.Color(STUDIO[biome].fog);
    this.scene.fog = new THREE.FogExp2(STUDIO[biome].fog, STUDIO[biome].density);
    this.scene.environment?.dispose();
    this.scene.environment = environment(this.renderer, mood);
    this.scene.environmentIntensity = 0.55;
    this.hemi.color.set(mood.hemi[0]);
    this.hemi.intensity = STUDIO[biome].hemi;
    this.key.intensity = STUDIO[biome].key;
    this.props = [];
    this.hemi.groundColor.set(mood.hemi[1]);
    SHARED.uRim.value.setRGB(...mood.rim);
    this.lens.setMood(mood);
    const R = 60;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(R, R).rotateX(-Math.PI / 2),
      groundMaterial(biome, 13, { w: 1e4, h: 1e4 }, mood.ground) ?? new THREE.MeshStandardMaterial({ color: 0x33391f, roughness: 1 }),
    );
    ground.receiveShadow = true;
    this.set.add(ground);
    const rng = createRng(9);
    const ring = (name: string, n: number, r0: number, r1: number, s0: number, s1: number, y = 0) => {
      const src = model(name);
      if (!src) return;
      const proto = src.clone(true);
      dress(proto, 0.4, biome === 'volcano' ? 'ember' : 'lantern');
      for (let i = 0; i < n; i++) {
        const o = proto.clone(true);
        const a = ((i + rng() * 0.7) / n) * Math.PI * 2;
        const r = r0 + rng() * (r1 - r0);
        o.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        o.rotation.y = rng() * 6.28;
        o.scale.setScalar(s0 + rng() * (s1 - s0));
        this.set.add(o);
        this.props.push(o);
      }
    };
    if (biome === 'bush') {
      ring('fern', 16, 4.6, 7.5, 0.7, 1.2);
      ring('ponga', 8, 11.5, 15, 1.2, 1.7);
      ring('bigtree', 9, 15, 20, 1.0, 1.4);
      ring('rock1', 5, 5.5, 8.5, 0.4, 0.8, 0.15);
    } else if (biome === 'winter') {
      ring('pine', 16, 11, 19, 1.1, 1.9);
      ring('snowrock', 9, 5, 9, 0.3, 1.0, 0.1);
    } else if (biome === 'autumn') {
      ring('beech1', 5, 9, 13, 0.9, 1.2);
      ring('bigbeech', 9, 14, 20, 0.9, 1.3);
      ring('leafpile', 7, 4.8, 8, 0.5, 0.9);
      ring('stump', 4, 5.5, 8.5, 0.6, 0.9);
    } else if (biome === 'caves') {
      ring('stalagmite1', 11, 7, 16, 0.8, 2.6);
      ring('stalagmite2', 7, 9, 18, 1.2, 3);
      ring('mushrooms', 11, 4.4, 8, 0.6, 1.2);
    } else if (biome === 'volcano') {
      ring('basalt', 13, 8, 18, 1, 2.8);
      ring('lavarock1', 8, 5, 9, 0.4, 1, 0.1);
      ring('charred', 5, 9, 13, 0.9, 1.3);
    } else if (biome === 'geysers') {
      ring('sinter2', 11, 7, 17, 0.7, 2.4);
      ring('sinter1', 8, 5, 9, 0.3, 0.9, 0.1);
      ring('deadtree', 6, 9, 14, 0.9, 1.4);
      const steam: Plume[] = [];
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.4;
        const at = { x: Math.cos(a) * 9.5, z: Math.sin(a) * 9.5 };
        const p = pool('hot', 2.6, { sky: mood.fog, sun: new THREE.Vector3(...mood.sunAt) });
        p.position.x = at.x;
        p.position.z = at.z;
        this.set.add(p);
        steam.push({ ...at, w: 5, h: 7 });
      }
      this.set.add(plumes(steam, 0xf6faf8, 0.4));
    } else if (biome === 'fiord') {
      ring('cliff', 9, 17, 19, 1.0, 1.3);
      ring('rimu1', 6, 10.5, 14, 0.9, 1.2);
      ring('fern', 14, 4.8, 8, 0.7, 1.2);
      ring('fiordrock', 6, 5.5, 9, 0.4, 0.9, 0.15);
    } else if (biome === 'swamp') {
      ring('bigswamp', 8, 14, 19, 0.9, 1.3);
      ring('swamptree1', 5, 10, 13, 0.9, 1.2);
      ring('cattail', 11, 5, 9.5, 0.6, 1.1);
      ring('fern', 9, 4.6, 8, 0.6, 1.0);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + 0.9;
        const p = pool('bog', 2.8, { sky: 0x93a878, sun: new THREE.Vector3(...mood.sunAt) });
        p.position.set(Math.cos(a) * 8.5, p.position.y, Math.sin(a) * 8.5);
        this.set.add(p);
      }
    } else if (biome === 'desert') {
      ring('redrock1', 8, 5, 9, 0.35, 1.1, 0.15);
      ring('hoodoo', 7, 10, 16, 1.1, 2.4, 0.5);
      ring('redrock2', 6, 12, 18, 1.6, 3.2, 0.5);
      ring('cactus1', 6, 7.5, 12, 0.9, 1.4);
      ring('cactus2', 8, 4.8, 8, 0.8, 1.3);
    } else {
      ring('seastack', 13, 7, 17, 0.5, 2.4);
      ring('driftlog', 3, 6, 8, 0.7, 0.9, 0.3);
    }
    this.air = new Air(mood, { w: 24, h: 24 }, rng, 0.22);
    this.air.group.position.set(-12, 0, -12);
    this.set.add(this.air.group);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    this.air?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private loop = (): void => {
    const now = performance.now();
    const dt = Math.min(100, now - this.last);
    this.last = now;
    SHARED.uTime.value = now / 1000;
    if (!this.dragging) this.yaw += dt * 0.00018; // slow turntable
    this.rig?.animate({ dtMs: dt, time: now, speed: this.walking ? 4 : 0, pose: this.walking ? 'walk' : (AT_REST[this.shown] ?? 'walk') });
    this.train.forEach((r, i) => r.animate({ dtMs: dt, time: now, speed: this.walking ? 4 : 0, pose: i === this.train.length - 1 ? 'centipede-tail' : 'centipede-seg', link: i + 1 }));
    const d = this.fit * this.zoom;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.camera.position.set(s * Math.cos(this.pitch) * d, Math.sin(this.pitch) * d + this.mid, c * Math.cos(this.pitch) * d);
    this.camera.lookAt(0, this.mid, 0);
    // Scenery only stands behind the subject, never between it and the camera.
    for (const o of this.props) o.visible = o.position.x * s + o.position.z * c < 1.5;
    // The lights ride with the camera: warm key from one side, cold rim from behind.
    const from = (l: THREE.DirectionalLight, angle: number, y: number) => l.position.set(Math.sin(this.yaw + angle) * 9, y, Math.cos(this.yaw + angle) * 9);
    from(this.key, 0.85, 8);
    from(this.rimL, -2.5, 6);
    from(this.rimR, 2.2, 3);
    const px = this.canvas.height;
    this.air?.update(now / 1000, CENTRE, px);
    this.lens.render(now / 1000, 0);
    this.raf = requestAnimationFrame(this.loop);
  };

  private onDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.fingers.set(e.pointerId, pageToStage(stage(), e.clientX, e.clientY));
    this.canvas.style.cursor = 'grabbing';
  };

  private onMove = (e: PointerEvent): void => {
    const was = this.fingers.get(e.pointerId);
    if (!was) return;
    const s = stage();
    const at = pageToStage(s, e.clientX, e.clientY);
    const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const apart = (p: { x: number; y: number }) => Math.max(10, Math.hypot(p.x - other.x, p.y - other.y));
      this.zoomBy(apart(was) / apart(at));
    } else {
      this.yaw -= ((at.x - was.x) / s.scale) * 0.01;
      this.pitch = Math.max(0.03, Math.min(1.2, this.pitch + ((at.y - was.y) / s.scale) * 0.006));
    }
    this.fingers.set(e.pointerId, at);
  };

  private onUp = (e: PointerEvent): void => {
    this.fingers.delete(e.pointerId);
    this.dragging = this.fingers.size > 0;
    this.canvas.style.cursor = 'grab';
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoomBy(1 + Math.sign(e.deltaY) * 0.1);
  };

  private zoomBy(k: number): void {
    this.zoom = Math.max(0.45, Math.min(1.6, this.zoom * k));
  }
}
