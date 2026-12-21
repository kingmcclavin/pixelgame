/**
 * Cuts a whole 3D object (one or more placed models) into a handful of solid
 * chunks for the puzzle: centres are spread over its surface and the surface
 * is cut into the region nearest each centre (straight cuts between them).
 * Houses keep their roof chunks apart from their wall chunks.
 */
import * as THREE from 'three';

export interface Chunk {
  /** one geometry per material, in world space relative to `center` */
  parts: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
  center: THREE.Vector3;
  box: THREE.Box3;
  area: number;
  roof: boolean;
}

interface Tri {
  p: number; // index into the triangle arrays (×9 positions, ×6 uvs)
  mat: number;
  n: THREE.Vector3;
  c: THREE.Vector3;
  area: number;
}


/** Gather every triangle of the objects in world space (skinned models in their rest pose). */
function triangles(objs: THREE.Object3D[]) {
  const pos: number[] = [];
  const uv: number[] = [];
  const tris: Tri[] = [];
  const mats: THREE.Material[] = [];
  const v = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (const root of objs) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? (mesh as THREE.SkinnedMesh) : null;
      skinned?.skeleton.update();
      const g = mesh.geometry;
      const P = g.getAttribute('position');
      const U = g.getAttribute('uv');
      const idx = g.getIndex();
      const groups = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : P.count, materialIndex: 0 }];
      const matList = [mesh.material].flat();
      for (const grp of groups) {
        const m = matList[grp.materialIndex ?? 0] ?? matList[0];
        let mi = mats.indexOf(m);
        if (mi < 0) mi = mats.push(m) - 1;
        for (let k = grp.start; k + 2 < grp.start + grp.count; k += 3) {
          const p0 = pos.length;
          for (let t = 0; t < 3; t++) {
            const vi = idx ? idx.getX(k + t) : k + t;
            v.fromBufferAttribute(P, vi);
            if (skinned) skinned.applyBoneTransform(vi, v);
            v.applyMatrix4(mesh.matrixWorld);
            pos.push(v.x, v.y, v.z);
            if (U) uv.push(U.getX(vi), U.getY(vi));
            else uv.push(0, 0);
          }
          a.fromArray(pos, p0);
          b.fromArray(pos, p0 + 3);
          c.fromArray(pos, p0 + 6);
          const n = new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
          const area = n.length() / 2;
          if (area < 1e-9) {
            pos.length = p0;
            uv.length = (p0 / 9) * 6;
            continue;
          }
          n.normalize();
          tris.push({ p: p0 / 9, mat: mi, n, c: new THREE.Vector3().add(a).add(b).add(c).divideScalar(3), area });
        }
      }
    });
  }
  return { pos, uv, tris, mats };
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296;
}

/** k centres spread over the surface: area-weighted sample points, then a few rounds of k-means. */
function centres(pos: number[], tris: Tri[], k: number, rand: () => number): THREE.Vector3[] {
  const total = tris.reduce((s, t) => s + t.area, 0);
  const pts: THREE.Vector3[] = [];
  const N = 500;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (const t of tris) {
    let n = (t.area / total) * N;
    const whole = Math.floor(n);
    n = whole + (rand() < n - whole ? 1 : 0);
    a.fromArray(pos, t.p * 9);
    b.fromArray(pos, t.p * 9 + 3);
    c.fromArray(pos, t.p * 9 + 6);
    for (let i = 0; i < n; i++) {
      let u = rand();
      let v = rand();
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      pts.push(a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v));
    }
  }
  if (pts.length < k) for (const t of tris) pts.push(t.c.clone());
  k = Math.min(k, pts.length);
  const cs: THREE.Vector3[] = [pts[Math.floor(rand() * pts.length)].clone()];
  while (cs.length < k) {
    let bi = 0;
    let bd = -1;
    pts.forEach((p, i) => {
      const d = Math.min(...cs.map((q) => q.distanceToSquared(p)));
      if (d > bd) [bd, bi] = [d, i];
    });
    cs.push(pts[bi].clone());
  }
  for (let it = 0; it < 15; it++) {
    const sum = cs.map(() => new THREE.Vector3());
    const cnt = cs.map(() => 0);
    for (const p of pts) {
      let bi = 0;
      let bd = Infinity;
      cs.forEach((q, i) => {
        const d = q.distanceToSquared(p);
        if (d < bd) [bd, bi] = [d, i];
      });
      sum[bi].add(p);
      cnt[bi]++;
    }
    cs.forEach((q, i) => cnt[i] && q.copy(sum[i].divideScalar(cnt[i])));
  }
  return cs;
}

