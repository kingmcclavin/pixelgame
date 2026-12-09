/**
 * 3D model description used to generate pixel-art sprites.
 * Units: x / y / z are in tiles (1 tile = 32×16 px on screen; 1 z unit = 16 px).
 */
export type Vec3 = [number, number, number];

/** Material: a named color ramp plus an optional procedural pattern. */
export interface Mat {
  r: string; // ramp name
  p?: string; // pattern name
  r2?: string; // secondary ramp used by some patterns
  a?: number; // pattern params
  b?: number;
  k?: number; // fixed level offset
}

interface PrimBase {
  m: Mat;
  occ?: boolean; // occluder only: writes depth, no color (used to hide hidden parts)
  ns?: boolean; // no shadow casting
  dz?: boolean; // force dithered shading
  so?: boolean; // shadow only: invisible, but casts a shadow
  id?: number; // assigned at render
}

export interface BoxPrim extends PrimBase {
  t: 'box';
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  top?: Mat;
  fx?: Mat; // +x (right) face
  fy?: Mat; // +y (left) face
}

export interface QuadPrim extends PrimBase {
  t: 'quad';
  o: Vec3;
  u: Vec3;
  v: Vec3;
  shape?: 'rect' | 'tri' | 'trap' | 'disc' | 'ring';
  sk?: number; // shape param (trap inset / ring inner radius)
}

/** Vertical frustum: cylinder (r0 = r1) or cone (r1 = 0). */
export interface FrusPrim extends PrimBase {
  t: 'frus';
  x: number;
  y: number;
  z: number;
  r0: number;
  r1: number;
  h: number;
  top?: Mat;
  sq?: number; // y squash (ellipse) factor
}

export interface EllPrim extends PrimBase {
  t: 'ell';
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

export type Prim = BoxPrim | QuadPrim | FrusPrim | EllPrim;

export interface Model {
  prims: Prim[];
  /** Texture noise uses absolute world position (for seamless ground). */
  world?: boolean;
  outline?: boolean; // default true
  shadow?: boolean; // default true
}
