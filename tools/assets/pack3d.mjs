// Packs the Kenney models the levels use for the 3D game: one small compressed
// GLB per model, so a level downloads only the models it shows. Textures are
// left out of the GLBs (every model of a kit shares the same few) and written
// once per kit; each material names its texture in its extras, and the game
// puts it back. Also copies the kits' colour-variation textures.
//   node tools/assets/pack3d.mjs <kits dir> <jobs.json> <out dir>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, unpartition } from '@gltf-transform/functions';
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
  fs.mkdirSync(path.join(out, kit), { recursive: true });
  const textures = new Map(); // image hash → { name, sampler }
  const names = [];
  let kitBytes = 0;
  for (const model of [...models].sort()) {
    const file = ['GLB format', 'GLTF format'].map((d) => path.join(kits, kit, 'Models', d, model + '.glb')).find((f) => fs.existsSync(f));
    if (!file) throw new Error('missing ' + kit + '/' + model);
    const doc = await io.read(file);
    const root = doc.getRoot();
    for (const a of root.listAnimations()) {
      if (KEEP_ANIMS.has(a.getName())) continue;
      // (their samplers would otherwise keep the keyframe data alive)
      for (const c of a.listChannels()) c.dispose();
      for (const sm of a.listSamplers()) [sm.getInput(), sm.getOutput(), sm].forEach((x) => x?.dispose());
      a.dispose();
    }
    // no normal maps, so no tangents
    for (const m of root.listMeshes()) for (const prim of m.listPrimitives()) prim.getAttribute('TANGENT') && prim.setAttribute('TANGENT', null);
    // take the textures out, naming them in the materials' extras
    for (const mat of root.listMaterials()) {
      const tex = mat.getBaseColorTexture();
      if (!tex) continue;
      const img = tex.getImage();
      const hash = crypto.createHash('sha1').update(img).digest('hex');
      if (!textures.has(hash)) {
        const name = `${kit}~tex${textures.size}.png`;
        const info = mat.getBaseColorTextureInfo();
        textures.set(hash, { name, sampler: { mag: info.getMagFilter(), min: info.getMinFilter(), wrapS: info.getWrapS(), wrapT: info.getWrapT() } });
        fs.writeFileSync(path.join(out, name), img);
        total += img.length;
      }
      mat.setExtras({ ...mat.getExtras(), tex: textures.get(hash).name });
      mat.setBaseColorTexture(null);
    }
    await doc.transform(dedup(), prune({ keepLeaves: false, keepAttributes: true }), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
    const buf = await io.writeBinary(doc);
    fs.writeFileSync(path.join(out, kit, model + '.glb'), buf);
    total += buf.length;
    kitBytes += buf.length;
    names.push(model);
  }
  const texDir = path.join(kits, kit, 'Models', 'Textures');
  const vars = fs.existsSync(texDir) ? fs.readdirSync(texDir).filter((f) => f.startsWith('variation-')) : [];
  for (const v of vars) {
    fs.copyFileSync(path.join(texDir, v), path.join(out, `${kit}~${v}`));
    total += fs.statSync(path.join(texDir, v)).size;
  }
  manifest.kits[kit] = {
    models: names,
    variations: vars.map((v) => v.replace('.png', '')),
    textures: Object.fromEntries([...textures.values()].map((t) => [t.name, t.sampler])),
  };
  console.log(kit, names.length, 'models', (kitBytes / 1024).toFixed(0) + ' KB');
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest));
console.log('total', (total / 1e6).toFixed(2), 'MB');
