// Packs the exported models and textures for the web: meshopt geometry, WebP textures.
//   node pack.mjs <art output dir> <blender cache dir> <public/art>
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [src, cache, out] = process.argv.slice(2);
const modelsToo = process.argv[5] !== 'pictures';
mkdirSync(out, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
let total = 0;
const done = (f) => { const n = statSync(join(out, f)).size; total += n; console.log(f.padEnd(24), (n / 1024).toFixed(0), 'kB'); };
for (const f of readdirSync(src).filter((n) => modelsToo && n.endsWith('.glb'))) {
  const doc = await io.read(join(src, f));
  // Blender numbers repeated names (body.001); the game looks parts up by their plain name.
  for (const n of [...doc.getRoot().listNodes(), ...doc.getRoot().listMaterials()]) n.setName(n.getName().replace(/\.\d+$/, ''));
  // Emblems and leaves get their shared textures from the game.
  for (const m of doc.getRoot().listMaterials()) if (!m.getName().startsWith('solid')) m.setBaseColorTexture(null);
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true }), dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.TEXTURE] }), weld(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, slots: /^(?!normal)/ }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, slots: /^normal/ }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(join(out, f), doc);
  done(f);
}
const cards = { feather: 'feather_tex', fur: 'fur_tex', frond: 'frond_tex', leaves: 'leaves_tex', needles: 'needles_tex', emblem: 'fern' };
for (const [name, file] of Object.entries(cards)) {
  if (!existsSync(join(cache, `${file}.png`))) { console.log('missing', file); continue; }
  const im = sharp(join(cache, `${file}.png`));
  const w = (await im.metadata()).width;
  await im.resize({ width: Math.min(w, name === 'emblem' ? 256 : 1024) }).webp({ quality: 80, alphaQuality: 90, exact: true }).toFile(join(out, `${name}.webp`));
  done(`${name}.webp`);
}
for (const f of readdirSync(src).filter((n) => n.startsWith('ground-') && n.endsWith('.png'))) {
  await sharp(join(src, f)).webp({ quality: f.includes('-n') ? 84 : 80 }).toFile(join(out, f.replace('.png', '.webp')));
  done(f.replace('.png', '.webp'));
}
for (const f of readdirSync(src).filter((n) => /^(key|portrait-.*|icon-.*)\.png$/.test(n))) {
  await sharp(join(src, f)).webp({ quality: 82 }).toFile(join(out, f.replace('.png', '.webp')));
  done(f.replace('.png', '.webp'));
}
console.log('total', (total / 1e6).toFixed(2), 'MB');
