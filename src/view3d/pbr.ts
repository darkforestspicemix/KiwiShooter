import * as THREE from 'three';
import { texture, type CardKind } from './assets';

/** Values shared by every material's shader, updated once a frame. */
export const SHARED = {
  uTime: { value: 0 },
  /** Cool light catching the edges of characters, so they stand out from the ground. */
  uRim: { value: new THREE.Color(0.25, 0.5, 0.55) },
};

const RIM = /* glsl */ `
  #include <emissivemap_fragment>
  {
    float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
    vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, -0.35, 0.0)).xyz);
    totalEmissiveRadiance += uRim * rim * saturate(dot(normal, upV) * 0.7 + 0.35) * uRimK;
  }`;

/** Characters' opaque parts: the baked textures plus rim light. One material per character, so it can flash. */
export function solidMaterial(src: THREE.MeshStandardMaterial, rim = 1): THREE.MeshStandardMaterial {
  const m = src.clone();
  m.envMapIntensity = 1.1;
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = SHARED.uRim;
    s.uniforms.uRimK = { value: rim };
    s.fragmentShader = `uniform vec3 uRim; uniform float uRimK;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', RIM)}`;
  };
  m.customProgramCacheKey = () => 'solid-rim';
  return m;
}

const LEAFY: Partial<Record<CardKind, number>> = { frond: 0.10, leaves: 0.07, needles: 0.035 };

/** Feathers, fur and leaves: cut-out cards, softly lit from both sides. Leaves also sway and let light through. */
export function cardMaterial(kind: CardKind, rim = 1): THREE.MeshStandardMaterial {
  const sway = LEAFY[kind] ?? 0;
  const gain = sway ? 1.55 : kind === 'emblem' ? 0.55 : 1.75;
  const cut = kind === 'frond' ? 0.62 : 0.45; // fronds are lacy: a higher threshold keeps the gaps open at a distance
  const m = new THREE.MeshStandardMaterial({
    map: texture(kind),
    vertexColors: kind !== 'emblem',
    // Leaves lean warm, against the cool light of the forest.
    color: sway ? new THREE.Color(gain * 1.05, gain * 1.0, gain * 0.7) : new THREE.Color(gain, gain, kind === 'emblem' ? gain * 0.55 : gain),
    roughness: sway ? 0.68 : 0.72,
    metalness: 0,
    alphaTest: cut,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
  m.envMapIntensity = sway ? 0.4 : 0.8;
  m.userData.cut = cut;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = SHARED.uTime;
    s.uniforms.uRim = SHARED.uRim;
    s.uniforms.uRimK = { value: sway ? rim * 0.12 : rim };
    s.uniforms.uSway = { value: sway };
    // Leaves always show their upper side to the light, whichever way the card was modelled.
    s.vertexShader = `uniform float uTime; uniform float uSway;\n${s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if (uSway > 0.0 && objectNormal.y < 0.0) objectNormal = -objectNormal;').replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      {
        vec3 anchor = vec3(modelMatrix[3].x, 0.0, modelMatrix[3].z);
        #ifdef USE_INSTANCING
          anchor += instanceMatrix[3].xyz;
        #endif
        float ph = dot(anchor.xz, vec2(0.7, 0.9)) + position.x * 0.8 + position.z * 0.6;
        float k = uSway * smoothstep(0.1, 3.0, length(position.xz) + position.y * 0.35);
        transformed.xz += vec2(sin(uTime * 1.1 + ph), cos(uTime * 0.9 + ph * 1.3)) * k;
        transformed.y += sin(uTime * 1.7 + ph * 2.0) * k * 0.6;
      }`,
    )}`;
    // Cards are lit by the surface they grow from, so front and back faces shade alike.
    s.fragmentShader = `uniform vec3 uRim; uniform float uRimK; uniform float uSway;\n${s.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <emissivemap_fragment>', `${RIM}\n  if (uSway > 0.0) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.12, 0.13, 0.03);`)}`;
  };
  m.customProgramCacheKey = () => 'card';
  return m;
}

/** Ground: the seamless tile sampled at two scales and tinted by large soft patches, so the repeat never shows. */
export function groundMaterial(biome: string, tileUnits: number, size: { w: number; h: number }, tint: { near: number; far: number; dapple: number }): THREE.MeshStandardMaterial | null {
  const map = texture(`ground-${biome}`);
  const nrm = texture(`ground-${biome}-n`);
  if (!map || !nrm) return null;
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nrm, roughness: biome === 'winter' ? 0.72 : 0.95, metalness: 0 });
  m.normalScale.set(0.9, 0.9);
  m.onBeforeCompile = (s) => {
    s.uniforms.uTile = { value: 1 / tileUnits };
    s.uniforms.uSize = { value: new THREE.Vector2(size.w, size.h) };
    s.uniforms.uNear = { value: new THREE.Color(tint.near) };
    s.uniforms.uDapple = { value: tint.dapple };
    s.uniforms.uFar = { value: new THREE.Color(tint.far) };
    s.vertexShader = `varying vec2 vGround;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGround = (modelMatrix * vec4(position, 1.0)).xz;')}`;
    s.fragmentShader = /* glsl */ `
      varying vec2 vGround;
      uniform float uTile; uniform vec2 uSize; uniform vec3 uNear; uniform vec3 uFar; uniform float uDapple;
      float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
      vec2 gUv() { return vec2(vGround.x, -vGround.y) * uTile; }
      vec2 gUv2() { vec2 u = gUv(); return mat2(0.8, 0.6, -0.6, 0.8) * u * 0.83 + 0.37; }
      float gMix() { return smoothstep(0.35, 0.65, gn(vGround * 0.13) * 0.65 + gn(vGround * 0.41) * 0.35); }
      ${s.fragmentShader
        .replace(
          '#include <map_fragment>',
          /* glsl */ `
          vec3 ga = mix(texture2D(map, gUv()).rgb, texture2D(map, gUv2()).rgb, gMix());
          float patchy = gn(vGround * 0.055) * 0.6 + gn(vGround * 0.17 + 9.0) * 0.4;
          ga *= mix(0.72, 1.22, patchy);
          // Sunlight falling through a high canopy: warm pools in cool shade.
          float pool = gn(vGround * 0.10 + 31.0) * 0.55 + gn(vGround * 0.27 + 5.0) * 0.3 + gn(vGround * 0.9) * 0.15;
          pool = smoothstep(0.42, 0.68, pool);
          ga *= mix(vec3(1.0), mix(vec3(0.34, 0.44, 0.44), vec3(1.45, 1.25, 0.92), pool), uDapple);
          vec2 edge = max(-vGround, vGround - uSize);
          float outside = smoothstep(-2.0, 10.0, max(edge.x, edge.y));
          diffuseColor.rgb *= ga * mix(uNear, uFar, outside);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `
          vec3 gnA = texture2D(normalMap, gUv()).xyz * 2.0 - 1.0;
          vec3 gnB = texture2D(normalMap, gUv2()).xyz * 2.0 - 1.0;
          gnB.xy = mat2(0.8, -0.6, 0.6, 0.8) * gnB.xy;
          vec3 gnT = mix(gnA, gnB, gMix());
          gnT.xy *= normalScale;
          normal = normalize((viewMatrix * vec4(gnT.x, gnT.z, -gnT.y, 0.0)).xyz);`,
        )}`;
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}
