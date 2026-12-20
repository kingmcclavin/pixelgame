/**
 * Dev-only level viewer and auditor.
 *   test.html?level=c1&z=2&f=0.5   render a level with a fraction of pieces placed
 *   test.html?audit                report size, piece counts and look-alike pieces for every level
 *   test.html?audit=c1             same, one level, listing every flagged pair
 */
import { getLevel, LEVELS } from '../game/levels';
import { Scene, type Part } from '../game/scene';
import { loadKenney } from '../game/kenney/atlas';

const params = new URLSearchParams(location.search);

/** Coarse visual signature of a part's tray icon (shadow excluded). */
function signature(p: Part) {
  let x0 = p.w;
  let y0 = p.h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.mask[y * p.w + x]) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const data = p.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, p.w, p.h).data;
  const G = 6;
  const cells = new Float64Array(G * G * 4);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (!p.mask[y * p.w + x]) continue;
      const gx = Math.min(G - 1, Math.floor(((x - x0) / w) * G));
      const gy = Math.min(G - 1, Math.floor(((y - y0) / h) * G));
      const c = (gy * G + gx) * 4;
      const i = (y * p.w + x) * 4;
      cells[c] += data[i];
      cells[c + 1] += data[i + 1];
      cells[c + 2] += data[i + 2];
      cells[c + 3] += 1;
    }
  const area = (w * h) / (G * G);
  const out: number[] = [];
  for (let c = 0; c < G * G; c++) {
    const n = cells[c * 4 + 3];
    out.push(n ? cells[c * 4] / n : 0, n ? cells[c * 4 + 1] / n : 0, n ? cells[c * 4 + 2] / n : 0, n / area);
  }
  return { w, h, cells: out };
}

function distance(a: ReturnType<typeof signature>, b: ReturnType<typeof signature>) {
  if (Math.abs(a.w - b.w) > 3 || Math.abs(a.h - b.h) > 3) return Infinity;
  let d = 0;
  let n = 0;
  for (let i = 0; i < a.cells.length; i += 4) {
    const ca = a.cells[i + 3];
    const cb = b.cells[i + 3];
    d += Math.abs(ca - cb) * 120;
    if (ca > 0.2 && cb > 0.2) d += (Math.abs(a.cells[i] - b.cells[i]) + Math.abs(a.cells[i + 1] - b.cells[i + 1]) + Math.abs(a.cells[i + 2] - b.cells[i + 2])) / 3;
    n++;
  }
  return d / n;
}

function audit(ids: string[], verbose: boolean) {
  const lines: string[] = [];
  for (const id of ids) {
    const t0 = performance.now();
    const lv = getLevel(id);
    const sc = new Scene(lv);
    const parts = sc.allParts();
    const ms = Math.round(performance.now() - t0);
    const kinds = new Map<string, number>();
    for (const p of parts) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
    const exact = [...kinds.values()].filter((n) => n > 1).reduce((a, n) => a + n - 1, 0);
    const sigs = parts.map(signature);
    const pairs: string[] = [];
    for (let i = 0; i < parts.length; i++)
      for (let j = i + 1; j < parts.length; j++) {
        const d = distance(sigs[i], sigs[j]);
        if (d < 12) pairs.push(`${parts[i].def.name}(${parts[i].id}) ~ ${parts[j].def.name}(${parts[j].id}) d=${d.toFixed(1)}`);
      }
    lines.push(`${id} ${lv.name}: map ${lv.w}x${lv.h} pieces ${parts.length} objects ${sc.count} exactDup ${exact} lookalike ${pairs.length} ms ${ms}`);
    if (verbose) {
      for (const [k, n] of kinds) if (n > 1) lines.push(`   DUP x${n}: ${parts.filter((p) => p.kind === k).map((p) => p.def.name).join(', ')}`);
      lines.push(...pairs.map((p) => '   ' + p));
    }
  }
  console.log(lines.join('\n'));
  document.body.textContent = lines.join('\n');
  document.body.style.whiteSpace = 'pre';
}

loadKenney().then(() => {
  if (params.has('audit')) {
    const one = params.get('audit');
    audit(one ? [one] : LEVELS.map((l) => l.id), !!one);
  } else {
    const id = params.get('level') ?? LEVELS[0].id;
    const zoom = +(params.get('z') ?? 2);
    const frac = +(params.get('f') ?? 1);
    const t0 = performance.now();
    const lv = getLevel(id);
    const sc = new Scene(lv);
    const c = document.getElementById('c') as HTMLCanvasElement;
    c.width = sc.bounds.w;
    c.height = sc.bounds.h;
    c.style.width = c.width * zoom + 'px';
    
    const g = c.getContext('2d')!;
    g.translate(-sc.bounds.x, -sc.bounds.y);
    const parts = sc.allParts();
    // emulate play order: phases, then dependencies
    const placed = new Set<string>();
    const order: string[] = [];
    while (order.length < parts.length) {
      const left = parts.filter((p) => !placed.has(p.id));
      const ph = Math.min(...left.map((p) => p.def.phase));
      const avail = left.filter((p) => p.def.phase === ph && p.def.deps.every((d) => placed.has(d)));
      if (!avail.length) {
        console.error('STUCK');
        break;
      }
      for (const p of avail) {
        placed.add(p.id);
        order.push(p.id);
      }
    }
    const n = Math.round(parts.length * frac);
    sc.draw(g, { placed: frac >= 1 ? 'all' : new Set(order.slice(0, n)), anims: new Map(), now: 0 });
    console.log(id, 'ms', Math.round(performance.now() - t0), 'pieces', parts.length, 'objects', sc.count, 'map', lv.w, lv.h, 'px', sc.bounds.w, sc.bounds.h);
  }
});
