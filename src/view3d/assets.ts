import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { isTouch } from '../view/stage';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * The sculpted models and textures in public/art (made by tools/art). Loaded once, on the first use of 3D.
 * Anything that fails to load is simply missing: callers fall back to the simple code-built shapes.
 * Phones and tablets get copies with smaller textures (tools/art/phone.mjs), and characters only when a map needs them:
 * a phone's browser closes a page that takes too much memory.
 */

export const CHARACTER_MODELS = ['kiwi', 'rat', 'cat', 'possum', 'dog', 'stoat', 'matriarch', 'hedgehog', 'bighog', 'boar'] as const;
export const SCENERY_MODELS = ['tree1', 'tree2', 'bigtree', 'ponga', 'pine', 'fern', 'rock1', 'rock2', 'rock3', 'snowrock', 'drift', 'seastack', 'log', 'driftlog', 'crate', 'honey', 'plume', 'portal', 'grub', 'egg', 'nest', 'burrow'] as const;
/** Soft cut-out textures shared by all feathers and leaves. */
export const CARD_KINDS = ['feather', 'frond', 'leaves', 'needles', 'emblem'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

const models = new Map<string, THREE.Object3D>();
const textures = new Map<string, THREE.Texture>();
let loading: Promise<void> | null = null;

/** Where the game's art lives, next to the page (works under any base path). */
export const artUrl = (file: string): string => `${import.meta.env.BASE_URL}art/${isTouch() ? 'phone/' : ''}${file}`;

export function model(name: string): THREE.Object3D | null {
  return models.get(name) ?? null;
}

export function texture(name: string): THREE.Texture | null {
  return textures.get(name) ?? null;
}

export type CharacterModel = (typeof CHARACTER_MODELS)[number];
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cast = new Map<CharacterModel, Promise<void>>();

function character(id: CharacterModel): Promise<void> {
  let p = cast.get(id);
  if (!p) {
    p = gltf
      .loadAsync(artUrl(`${id}.glb`))
      .then((g) => void models.set(id, g.scene))
      .catch((err: unknown) => {
        console.warn(`3D art missing: ${id}`, err);
        cast.delete(id); // a phone may just have lost its connection: ask again next time
      });
    cast.set(id, p);
  }
  return p;
}

/** Downloads these characters if they aren't here yet. Never rejects. */
export function loadCharacters(ids: readonly CharacterModel[]): Promise<void> {
  return Promise.all(ids.map(character)).then(() => {});
}

let listener: ((fraction: number) => void) | undefined;

/**
 * Downloads everything the 3D view needs, reporting how far it is. Never rejects. Safe to call repeatedly.
 * `first`: the characters to have ready on a phone; computers fetch them all.
 */
export function loadAssets(onProgress?: (fraction: number) => void, first: readonly CharacterModel[] = []): Promise<void> {
  listener = onProgress ?? listener;
  loading ??= run(isTouch() ? first : CHARACTER_MODELS);
  return loading;
}

async function run(first: readonly CharacterModel[]): Promise<void> {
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
    ...first.map((id) => soft(id, character(id), () => {})),
    ...SCENERY_MODELS.map((n) =>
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
