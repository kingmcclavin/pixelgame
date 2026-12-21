// Packs the Kenney models the levels use into one compressed GLB per kit (one
// glTF scene per model, named after it) for the 3D game, plus the kits'
// colour-variation textures.
//   node tools/assets/pack3d.mjs <kits dir> <jobs.json> <out dir>
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const [kits, jobsFile, out] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const KEEP_ANIMS = new Set(['idle', 'walk']);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const byKit = new Map();
for (const j of jobs) {
  if (!byKit.has(j.kit)) byKit.set(j.kit, new Set());
  byKit.get(j.kit).add(j.model);
}
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) fs.rmSync(path.join(out, f), { recursive: true });
const manifest = { kits: {} };
let total = 0;
for (const [kit, models] of [...byKit].sort()) {
  let doc;
  const names = [];
  for (const model of [...models].sort()) {
    const file = ['GLB format', 'GLTF format'].map((d) => path.join(kits, kit, 'Models', d, model + '.glb')).find((f) => fs.existsSync(f));
    if (!file) throw new Error('missing ' + kit + '/' + model);
    const src = await io.read(file);
    const root = src.getRoot();
    root.listScenes().forEach((s, i) => s.setName(i ? `${model}#${i}` : model));
    for (const a of root.listAnimations()) {
      if (!KEEP_ANIMS.has(a.getName())) a.dispose();
      else a.setName(`${model}|${a.getName()}`);
    }
    if (!doc) doc = src;
    else mergeDocuments(doc, src);
    names.push(model);
  }
  await doc.transform(dedup(), prune({ keepLeaves: false }), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const buf = await io.writeBinary(doc);
  fs.writeFileSync(path.join(out, kit + '.glb'), buf);
  total += buf.length;
  const texDir = path.join(kits, kit, 'Models', 'Textures');
  const vars = fs.existsSync(texDir) ? fs.readdirSync(texDir).filter((f) => f.startsWith('variation-')) : [];
  for (const v of vars) {
    fs.copyFileSync(path.join(texDir, v), path.join(out, `${kit}~${v}`));
    total += fs.statSync(path.join(texDir, v)).size;
  }
  manifest.kits[kit] = { file: kit + '.glb', models: names, variations: vars.map((v) => v.replace('.png', '')) };
  console.log(kit, names.length, 'models', (buf.length / 1024).toFixed(0) + ' KB');
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest));
console.log('total', (total / 1e6).toFixed(2), 'MB');
