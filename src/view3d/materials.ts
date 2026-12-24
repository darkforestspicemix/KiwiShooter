import * as THREE from 'three';

/** Three hard light bands: the cel-shaded look. */
let gradient: THREE.DataTexture | null = null;
function toonGradient(): THREE.DataTexture {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const toonCache = new Map<number, THREE.MeshToonMaterial>();

/** Shared cel-shaded material per colour. Clone it if a single object needs to tint. */
export function toon(color: number): THREE.MeshToonMaterial {
  let m = toonCache.get(color);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
    toonCache.set(color, m);
  }
  return m;
}

export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1a1208, side: THREE.BackSide });

/**
 * Adds a dark outline to a mesh (the "inverted hull" trick): a slightly larger copy drawn back-faces only.
 * `thickness` is in scene units.
 */
export function outlined(mesh: THREE.Mesh, thickness = 0.06): THREE.Mesh {
  const hull = new THREE.Mesh(mesh.geometry, OUTLINE);
  mesh.geometry.computeBoundingSphere();
  const r = mesh.geometry.boundingSphere?.radius || 1;
  hull.scale.setScalar(1 + thickness / r);
  hull.raycast = () => {};
  mesh.add(hull);
  return mesh;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

/** Shared geometry by key, so short-lived objects (shots, pickups) don't leak GPU memory. */
export function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    g.userData.shared = true;
    geoCache.set(key, g);
  }
  return g as T;
}

export const isShared = (g: THREE.BufferGeometry): boolean => !!g.userData.shared;
