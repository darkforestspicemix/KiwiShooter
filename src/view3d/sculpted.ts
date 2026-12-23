import * as THREE from 'three';
import { CARD_KINDS, type CardKind } from './assets';
import { cardMaterial, solidMaterial } from './pbr';

/** Materials for the sculpted scenery (tools/art). */

/** Light from within: lantern mushrooms are blue, embers in the basalt orange. */
const LIT = { ember: [0xff3008, 1.7], lantern: [0x1488ff, 1.25] } as const;

const isCard = (name: string): name is CardKind => (CARD_KINDS as readonly string[]).includes(name);

/** Fresh materials for one model, so a single model can fade or flash; compiled shaders are shared. */
export function dress(root: THREE.Object3D, rim = 1, lit: keyof typeof LIT = 'lantern'): THREE.MeshStandardMaterial[] {
  const made = new Map<string, THREE.MeshStandardMaterial>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    const name = src.name.split('.')[0];
    let m = made.get(name);
    if (!m) {
      if (name === 'glow') {
        const [emissive, emissiveIntensity] = LIT[lit];
        m = new THREE.MeshStandardMaterial({ color: 0x0a0f12, roughness: 0.5, emissive, emissiveIntensity });
      } else m = isCard(name) ? cardMaterial(name, rim) : solidMaterial(src, rim);
      m.name = name;
      made.set(name, m);
    }
    mesh.material = m;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return [...made.values()];
}
