import * as THREE from 'three';

let soft: THREE.CanvasTexture | null = null;
let scorch: THREE.CanvasTexture | null = null;

/** A soft round falloff, white with alpha. */
export function glowMap(): THREE.CanvasTexture {
  if (soft) return soft;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  soft = new THREE.CanvasTexture(c);
  return soft;
}

/** A burnt patch with ragged rays. */
export function scorchTexture(): THREE.CanvasTexture {
  if (scorch) return scorch;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 70; i++) {
    const a = i * 2.39996;
    const d = ((i * 37) % 70) * 0.9;
    const r = 22 + ((i * 53) % 34);
    const [px, py] = [128 + Math.cos(a) * d, 128 + Math.sin(a) * d];
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  scorch = new THREE.CanvasTexture(c);
  return scorch;
}

/** A soft additive light sprite: cheap glow for effects, the portal and pickups. */
export function glow(color: number, size: number, opacity = 0.8): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color, blending: THREE.AdditiveBlending, transparent: true, opacity, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}
