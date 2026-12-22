import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ENEMIES } from '../src/config/balance';
import { CHARACTERS, buildCharacter, type CharacterId } from '../src/view3d/characters';

const ids = Object.keys(CHARACTERS) as CharacterId[];

/** Bounding box of what is actually shown (hidden alternate poses don't count). */
function visibleBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    let shown = true;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) shown = false;
    if (shown && (o as THREE.Mesh).isMesh) box.expandByObject(o, false);
  });
  return box;
}

describe('3D characters', () => {
  it('there is a character for the kiwi and every enemy', () => {
    for (const kind of Object.keys(ENEMIES)) expect(ids).toContain(kind);
    expect(ids).toContain('kiwi');
  });

  it.each(ids)('%s builds, has a tintable body, stands on the ground and animates without errors', (id) => {
    const r = buildCharacter(id);
    expect(r.root).toBeInstanceOf(THREE.Object3D);
    expect(r.body).toBeInstanceOf(THREE.Mesh);
    expect(r.iconHeight).toBeGreaterThan(0);
    const box = visibleBox(r.root);
    expect(box.min.y).toBeGreaterThan(-0.3); // not sunk into the ground
    expect(box.max.y).toBeLessThan(r.iconHeight + 1); // the icon floats above it
    for (const pose of [id, 'hedgehog-curled', 'bighog-ball', 'burrowed']) {
      expect(() => r.animate({ dtMs: 16, time: 1000, speed: 5, pose })).not.toThrow();
      // Every pose stands on the ground (the burrow mound is meant to be half in the snow).
      if (pose !== 'burrowed') expect(visibleBox(r.root).min.y).toBeGreaterThan(-0.3);
    }
  });

  it('each build is independent: tinting one body does not tint another', () => {
    const a = buildCharacter('rat');
    const b = buildCharacter('rat');
    (a.body.material as THREE.MeshToonMaterial).emissive.set(0xffffff);
    expect((b.body.material as THREE.MeshToonMaterial).emissive.getHex()).toBe(0);
  });

  it('bosses are bigger than their minions', () => {
    const size = (id: CharacterId) => new THREE.Box3().setFromObject(buildCharacter(id).root).getSize(new THREE.Vector3()).length();
    expect(size('boar')).toBeGreaterThan(size('rat'));
    expect(size('matriarch')).toBeGreaterThan(size('stoat'));
    expect(size('bighog')).toBeGreaterThan(size('hedgehog'));
  });
});
