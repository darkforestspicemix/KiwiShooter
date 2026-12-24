// Makes the lighter copies of the packed art that phones and tablets load: the same shapes with smaller textures.
//   node phone.mjs <public/art>        writes <public/art>/phone
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [art] = process.argv.slice(2);
const out = join(art, 'phone');
/** Largest texture side: the kiwi and the bosses fill more of the screen than the rest. */
const BIG = ['kiwi', 'boar', 'matriarch', 'bighog', 'stag', 'whitepossum', 'goat', 'ferret', 'wallaby', 'croc', 'cobra'];
const SMALL = ['rat', 'cat', 'possum', 'dog', 'stoat', 'hedgehog', 'spider', 'centipede', 'lizard', 'scorpion', 'rattler', 'viper', 'salamander', 'beetle', 'toad', 'eel', 'otter', 'hare', 'tahr', 'weasel', 'crab', 'octopus', 'wasp'];
const side = (name) => (BIG.includes(name) ? 1024 : SMALL.includes(name) ? 768 : 512);

mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
let files = 0;
let memory = 0;
for (const f of readdirSync(art).filter((n) => n.endsWith('.glb'))) {
  const doc = await io.read(join(art, f));
  const max = side(f.replace('.glb', ''));
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80, resize: [max, max] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(join(out, f), doc);
  for (const t of doc.getRoot().listTextures()) memory += ((t.getSize()?.[0] ?? 0) * (t.getSize()?.[1] ?? 0) * 16) / 3;
  files += statSync(join(out, f)).size;
}
for (const f of readdirSync(art).filter((n) => /^(ground-.*|feather|frond|leaves|needles|emblem)\.webp$/.test(n))) {
  const max = f.startsWith('ground-') ? 1024 : 512;
  const info = await sharp(join(art, f)).resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80, alphaQuality: 90, exact: true }).toFile(join(out, f));
  memory += (info.width * info.height * 16) / 3;
  files += info.size;
}
console.log('phone art', (files / 1e6).toFixed(1), 'MB to download,', Math.round(memory / 1e6), 'MB of textures');
