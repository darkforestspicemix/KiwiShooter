import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OUTLINE } from './materials';

/**
 * Cuts draw calls: inside every group, meshes that share a material (and don't move on their own)
 * are merged into one mesh, and all their outlines into one outline mesh. Groups themselves stay,
 * so anything that animates (legs, head, a rolling ball) still moves as before.
 * Meshes listed in `keep` (e.g. the body that flashes when hit) are left as they are.
 */
export function mergeStatic(root: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  // Bottom-up, so nested groups (spikes inside a body) merge first.
  const groups: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) groups.push(o);
  });
  for (const g of groups.reverse()) mergeChildren(g, keep);
}

function isHull(o: THREE.Object3D): boolean {
  return (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material === OUTLINE;
}

function mergeChildren(group: THREE.Object3D, keep: THREE.Object3D[]): void {
  // Leaf meshes: a mesh whose only children are its outline.
  const meshes = group.children.filter(
    (c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && !isHull(c) && !keep.includes(c) && c.children.every(isHull),
  );
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    byMaterial.set(mat, [...(byMaterial.get(mat) ?? []), m]);
  }
  const hulls: THREE.BufferGeometry[] = [];
  const merged: THREE.Mesh[] = [];
  for (const [mat, list] of byMaterial) {
    if (list.length < 2 && list.every((m) => m.children.length === 0)) continue; // nothing to gain
    const geos = list.map((m) => {
      m.updateMatrix();
      return m.geometry.clone().applyMatrix4(m.matrix);
    });
    for (const m of list) {
      for (const h of m.children.filter(isHull)) {
        h.updateMatrix();
        hulls.push((h as THREE.Mesh).geometry.clone().applyMatrix4(m.matrix.clone().multiply(h.matrix)));
      }
    }
    const g = mergeGeometries(geos.map(stripToCommon), false);
    if (!g) continue;
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = list.some((m) => m.castShadow);
    mesh.receiveShadow = true;
    merged.push(mesh);
    for (const m of list) group.remove(m);
  }
  if (hulls.length) {
    const hg = mergeGeometries(hulls.map(stripToCommon), false);
    if (hg) {
      const hull = new THREE.Mesh(hg, OUTLINE);
      hull.raycast = () => {};
      merged.push(hull);
    }
  }
  for (const m of merged) group.add(m);
}

/** Merging needs identical attributes and indexing: keep position + normal, non-indexed. */
function stripToCommon(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const ni = g.index ? g.toNonIndexed() : g;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', ni.getAttribute('position'));
  out.setAttribute('normal', ni.getAttribute('normal'));
  return out;
}
