// Lists every model of every kit as a render job at scale 1 (named <kit>__<model>),
// so collect.ts knows each model's footprint.   node survey.cjs <kitsDir> <jobs.json>
const fs = require('fs');
const path = require('path');
const [kits, out] = process.argv.slice(2);
const jobs = [];
for (const kit of fs.readdirSync(kits)) {
  for (const sub of ['GLB format', 'GLTF format']) {
    const dir = path.join(kits, kit, 'Models', sub);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (/\.glb$/.test(f)) jobs.push({ kit, model: f.slice(0, -4), as: `${kit}__${f.slice(0, -4)}` });
    break;
  }
}
fs.writeFileSync(out, JSON.stringify(jobs));
console.log(jobs.length, 'models');
