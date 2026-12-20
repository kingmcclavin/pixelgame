// Builds every level with footprints from a survey of the kits (models rendered
// at scale 1), and lists the sprites the levels use as render jobs.
//   node collect.js <survey meta.json> <jobs.json out>
import { readFileSync, writeFileSync } from 'fs';
import { KIT_SCALE, parseKey, requested, setFootSource, turnFoot, type Foot } from '../../src/game/kenney/catalog';
import { LEVELS } from '../../src/game/levels';

const [surveyFile, out] = process.argv.slice(2);
const survey = JSON.parse(readFileSync(surveyFile, 'utf8')) as Record<string, Foot>;
setFootSource((key) => {
  const p = parseKey(key);
  const f = survey[`${p.kit}__${p.model}`];
  if (!f) return undefined;
  const s = KIT_SCALE[p.kit] ?? 1;
  const t = turnFoot(f, p.rot);
  const r = (v: number) => Math.round(v * s * 1000) / 1000; // as the manifest stores them
  return { fx0: r(t.fx0), fx1: r(t.fx1), fy0: r(t.fy0), fy1: r(t.fy1), hz: r(t.hz), z0: r(t.z0) };
});
let pieces = 0;
for (const e of LEVELS) pieces += e.build().pieces.length;
const jobs = [...requested.entries()].sort().map(([key, o]) => {
  const p = parseKey(key);
  return { key, kit: p.kit, model: p.model, rot: p.rot, tex: p.tex, scale: KIT_SCALE[p.kit] ?? 1, label: o.label, as: key.replace(/[^a-zA-Z0-9_-]+/g, '_') };
});
writeFileSync(out, JSON.stringify(jobs, null, 1));
console.log(`${LEVELS.length} levels, ${pieces} pieces, ${jobs.length} sprites`);
