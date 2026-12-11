import type { Prim } from '../../engine/model';
import { box, frus, M } from '../../engine/shapes';
import type { LevelBuilder } from '../builder';

const SKIN = ['skin', 'skin2', 'skin3', 'skin4'];
const HAIR = ['hairBlack', 'hairBrown', 'hairBlond', 'hairRed', 'hairGrey', 'hairBrown', 'hairBlack'];
const TOPS = ['red', 'shirt', 'yellow', 'green', 'teal', 'orange', 'pink', 'purple', 'white', 'cream', 'blue'];
const LEGS = ['denim', 'black', 'woodDark', 'stoneDark', 'cream', 'metalDark', 'denim'];
const HATS = ['red', 'blue', 'yellow', 'green', 'white', 'orange'];

export interface Walk {
  axis: 'x' | 'y';
  /** walking range along the axis, in tiles from the start spot */
  a: number;
  b: number;
}

/**
 * A little person in three pieces (legs, body, head). Once built they stroll
 * up and down their bit of path.
 */
export function person(b: LevelBuilder, x: number, y: number, n: number, walk: Walk) {
  const r = b.rand;
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const skin = M(pick(SKIN));
  const hair = pick(HAIR);
  const top = pick(TOPS);
  const dress = r() < 0.25;
  const hat = r() < 0.25 ? pick(HATS) : null;
  const longHair = !hat && r() < 0.35;
  const cx = 0.5;
  const cy = 0.5;
  const legs: Prim[] = dress
    ? [box(cx - 0.07, cy - 0.04, 0, 0.05, 0.06, 0.16, skin), box(cx + 0.02, cy - 0.04, 0, 0.05, 0.06, 0.16, skin), frus(cx, cy, 0.12, 0.13, 0.09, 0.22, M(top === 'pink' ? 'purple' : pick(TOPS)))]
    : [box(cx - 0.09, cy - 0.05, 0, 0.08, 0.1, 0.32, M(pick(LEGS))), box(cx + 0.01, cy - 0.05, 0, 0.08, 0.1, 0.32, M(pick(LEGS) === 'cream' ? 'denim' : pick(LEGS))), box(cx - 0.1, cy - 0.06, 0, 0.2, 0.13, 0.05, M('black'))];
  const body: Prim[] = [
    box(cx - 0.12, cy - 0.08, 0.32, 0.24, 0.16, 0.3, M(top)),
    box(cx - 0.17, cy - 0.04, 0.36, 0.05, 0.08, 0.24, M(top)),
    box(cx + 0.12, cy - 0.04, 0.36, 0.05, 0.08, 0.24, M(top)),
    box(cx - 0.17, cy - 0.04, 0.3, 0.05, 0.08, 0.06, skin),
    box(cx + 0.12, cy - 0.04, 0.3, 0.05, 0.08, 0.06, skin),
  ];
  const head: Prim[] = [box(cx - 0.09, cy - 0.08, 0.62, 0.18, 0.16, 0.18, skin)];
  if (hat) head.push(box(cx - 0.1, cy - 0.09, 0.78, 0.2, 0.18, 0.06, M(hat)), box(cx + 0.06, cy - 0.06, 0.78, 0.1, 0.12, 0.02, M(hat)));
  else head.push(box(cx - 0.1, cy - 0.09, 0.78, 0.2, 0.18, 0.05, M(hair)), box(cx - 0.1, cy - 0.09, longHair ? 0.56 : 0.68, 0.06, 0.18, longHair ? 0.22 : 0.1, M(hair)));
  const g = b.group();
  const k = `person${n}`;
  const l = b.add({ name: dress ? 'Legs & skirt' : 'Legs & shoes', group: g, x, y, prims: legs, kind: k + 'l', walk });
  const t = b.add({ name: 'Shirt & arms', group: g, x, y, prims: body, deps: [l], kind: k + 'b', walk });
  b.add({ name: hat ? 'Head & hat' : 'Head & hair', group: g, x, y, prims: head, deps: [t], kind: k + 'h', walk });
}
