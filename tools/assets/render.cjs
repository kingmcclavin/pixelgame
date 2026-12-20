// Render Kenney GLB models to isometric PNG sprites.
//   node tools/assets/render.cjs <kitsDir> <jobs.json> <outDir> [tilePx]
// jobs.json: [{ "kit": "nature-kit", "model": "tree_default", "as": "tree_oak", "scale": 1, "rot": 0 }, …]
// Writes <outDir>/<as>.png and <outDir>/meta.json. Needs Playwright's Chromium.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const [kits, jobsFile, out, tileArg] = process.argv.slice(2);
const tile = +(tileArg || 64);
const root = path.resolve(__dirname, '../..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f;
  if (u.startsWith('/three/')) f = path.join(root, 'node_modules/three', u.slice(7));
  else if (u.startsWith('/kits/')) f = path.join(path.resolve(kits), u.slice(6));
  else f = path.join(__dirname, u === '/' ? 'render.html' : u);
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
    res.end(d);
  });
});
server.listen(0, async () => {
  const port = server.address().port;
  const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
  fs.mkdirSync(out, { recursive: true });
  const metaFile = path.join(out, 'meta.json');
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  p.on('console', (m) => m.type() === 'error' && console.error('page:', m.text()));
  await p.goto(`http://localhost:${port}/`);
  await p.waitForFunction(() => window.ready);
  let n = 0;
  for (const j of jobs) {
    const rel = ['GLB format/' + j.model + '.glb', 'GLTF format/' + j.model + '.glb', 'GLTF format/' + j.model + '.gltf'].find((r) => fs.existsSync(path.join(path.resolve(kits), j.kit, 'Models', r)));
    if (!rel) { console.error('missing', j.kit, j.model); continue; }
    const url = `/kits/${j.kit}/Models/${rel}`;
    try {
      const r = await p.evaluate(([url, o]) => window.renderModel(url, o), [url, { tile, scale: j.scale, rot: j.rot, label: j.label, tex: j.tex ? `/kits/${j.kit}/Models/Textures/${j.tex}.png` : undefined }]);
      const name = j.as || j.model;
      fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data.split(',')[1], 'base64'));
      if (r.label) fs.writeFileSync(path.join(out, name + '.label.png'), Buffer.from(r.label.split(',')[1], 'base64'));
      delete r.data;
      delete r.label;
      meta[name] = { ...r, kit: j.kit, model: j.model, scale: j.scale || 1, rot: j.rot || 0, tex: j.tex, label: !!j.label };
      n++;
    } catch (e) {
      console.error('fail', j.kit, j.model, e.message.slice(0, 160));
    }
  }
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
  console.log('rendered', n, 'of', jobs.length);
  await b.close();
  server.close();
});
