import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * The sculpted models and textures in public/art (made by tools/art). Loaded once, on the first use of 3D.
 * Anything that fails to load is simply missing: callers fall back to the simple code-built shapes.
 */

export const CHARACTER_MODELS = ['kiwi', 'rat', 'cat', 'possum', 'dog', 'stoat', 'matriarch', 'hedgehog', 'bighog', 'boar'] as const;
export const SCENERY_MODELS = ['tree1', 'tree2', 'bigtree', 'ponga', 'pine', 'fern', 'rock1', 'rock2', 'rock3', 'snowrock', 'drift', 'seastack', 'log', 'driftlog', 'crate', 'honey', 'plume', 'portal'] as const;
/** One-piece characters with a skeleton (tools/art/rigged.py), on trial next to the ones above. */
export const RIGGED_MODELS = ['kiwi2', 'cat2'] as const;
/** Soft cut-out textures shared by all feathers, fur and leaves. */
export const CARD_KINDS = ['feather', 'fur', 'frond', 'leaves', 'needles', 'emblem'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

const models = new Map<string, THREE.Object3D>();
const textures = new Map<string, THREE.Texture>();
let loading: Promise<void> | null = null;

/** Where the game's art lives, next to the page (works under any base path). */
export const artUrl = (file: string): string => `${import.meta.env.BASE_URL}art/${file}`;

export function model(name: string): THREE.Object3D | null {
  return models.get(name) ?? null;
}

export function texture(name: string): THREE.Texture | null {
  return textures.get(name) ?? null;
}

let listener: ((fraction: number) => void) | undefined;

/** Downloads everything the 3D view needs, reporting how far it is. Never rejects. Safe to call repeatedly. */
export function loadAssets(onProgress?: (fraction: number) => void): Promise<void> {
  listener = onProgress ?? listener;
  loading ??= run();
  return loading;
}

async function run(): Promise<void> {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tex = new THREE.TextureLoader();
  let total = 0;
  let done = 0;
  const soft = <T>(name: string, p: Promise<T>, use: (v: T) => void) => {
    total++;
    return p
      .then(use)
      .catch((err: unknown) => console.warn(`3D art missing: ${name}`, err))
      .then(() => listener?.(++done / total));
  };
  await Promise.all([
    ...[...CHARACTER_MODELS, ...RIGGED_MODELS, ...SCENERY_MODELS].map((n) =>
      soft(n, gltf.loadAsync(artUrl(`${n}.glb`)), (g) => {
        models.set(n, g.scene);
      }),
    ),
    ...CARD_KINDS.map((n) =>
      soft(n, tex.loadAsync(artUrl(`${n}.webp`)), (t) => {
        t.flipY = false; // glTF's convention: these are used on glTF models
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        textures.set(n, t);
      }),
    ),
    ...['bush', 'winter', 'coast'].flatMap((b) =>
      ['', '-n'].map((s) =>
        soft(`ground-${b}${s}`, tex.loadAsync(artUrl(`ground-${b}${s}.webp`)), (t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 8;
          if (!s) t.colorSpace = THREE.SRGBColorSpace;
          textures.set(`ground-${b}${s}`, t);
        }),
      ),
    ),
  ]);
}
