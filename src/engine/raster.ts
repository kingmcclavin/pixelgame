/**
 * Software rasterizer that turns a 3D primitive model into a crisp isometric
 * pixel-art sprite: z-buffered ray casting per pixel, quantized hue-shifted
 * shading, ordered dithering on curved surfaces, lit edges, inner depth lines,
 * selective outlines and soft cast shadows.
 */
import type { Model, Prim, Vec3, Mat } from './model';
import { RAMPS, applyMat, type ShadeCtx } from './materials';
import { bayer } from './noise';

export const TW = 64; // tile width px
export const TH = 32; // tile height px
export const ZU = 32; // px per z unit (must equal TH for the ray casting)
/**
 * Screen pictures are kept at RES× the world's 1× pixels, so they stay sharp on
 * phone screens and when zoomed in (masks and hit tests stay at 1×).
 */
export const RES = typeof devicePixelRatio === 'number' && devicePixelRatio > 2 ? 3 : 2;

/** A RES× picture and where it sits, in 1× pixels. */
export interface HiImage {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function projX(x: number, y: number): number {
  return (x - y) * (TW / 2);
}
export function projY(x: number, y: number, z: number): number {
  return (x + y) * (TH / 2) - z * ZU;
}

// Light direction (toward the light): from the left/top. Top 4, left 3, right 2.
const L: Vec3 = (() => {
  const v: Vec3 = [-0.15, 0.55, 0.82];
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

export interface Sprite {
  canvas: HTMLCanvasElement;
  ox: number; // sprite top-left relative to model origin projection
  oy: number;
  w: number;
  h: number;
  mask: Uint8Array; // 1 where the object itself is opaque (no shadow)
  cx: number; // centre of opaque pixels (sprite space)
  cy: number;
  /** primitive index per pixel (-1 = none) and face id, used to cut objects into component pieces */
  pid?: Int16Array;
  fid?: Int8Array;
  /** the same picture at RES×: the object alone (same frame as `canvas`), and its shadow */
  hi?: () => { canvas: HTMLCanvasElement; shadow?: HiImage };
}

// ---------- ray / primitive intersection -------------------------------------
interface Hit {
  t: number;
  nx: number;
  ny: number;
  nz: number;
  face: number;
  u: number;
  v: number;
  vt: number;
  s: number;
  r: number;
  px: number;
  py: number;
  pz: number;
  mat: Mat;
}

const H: Hit = { t: 0, nx: 0, ny: 0, nz: 0, face: 0, u: 0, v: 0, vt: 0, s: 0, r: 0, px: 0, py: 0, pz: 0, mat: { r: 'white' } };

interface QuadPre {
  o: Vec3;
  u: Vec3;
  v: Vec3;
  n: Vec3;
  lu: number;
  lv: number;
}

const quadCache = new WeakMap<Prim, QuadPre>();

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function quadPre(p: Extract<Prim, { t: 'quad' }>): QuadPre {
  let q = quadCache.get(p);
  if (!q) {
    const n = cross(p.u, p.v);
    const ln = Math.hypot(n[0], n[1], n[2]) || 1;
    q = {
      o: p.o,
      u: p.u,
      v: p.v,
      n: [n[0] / ln, n[1] / ln, n[2] / ln],
      lu: Math.hypot(p.u[0], p.u[1], p.u[2] * 1) * 16,
      lv: Math.hypot(p.v[0], p.v[1], p.v[2] * 1) * 16,
    };
    quadCache.set(p, q);
  }
  return q;
}

/** Ray-plane-parallelogram test. Returns t or -1. Fills s/r. */
function hitQuad(p: Extract<Prim, { t: 'quad' }>, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  const q = quadPre(p);
  const n = q.n;
  const den = n[0] * dx + n[1] * dy + n[2] * dz;
  if (Math.abs(den) < 1e-9) return -1;
  const t = (n[0] * (q.o[0] - ox) + n[1] * (q.o[1] - oy) + n[2] * (q.o[2] - oz)) / den;
  if (t <= 1e-6) return -1;
  const px = ox + dx * t - q.o[0];
  const py = oy + dy * t - q.o[1];
  const pz = oz + dz * t - q.o[2];
  // solve px = s*u + r*v (least squares via dot products)
  const u = q.u;
  const v = q.v;
  const uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2];
  const vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
  const uv = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const pu = px * u[0] + py * u[1] + pz * u[2];
  const pv = px * v[0] + py * v[1] + pz * v[2];
  const det = uu * vv - uv * uv;
  if (Math.abs(det) < 1e-12) return -1;
  const s = (pu * vv - pv * uv) / det;
  const r = (pv * uu - pu * uv) / det;
  if (s < 0 || s > 1 || r < 0 || r > 1) return -1;
  const sh = p.shape;
  if (sh === 'tri') {
    if (s + r > 1) return -1;
  } else if (sh === 'trap') {
    const k = p.sk ?? 0.5;
    if (s < k * r || s > 1 - k * r) return -1;
  } else if (sh === 'disc') {
    if ((s - 0.5) ** 2 + (r - 0.5) ** 2 > 0.25) return -1;
  } else if (sh === 'ring') {
    const d = (s - 0.5) ** 2 + (r - 0.5) ** 2;
    const k = (p.sk ?? 0.35) / 2;
    if (d > 0.25 || d < k * k) return -1;
  }
  H.s = s;
  H.r = r;
  return t;
}

function setNormal(nx: number, ny: number, nz: number, dx: number, dy: number, dz: number) {
  if (nx * dx + ny * dy + nz * dz > 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  H.nx = nx;
  H.ny = ny;
  H.nz = nz;
}

/** Nearest positive hit of a ray with a primitive. Fills H. */
function hitPrim(p: Prim, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): boolean {
  switch (p.t) {
    case 'box': {
      let tmin = -Infinity;
      let tmax = Infinity;
      let axis = 0;
      // x slab
      if (Math.abs(dx) < 1e-12) {
        if (ox < p.x || ox > p.x + p.w) return false;
      } else {
        let t1 = (p.x - ox) / dx;
        let t2 = (p.x + p.w - ox) / dx;
        if (t1 > t2) [t1, t2] = [t2, t1];
        if (t1 > tmin) {
          tmin = t1;
          axis = 0;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
      if (Math.abs(dy) < 1e-12) {
        if (oy < p.y || oy > p.y + p.d) return false;
      } else {
        let t1 = (p.y - oy) / dy;
        let t2 = (p.y + p.d - oy) / dy;
        if (t1 > t2) [t1, t2] = [t2, t1];
        if (t1 > tmin) {
          tmin = t1;
          axis = 1;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
      if (Math.abs(dz) < 1e-12) {
        if (oz < p.z || oz > p.z + p.h) return false;
      } else {
        let t1 = (p.z - oz) / dz;
        let t2 = (p.z + p.h - oz) / dz;
        if (t1 > t2) [t1, t2] = [t2, t1];
        if (t1 > tmin) {
          tmin = t1;
          axis = 2;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
      if (tmax <= 1e-6) return false;
      const t = tmin > 1e-6 ? tmin : tmax;
      H.t = t;
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      if (axis === 2) {
        H.face = 0;
        H.mat = p.top ?? p.m;
        setNormal(0, 0, 1, dx, dy, dz);
        H.u = (x - p.x) * 16;
        H.v = (y - p.y) * 16;
        H.vt = 0;
      } else if (axis === 0) {
        H.face = 1;
        H.mat = p.fx ?? p.m;
        setNormal(1, 0, 0, dx, dy, dz);
        H.u = (y - p.y) * 16;
        H.v = (z - p.z) * 16;
        H.vt = (z - p.z - p.h) * 16;
      } else {
        H.face = 2;
        H.mat = p.fy ?? p.m;
        setNormal(0, 1, 0, dx, dy, dz);
        H.u = (x - p.x) * 16;
        H.v = (z - p.z) * 16;
        H.vt = (z - p.z - p.h) * 16;
      }
      H.s = 0;
      H.r = 0;
      H.px = x;
      H.py = y;
      H.pz = z;
      return true;
    }
    case 'quad': {
      const t = hitQuad(p, ox, oy, oz, dx, dy, dz);
      if (t < 0) return false;
      const q = quadPre(p);
      H.t = t;
      H.face = 4;
      H.mat = p.m;
      setNormal(q.n[0], q.n[1], q.n[2], dx, dy, dz);
      H.u = H.s * q.lu;
      H.v = H.r * q.lv;
      H.vt = (H.r - 1) * q.lv;
      H.px = ox + dx * t;
      H.py = oy + dy * t;
      H.pz = oz + dz * t;
      return true;
    }
    case 'frus': {
      const sq = p.sq ?? 1;
      // (x-cx)^2 + ((y-cy)/sq)^2 = R(z)^2 with R(z) = r0 + k (z - z0)
      const k = (p.r1 - p.r0) / p.h;
      const fx = ox - p.x;
      const fy = (oy - p.y) / sq;
      const dyy = dy / sq;
      const R0 = p.r0 + k * (oz - p.z);
      const a = dx * dx + dyy * dyy - k * k * dz * dz;
      const b = 2 * (fx * dx + fy * dyy - R0 * k * dz);
      const c = fx * fx + fy * fy - R0 * R0;
      let best = Infinity;
      let kind = -1;
      if (Math.abs(a) > 1e-12) {
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const sd = Math.sqrt(disc);
          for (const t of [(-b - sd) / (2 * a), (-b + sd) / (2 * a)]) {
            if (t <= 1e-6 || t >= best) continue;
            const z = oz + dz * t;
            if (z < p.z || z > p.z + p.h) continue;
            if (p.r0 + k * (z - p.z) < 0) continue;
            best = t;
            kind = 0;
          }
        }
      }
      // caps
      for (const [zc, rc, kk] of [
        [p.z + p.h, p.r1, 1],
        [p.z, p.r0, 2],
      ] as const) {
        if (rc <= 0 || Math.abs(dz) < 1e-12) continue;
        const t = (zc - oz) / dz;
        if (t <= 1e-6 || t >= best) continue;
        const x = ox + dx * t - p.x;
        const y = (oy + dy * t - p.y) / sq;
        if (x * x + y * y <= rc * rc) {
          best = t;
          kind = kk;
        }
      }
      if (kind < 0) return false;
      const t = best;
      H.t = t;
      H.px = ox + dx * t;
      H.py = oy + dy * t;
      H.pz = oz + dz * t;
      if (kind === 0) {
        const rx = H.px - p.x;
        const ry = (H.py - p.y) / sq;
        const rr = Math.hypot(rx, ry) || 1;
        H.face = 3;
        H.mat = p.m;
        const nz = -k;
        const ln = Math.hypot(1, nz);
        setNormal(rx / rr / ln, ry / rr / ln / sq, nz / ln, dx, dy, dz);
        H.u = (Math.atan2(ry, rx) + Math.PI) * Math.max(p.r0, p.r1) * 16;
        H.v = (H.pz - p.z) * 16;
        H.vt = (H.pz - p.z - p.h) * 16;
      } else {
        H.face = 0;
        H.mat = (kind === 1 ? p.top : undefined) ?? p.m;
        setNormal(0, 0, kind === 1 ? 1 : -1, dx, dy, dz);
        H.u = (H.px - p.x) * 16;
        H.v = (H.py - p.y) * 16;
        H.vt = 0;
      }
      H.s = 0;
      H.r = 0;
      return true;
    }
    case 'ell': {
      const fx = (ox - p.x) / p.rx;
      const fy = (oy - p.y) / p.ry;
      const fz = (oz - p.z) / p.rz;
      const ddx = dx / p.rx;
      const ddy = dy / p.ry;
      const ddz = dz / p.rz;
      const a = ddx * ddx + ddy * ddy + ddz * ddz;
      const b = 2 * (fx * ddx + fy * ddy + fz * ddz);
      const c = fx * fx + fy * fy + fz * fz - 1;
      const disc = b * b - 4 * a * c;
      if (disc < 0) return false;
      const sd = Math.sqrt(disc);
      let t = (-b - sd) / (2 * a);
      if (t <= 1e-6) t = (-b + sd) / (2 * a);
      if (t <= 1e-6) return false;
      H.t = t;
      H.px = ox + dx * t;
      H.py = oy + dy * t;
      H.pz = oz + dz * t;
      let nx = (H.px - p.x) / (p.rx * p.rx);
      let ny = (H.py - p.y) / (p.ry * p.ry);
      let nz = (H.pz - p.z) / (p.rz * p.rz);
      const ln = Math.hypot(nx, ny, nz) || 1;
      nx /= ln;
      ny /= ln;
      nz /= ln;
      setNormal(nx, ny, nz, dx, dy, dz);
      H.face = 3;
      H.mat = p.m;
      H.u = H.px * 16;
      H.v = H.pz * 16;
      H.vt = (H.pz - p.z - p.rz) * 16;
      H.s = 0;
      H.r = 0;
      return true;
    }
  }
}

function primBounds(p: Prim): [number, number, number, number, number, number] {
  switch (p.t) {
    case 'box':
      return [p.x, p.y, p.z, p.x + p.w, p.y + p.d, p.z + p.h];
    case 'quad': {
      const pts = [p.o, add(p.o, p.u), add(p.o, p.v), add(add(p.o, p.u), p.v)];
      return [
        Math.min(...pts.map((q) => q[0])),
        Math.min(...pts.map((q) => q[1])),
        Math.min(...pts.map((q) => q[2])),
        Math.max(...pts.map((q) => q[0])),
        Math.max(...pts.map((q) => q[1])),
        Math.max(...pts.map((q) => q[2])),
      ];
    }
    case 'frus': {
      const r = Math.max(p.r0, p.r1);
      const ry = r * (p.sq ?? 1);
      return [p.x - r, p.y - ry, p.z, p.x + r, p.y + ry, p.z + p.h];
    }
    case 'ell':
      return [p.x - p.rx, p.y - p.ry, p.z - p.rz, p.x + p.rx, p.y + p.ry, p.z + p.rz];
  }
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function screenBox(b: number[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const x of [b[0], b[3]])
    for (const y of [b[1], b[4]])
      for (const z of [b[2], b[5]]) {
        const sx = projX(x, y);
        const sy = projY(x, y, z);
        if (sx < x0) x0 = sx;
        if (sx > x1) x1 = sx;
        if (sy < y0) y0 = sy;
        if (sy > y1) y1 = sy;
      }
  return [Math.floor(x0) - 1, Math.floor(y0) - 1, Math.ceil(x1) + 1, Math.ceil(y1) + 1];
}

export interface RenderOpts {
  offX?: number; // world offset of the model (for seamless world noise)
  offY?: number;
  offZ?: number;
  frame?: number;
}

/** Bounds of a model's screen footprint (incl. shadows), for layout. */
export function modelBounds(model: Model) {
  return computeBounds(model, model.shadow !== false && model.outline !== false);
}

function computeBounds(model: Model, shadows: boolean) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of model.prims) {
    const b = primBounds(p);
    if (!p.so) {
      const sb = screenBox(b);
      x0 = Math.min(x0, sb[0]);
      y0 = Math.min(y0, sb[1]);
      x1 = Math.max(x1, sb[2]);
      y1 = Math.max(y1, sb[3]);
    }
    if (shadows && !p.occ && !p.ns && b[5] > 0.05) {
      // projected shadow of the top
      const k = b[5] / L[2];
      const sb2 = screenBox([b[0] - L[0] * k, b[1] - L[1] * k, 0, b[3] - L[0] * k, b[4] - L[1] * k, 0]);
      x0 = Math.min(x0, sb2[0]);
      y0 = Math.min(y0, sb2[1]);
      x1 = Math.max(x1, sb2[2]);
      y1 = Math.max(y1, sb2[3]);
    }
  }
  return { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };
}

const ctx: ShadeCtx = { ramp: 0, lvl: 0, u: 0, v: 0, vt: 0, s: 0, r: 0, gx: 0, gy: 0, gz: 0, sx: 0, sy: 0, nz: 0, face: 0, frame: 0 };

export function renderModel(model: Model, opts: RenderOpts = {}): Sprite {
  const outline = model.outline !== false;
  const shadows = model.shadow !== false && outline;
  const { x0, y0, x1, y1 } = computeBounds(model, shadows);
  const W = Math.max(1, x1 - x0);
  const Hh = Math.max(1, y1 - y0);
  const N = W * Hh;
  const depth = new Float32Array(N).fill(-Infinity);
  const ramp = new Int16Array(N).fill(-1);
  const lvl = new Int8Array(N);
  const base = new Int8Array(N);
  const pid = new Int16Array(N).fill(-1);
  const fid = new Int8Array(N);
  const offX = opts.offX ?? 0;
  const offY = opts.offY ?? 0;
  const offZ = opts.offZ ?? 0;
  const soX = model.world ? Math.round(projX(offX, offY)) : 0;
  const soY = model.world ? Math.round(projY(offX, offY, offZ)) : 0;
  ctx.frame = opts.frame ?? 0;
  const K = 60;

  model.prims.forEach((p, pi) => {
    if (p.so) return;
    const sb = screenBox(primBounds(p));
    const dither = p.dz ?? (p.t === 'frus' || p.t === 'ell');
    for (let sy = Math.max(sb[1], y0); sy < Math.min(sb[3], y1); sy++) {
      for (let sx = Math.max(sb[0], x0); sx < Math.min(sb[2], x1); sx++) {
        const a = sx + 0.5;
        const b = sy + 0.5;
        // ground point (z=0) that projects to this pixel, then step toward viewer
        const gx = a / TW + b / TH;
        const gy = b / TH - a / TW;
        const ox = gx + K;
        const oy = gy + K;
        const oz = K;
        if (!hitPrim(p, ox, oy, oz, -1, -1, -1)) continue;
        const d = K - H.t;
        const i = (sy - y0) * W + (sx - x0);
        if (d <= depth[i]) continue;
        if (p.occ) {
          depth[i] = d;
          ramp[i] = -2;
          pid[i] = pi;
          continue;
        }
        const dot = H.nx * L[0] + H.ny * L[1] + H.nz * L[2];
        let lf = 1.9 + 2.6 * Math.max(dot, -0.3);
        if (dither) lf += bayer(sx, sy) - 0.5;
        else lf += 0.5;
        const bl = Math.max(0, Math.min(5, Math.floor(lf)));
        ctx.lvl = bl;
        ctx.u = H.u;
        ctx.v = H.v;
        ctx.vt = H.vt;
        ctx.s = H.s;
        ctx.r = H.r;
        ctx.gx = (H.px + (model.world ? offX : 0)) * 16;
        ctx.gy = (H.py + (model.world ? offY : 0)) * 16;
        ctx.gz = H.pz * 16;
        ctx.sx = sx + soX;
        ctx.sy = sy + soY;
        ctx.nz = H.nz;
        ctx.face = H.face;
        if (!applyMat(ctx, H.mat)) continue;
        depth[i] = d;
        ramp[i] = ctx.ramp;
        lvl[i] = ctx.lvl;
        base[i] = bl;
        pid[i] = pi;
        fid[i] = H.face === 3 ? 10 : H.face === 4 ? 20 + (pi % 50) : H.face;
      }
    }
  });

  // --- post processing ---------------------------------------------------
  const out = new Int8Array(lvl);
  if (outline) {
    for (let y = 0; y < Hh; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (ramp[i] < 0) continue;
        let darker = false;
        let lit = false;
        for (let k = 0; k < 4; k++) {
          const j = k === 0 ? (x > 0 ? i - 1 : -1) : k === 1 ? (x < W - 1 ? i + 1 : -1) : k === 2 ? (y > 0 ? i - W : -1) : y < Hh - 1 ? i + W : -1;
          if (j < 0 || ramp[j] === -1) continue;
          if (pid[j] !== pid[i]) {
            // neighbor clearly in front → draw an inner contour line
            if (depth[j] - depth[i] > 0.12) darker = true;
          } else if (fid[j] !== fid[i] && fid[i] < 10 && fid[j] < 10 && base[i] > base[j]) {
            lit = true; // convex edge facing the light
          }
        }
        if (darker) out[i] = Math.max(0, lvl[i] - 2);
        else if (lit) out[i] = Math.min(5, lvl[i] + 1);
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = Hh;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(W, Hh);
  const data = new Uint32Array(img.data.buffer);
  const mask = new Uint8Array(N);
  const shadowMask = new Uint8Array(N);
  let mx = 0;
  let my = 0;
  let mc = 0;
  for (let i = 0; i < N; i++) {
    const r = ramp[i];
    if (r < 0) continue;
    const c = RAMPS[r][out[i]];
    data[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0];
    mask[i] = 1;
    mx += i % W;
    my += (i / W) | 0;
    mc++;
  }

  if (outline) {
    // selective outline: darkest shade of the neighboring color
    const add: [number, number][] = [];
    for (let y = 0; y < Hh; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (mask[i]) continue;
        let src = -1;
        if (x > 0 && mask[i - 1]) src = i - 1;
        else if (x < W - 1 && mask[i + 1]) src = i + 1;
        else if (y < Hh - 1 && mask[i + W]) src = i + W;
        else if (y > 0 && mask[i - W]) src = i - W;
        if (src >= 0) add.push([i, src]);
      }
    }
    for (const [i, src] of add) {
      const c = RAMPS[ramp[src]][0];
      const k = 0.78;
      data[i] = (255 << 24) | (Math.round(c[2] * k) << 16) | (Math.round(c[1] * k) << 8) | Math.round(c[0] * k);
      mask[i] = 1;
    }
  }

  if (shadows) {
    const prims = model.prims.filter((p) => (!p.occ || p.so) && !p.ns);
    // screen-space bounds of each primitive's shadow, to limit ray tests
    const boxes = prims.map((p) => {
      const b = primBounds(p);
      const top = Math.max(0, b[5]);
      const k = top / L[2];
      const sb1 = screenBox([b[0], b[1], 0, b[3], b[4], 0]);
      const sb2 = screenBox([b[0] - L[0] * k, b[1] - L[1] * k, 0, b[3] - L[0] * k, b[4] - L[1] * k, 0]);
      return [Math.min(sb1[0], sb2[0]) - x0, Math.min(sb1[1], sb2[1]) - y0, Math.max(sb1[2], sb2[2]) - x0, Math.max(sb1[3], sb2[3]) - y0];
    });
    for (let pi = 0; pi < prims.length; pi++) {
      const p = prims[pi];
      const bb = boxes[pi];
      const ys = Math.max(0, bb[1]);
      const ye = Math.min(Hh, bb[3]);
      const xs = Math.max(0, bb[0]);
      const xe = Math.min(W, bb[2]);
      for (let y = ys; y < ye; y++) {
        for (let x = xs; x < xe; x++) {
          const i = y * W + x;
          if (mask[i] || shadowMask[i]) continue;
          const a = x + x0 + 0.5;
          const b = y + y0 + 0.5;
          const gx = a / TW + b / TH;
          const gy = b / TH - a / TW;
          if (hitPrim(p, gx, gy, 0.001, L[0], L[1], L[2])) {
            shadowMask[i] = 1;
            data[i] = (70 << 24) | (60 << 16) | (24 << 8) | 20;
          }
        }
      }
    }
  }

  g.putImageData(img, 0, 0);
  return {
    pid,
    fid,
    canvas,
    ox: x0,
    oy: y0,
    w: W,
    h: Hh,
    mask,
    cx: mc ? mx / mc : W / 2,
    cy: mc ? my / mc : Hh / 2,
  };
}