interface Poly {
  p: THREE.Vector3[];
  uv: THREE.Vector2[];
}

/** Keep the part of a polygon on the side of the plane where dot(x - o, n) <= 0. */
function clip(poly: Poly, o: THREE.Vector3, n: THREE.Vector3): Poly {
  const out: Poly = { p: [], uv: [] };
  const L = poly.p.length;
  for (let i = 0; i < L; i++) {
    const A = poly.p[i];
    const B = poly.p[(i + 1) % L];
    const da = A.clone().sub(o).dot(n);
    const db = B.clone().sub(o).dot(n);
    if (da <= 0) {
      out.p.push(A);
      out.uv.push(poly.uv[i]);
    }
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      out.p.push(A.clone().lerp(B, t));
      out.uv.push(poly.uv[i].clone().lerp(poly.uv[(i + 1) % L], t));
    }
  }
  return out;
}

/** Output triangles of one chunk: positions, uvs, normal, material. */
interface Piece {
  pos: number[];
  uv: number[];
  nor: number[];
  mat: number[];
  area: number;
  roof: boolean;
}

/**
 * Cut the triangles into the Voronoi cells of the centres: each chunk is the
 * part of the surface nearest its centre, so chunks are compact lumps with
 * clean straight cuts between them.
 */
function cutCells(pos: number[], uv: number[], tris: Tri[], cs: THREE.Vector3[], roof: boolean): Piece[] {
  const pieces: Piece[] = cs.map(() => ({ pos: [], uv: [], nor: [], mat: [], area: 0, roof }));
  const nearest = (v: THREE.Vector3) => {
    let bi = 0;
    let bd = Infinity;
    cs.forEach((q, i) => {
      const d = q.distanceToSquared(v);
      if (d < bd) [bd, bi] = [d, i];
    });
    return bi;
  };
  const emit = (i: number, poly: Poly, t: Tri) => {
    const P = pieces[i];
    for (let k = 1; k + 1 < poly.p.length; k++)
      for (const q of [0, k, k + 1]) {
        P.pos.push(poly.p[q].x, poly.p[q].y, poly.p[q].z);
        P.uv.push(poly.uv[q].x, poly.uv[q].y);
        P.nor.push(t.n.x, t.n.y, t.n.z);
      }
    for (let k = 1; k + 1 < poly.p.length; k++) {
      P.mat.push(t.mat);
      P.area += poly.p[k].clone().sub(poly.p[0]).cross(poly.p[k + 1].clone().sub(poly.p[0])).length() / 2;
    }
  };
  for (const t of tris) {
    const vs = [0, 1, 2].map((q) => new THREE.Vector3().fromArray(pos, t.p * 9 + q * 3));
    const us = [0, 1, 2].map((q) => new THREE.Vector2(uv[t.p * 6 + q * 2], uv[t.p * 6 + q * 2 + 1]));
    const owners = vs.map(nearest);
    if (owners[0] === owners[1] && owners[1] === owners[2]) {
      emit(owners[0], { p: vs, uv: us }, t);
      continue;
    }
    for (let i = 0; i < cs.length; i++) {
      let poly: Poly = { p: vs, uv: us };
      for (let j = 0; j < cs.length && poly.p.length >= 3; j++) {
        if (j === i) continue;
        const n = cs[j].clone().sub(cs[i]);
        const o = cs[i].clone().add(cs[j]).multiplyScalar(0.5);
        poly = clip(poly, o, n);
      }
      if (poly.p.length >= 3) emit(i, poly, t);
    }
  }
  return pieces.filter((p) => p.area > 0);
}

/** Fold chunks much smaller than the rest into their nearest neighbour. */
function mergeSmall(ps: Piece[], minShare: number) {
  const centre = (p: Piece) => {
    const c = new THREE.Vector3();
    const n = p.pos.length / 3;
    for (let i = 0; i < p.pos.length; i += 3) c.add(new THREE.Vector3(p.pos[i], p.pos[i + 1], p.pos[i + 2]));
    return c.divideScalar(n || 1);
  };
  for (;;) {
    if (ps.length <= 1) return ps;
    const total = ps.reduce((s, p) => s + p.area, 0);
    const i = ps.findIndex((p) => p.area < total * minShare);
    if (i < 0) return ps;
    const c = centre(ps[i]);
    let bj = -1;
    let bd = Infinity;
    ps.forEach((p, j) => {
      if (j === i || p.roof !== ps[i].roof) return;
      const d = centre(p).distanceToSquared(c);
      if (d < bd) [bd, bj] = [d, j];
    });
    if (bj < 0)
      ps.forEach((p, j) => {
        if (j === i) return;
        const d = centre(p).distanceToSquared(c);
        if (d < bd) [bd, bj] = [d, j];
      });
    const a = ps[bj];
    const b = ps[i];
    a.pos.push(...b.pos);
    a.uv.push(...b.uv);
    a.nor.push(...b.nor);
    a.mat.push(...b.mat);
    a.area += b.area;
    ps.splice(i, 1);
  }
}

