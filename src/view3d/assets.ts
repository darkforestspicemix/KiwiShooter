import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Biome } from '../config/chapters';
import { isTouch } from '../view/stage';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * The sculpted models and textures in public/art (made by tools/art). Loaded once, on the first use of 3D.
 * Anything that fails to load is simply missing: callers fall back to the simple code-built shapes.
 * Phones and tablets get copies with smaller textures (tools/art/phone.mjs), and characters and scenery only when a map needs them:
 * a phone's browser closes a page that takes too much memory.
 */

export const CHARACTER_MODELS = ['kiwi', 'rat', 'cat', 'possum', 'dog', 'stoat', 'matriarch', 'hedgehog', 'bighog', 'boar', 'stag', 'whitepossum', 'goat', 'ferret', 'wallaby', 'skitter', 'spider', 'centipede', 'leech', 'lizard', 'basilisk', 'croc', 'rattler', 'viper', 'scorpion', 'cobra', 'salamander', 'beetle', 'toad', 'dartfrog', 'eel', 'otter', 'hare', 'tahr', 'crab', 'octopus', 'jellyfish', 'wasp', 'weasel'] as const;
/** Things that turn up on every map. */
const PROP_MODELS = ['crate', 'honey', 'plume', 'portal', 'grub', 'egg', 'nest', 'burrow'];
/** What grows and lies about on each map. */
export const PLACE_MODELS: Record<Biome, readonly string[]> = {
  bush: ['tree1', 'tree2', 'bigtree', 'ponga', 'fern', 'rock1', 'rock2', 'rock3', 'log'],
  winter: ['pine', 'snowrock', 'drift', 'log'],
  coast: ['seastack', 'driftlog'],
  autumn: ['beech1', 'beech2', 'beech3', 'bigbeech', 'leafpile', 'stump', 'fern', 'rock1', 'rock2', 'log'],
  caves: ['caverock', 'stalagmite1', 'stalagmite2', 'stalactite', 'mushrooms'],
  volcano: ['basalt', 'lavarock1', 'lavarock2', 'charred', 'log'],
  geysers: ['sinter1', 'sinter2', 'vent', 'deadtree', 'driftlog'],
  fiord: ['rimu1', 'rimu2', 'fiordrock', 'cliff', 'log', 'fern', 'ponga'],
  swamp: ['swamptree1', 'swamptree2', 'bigswamp', 'swamplog', 'cattail', 'fern'],
  desert: ['redrock1', 'redrock2', 'hoodoo', 'arch', 'cactus1', 'cactus2', 'timber', 'wreck', 'dune'],
};
const BIOMES = Object.keys(PLACE_MODELS) as Biome[];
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

const tex = new THREE.TextureLoader();
const scenery = new Map<string, Promise<void>>();

function sceneryModel(name: string): Promise<void> {
  let p = scenery.get(name);
  if (!p) {
    p = gltf.loadAsync(artUrl(`${name}.glb`)).then((g) => void models.set(name, g.scene));
    p.catch(() => scenery.delete(name));
    scenery.set(name, p);
  }
  return p;
}

function groundTexture(name: string): Promise<void> {
  let p = scenery.get(name);
  if (!p) {
    p = tex.loadAsync(artUrl(`${name}.webp`)).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (!name.endsWith('-n')) t.colorSpace = THREE.SRGBColorSpace;
      textures.set(name, t);
    });
    p.catch(() => scenery.delete(name));
    scenery.set(name, p);
  }
  return p;
}

const placeParts = (b: Biome): [string, Promise<void>][] => [
  ...PLACE_MODELS[b].map((n): [string, Promise<void>] => [n, sceneryModel(n)]),
  ...['', '-n'].map((s): [string, Promise<void>] => [`ground-${b}${s}`, groundTexture(`ground-${b}${s}`)]),
];

const missing = (name: string) => (err: unknown) => console.warn(`3D art missing: ${name}`, err);
const ready = new Set<Biome>();

/** Downloads a map's scenery if it isn't here yet. Never rejects. */
export async function loadPlace(b: Biome): Promise<void> {
  if (ready.has(b)) return;
  await Promise.all(placeParts(b).map(([n, p]) => p.catch(missing(n))));
  ready.add(b);
}

export const hasPlace = (b: Biome): boolean => ready.has(b);

let listener: ((fraction: number) => void) | undefined;

/**
 * Downloads everything the 3D view needs, reporting how far it is. Never rejects. Safe to call repeatedly.
 * `first` and `place`: the characters and the map to have ready on a phone; computers fetch them all.
 */
export function loadAssets(onProgress?: (fraction: number) => void, first: readonly CharacterModel[] = [], place: Biome = 'bush'): Promise<void> {
  listener = onProgress ?? listener;
  loading ??= isTouch() ? run(first, [place]) : run(CHARACTER_MODELS, BIOMES);
  return loading;
}

async function run(first: readonly CharacterModel[], places: readonly Biome[]): Promise<void> {
  let total = 0;
  let done = 0;
  const soft = <T>(name: string, p: Promise<T>, use?: (v: T) => void) => {
    total++;
    return p
      .then(use)
      .catch(missing(name))
      .then(() => listener?.(++done / total));
  };
  const parts = new Map([...PROP_MODELS.map((n): [string, Promise<void>] => [n, sceneryModel(n)]), ...places.flatMap(placeParts)]);
  await Promise.all([
    ...first.map((id) => soft(id, character(id))),
    ...[...parts].map(([n, p]) => soft(n, p)),
    ...CARD_KINDS.map((n) =>
      soft(n, tex.loadAsync(artUrl(`${n}.webp`)), (t) => {
        t.flipY = false; // glTF's convention: these are used on glTF models
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        textures.set(n, t);
      }),
    ),
  ]);
  for (const b of places) ready.add(b);
}
