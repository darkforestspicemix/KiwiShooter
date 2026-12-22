import * as THREE from 'three';
import { buildCharacter, type CharacterId, type CharacterRig } from './characters';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SILHOUETTE = new THREE.MeshBasicMaterial({ color: 0x050805 });

/**
 * A small 3D stage for one character (the gallery). Its own canvas sits over a rectangle of the page,
 * on top of Phaser's canvas, so dragging on it rotates the model and the wheel zooms.
 */
export class ModelViewer {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  private holder = new THREE.Group();
  private stage: THREE.Mesh;
  private rig: CharacterRig | null = null;
  private yaw = -0.7;
  private pitch = 0.32;
  private zoom = 1;
  private fit = 6;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private raf = 0;
  private last = performance.now();
  /** Show the walk cycle (true) or standing still. */
  walking = true;

  constructor(parent: HTMLElement, rect: Rect) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'model-viewer';
    Object.assign(this.canvas.style, { position: 'absolute', zIndex: '2', cursor: 'grab', touchAction: 'none' });
    parent.appendChild(this.canvas);
    this.setRect(rect);

    const sun = new THREE.DirectionalLight(0xfff4dc, 1.7);
    sun.position.set(-4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
    this.scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x3a4a2a, 1.5), sun, this.holder);
    this.stage = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshToonMaterial({ color: 0x2f5a26 }));
    this.stage.rotation.x = -Math.PI / 2;
    this.stage.receiveShadow = true;
    this.scene.add(this.stage);

    this.canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.loop();
  }

  setRect(r: Rect): void {
    Object.assign(this.canvas.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
  }

  /** Shows a character; `silhouette` hides everything but its outline shape (not met yet). */
  show(id: CharacterId, silhouette: boolean): void {
    this.holder.clear();
    this.rig = buildCharacter(id);
    if (silhouette) this.rig.root.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).material = SILHOUETTE) : undefined));
    this.rig.root.traverse((o) => (o.castShadow = true));
    // Centre it and frame it, whatever its size.
    const box = new THREE.Box3().setFromObject(this.rig.root);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    this.rig.root.position.set(-centre.x, 0, -centre.z);
    this.fit = Math.max(size.x, size.y * 1.4, size.z) * 2.2 + 1;
    this.stage.scale.setScalar(Math.max(size.x, size.z) * 0.75 + 0.4); // a disc just bigger than the character
    this.zoom = 1;
    this.holder.add(this.rig.root);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    this.renderer.dispose();
    this.canvas.remove();
  }

  private loop = (): void => {
    const now = performance.now();
    const dt = Math.min(100, now - this.last);
    this.last = now;
    if (!this.dragging) this.yaw += dt * 0.0004; // slow turntable
    if (this.rig) this.rig.animate({ dtMs: dt, time: now, speed: this.walking ? 4 : 0, pose: 'walk' });
    const d = this.fit * this.zoom;
    this.camera.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, Math.sin(this.pitch) * d + 0.6, Math.cos(this.yaw) * Math.cos(this.pitch) * d);
    this.camera.lookAt(0, this.fit * 0.12, 0);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };

  private onDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.canvas.style.cursor = 'grabbing';
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.yaw -= (e.clientX - this.lastX) * 0.01;
    this.pitch = Math.max(0.05, Math.min(1.2, this.pitch + (e.clientY - this.lastY) * 0.006));
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onUp = (): void => {
    this.dragging = false;
    this.canvas.style.cursor = 'grab';
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoom = Math.max(0.5, Math.min(2, this.zoom * (1 + Math.sign(e.deltaY) * 0.1)));
  };
}
