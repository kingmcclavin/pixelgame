/**
 * Kenney 3D models (CC0, www.kenney.nl) used by the levels.
 *
 * A sprite key is `kit/model`, optionally followed by `@r` (turned r quarter
 * turns) and `~tex` (one of the kit's own colour variations), e.g.
 * `city-kit-suburban/building-type-a@1~variation-b`.
 *
 * Every kit is rendered at its own scale (tiles per model unit) so that its
 * models come out at about the size they are used in the game.
 */
export const KIT_SCALE: Record<string, number> = {
  'nature-kit': 1.25,
  'city-kit-suburban': 2.3,
  'city-kit-commercial': 2.4,
  'city-kit-roads': 2.2,
  'fantasy-town-kit': 1.1,
  'car-kit': 0.55,
  'train-kit': 0.55,
  'watercraft-kit': 0.5,
  'pirate-kit': 0.45,
  'racing-kit': 1.3,
  'coaster-kit': 1,
  'holiday-kit': 0.6,
  'mini-characters': 0.95,
  'cube-pets': 0.42,
};

/** Footprint (model units, after turning) and height of a model at scale 1. */
export interface Foot {
  fx0: number;
  fx1: number;
  fy0: number;
  fy1: number;
  hz: number;
  z0: number;
}

/** One rendered sprite in an atlas. */
export interface SpriteMeta extends Foot {
  /** atlas index and rectangle */
  a: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** where the model's origin lands in the image (px) */
  ax: number;
  ay: number;
  /** scale the sprite was rendered at (tiles per model unit) */
  s: number;
  /** has a roof label image at the same place in the label atlas */
  l?: boolean;
}

export interface Manifest {
  tile: number;
  atlases: string[];
  labels: string[];
  sprites: Record<string, SpriteMeta>;
}

export interface KeyParts {
  kit: string;
  model: string;
  rot: number;
  tex?: string;
}

export function parseKey(key: string): KeyParts {
  const m = /^([^/]+)\/([^@~]+)(?:@(\d))?(?:~(.+))?$/.exec(key);
  if (!m) throw new Error('Bad sprite key ' + key);
  return { kit: m[1], model: m[2], rot: m[3] ? +m[3] : 0, tex: m[4] };
}

export function makeKey(kit: string, model: string, rot = 0, tex?: string) {
  return `${kit}/${model}${rot ? '@' + (rot & 3) : ''}${tex ? '~' + tex : ''}`;
}

/** Footprint of a model turned by `rot` quarter turns (three.js rotation about +y). */
export function turnFoot(f: Foot, rot: number): Foot {
  let { fx0, fx1, fy0, fy1 } = f;
  for (let i = 0; i < (rot & 3); i++) [fx0, fx1, fy0, fy1] = [fy0, fy1, -fx1, -fx0];
  return { fx0, fx1, fy0, fy1, hz: f.hz, z0: f.z0 };
}

/** Where footprints come from: the survey table while building assets, the manifest in the game. */
let source: (key: string) => Foot | undefined = () => undefined;

export function setFootSource(fn: (key: string) => Foot | undefined) {
  source = fn;
}

/** Keys asked for while building levels (collected by the asset build). */
export const requested = new Map<string, { label?: number }>();

/** Footprint of a sprite key in tiles at its rendered scale. */
export function foot(key: string): Foot {
  const f = source(key);
  if (!f) throw new Error('Unknown Kenney sprite ' + key);
  return f;
}

export function bakedScale(key: string) {
  return KIT_SCALE[parseKey(key).kit] ?? 1;
}