/** How many chunks an object of this surface area (tiles²) is cut into. */
export function chunkCount(area: number) {
  return Math.max(1, Math.min(9, Math.round(1.2 + 1.6 * Math.sqrt(area))));
}

/**
 * Cut the placed models of one object into chunks. `roofs`: roof triangles
 * (facing up, in the upper part) are cut apart from the walls. Deterministic
 * for a given seed.
 */
export function splitObject(objs: THREE.Object3D[], opts: { roofs: boolean; seed: number; count?: number }): Chunk[] {
  const { pos, uv, tris, mats } = triangles(objs);
  if (!tris.length) return [];
  const box = new THREE.Box3();
  for (const t of tris) box.expandByPoint(t.c);
  const total = tris.reduce((s, t) => s + t.area, 0);
  const k = opts.count ?? chunkCount(total);
  const rand = rng(opts.seed);
  let pieces: Piece[];
  if (opts.roofs) {
    const y0 = box.min.y;
    const hz = box.max.y - y0;
    const isRoof = (t: Tri) => t.n.y > 0.3 && t.c.y - y0 > hz * 0.5;
    const roof = tris.filter(isRoof);
    const wall = tris.filter((t) => !isRoof(t));
    const ra = roof.reduce((s, t) => s + t.area, 0);
    const kr = roof.length ? Math.max(1, Math.round((k * ra) / total)) : 0;
    pieces = [
      ...(roof.length ? cutCells(pos, uv, roof, centres(pos, roof, kr, rand), true) : []),
      ...(wall.length ? cutCells(pos, uv, wall, centres(pos, wall, Math.max(1, k - kr), rand), false) : []),
    ];
  } else pieces = cutCells(pos, uv, tris, centres(pos, tris, k, rand), false);
  pieces = mergeSmall(pieces, 0.3 / Math.max(1, pieces.length));
  return pieces.map((pc) => {
    const center = new THREE.Vector3();
    const n = pc.pos.length / 3;
    for (let i = 0; i < pc.pos.length; i += 3) center.add(new THREE.Vector3(pc.pos[i], pc.pos[i + 1], pc.pos[i + 2]));
    center.divideScalar(n);
    const cbox = new THREE.Box3();
    const parts: Chunk['parts'] = [];
    const mi = [...new Set(pc.mat)];
    for (const m of mi) {
      const P: number[] = [];
      const N: number[] = [];
      const U: number[] = [];
      pc.mat.forEach((tm, t) => {
        if (tm !== m) return;
        for (let q = 0; q < 3; q++) {
          const o = t * 3 + q;
          const v = new THREE.Vector3(pc.pos[o * 3], pc.pos[o * 3 + 1], pc.pos[o * 3 + 2]);
          cbox.expandByPoint(v);
          P.push(v.x - center.x, v.y - center.y, v.z - center.z);
          N.push(pc.nor[o * 3], pc.nor[o * 3 + 1], pc.nor[o * 3 + 2]);
          U.push(pc.uv[o * 2], pc.uv[o * 2 + 1]);
        }
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      geometry.computeBoundingSphere();
      parts.push({ geometry, material: twoSided(mats[m]) });
    }
    return { parts, center, box: cbox, area: pc.area, roof: pc.roof };
  });
}

const sided = new Map<THREE.Material, THREE.Material>();
/** Cut chunks are open shells: their insides show from behind. */
function twoSided(m: THREE.Material) {
  let c = sided.get(m);
  if (!c) {
    c = m.clone();
    c.side = THREE.DoubleSide;
    // cast shadows from back faces only, like a closed model (no striped self-shadowing)
    c.shadowSide = THREE.BackSide;
    c.userData.solid = m;
    sided.set(m, c);
  }
  return c;
}
