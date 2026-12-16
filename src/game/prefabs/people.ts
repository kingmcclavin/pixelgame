import type { Prim } from '../../engine/model';
import { box, ell, frus, M } from '../../engine/shapes';
import { flipXY } from './props';
import { scalePrim } from '../variety';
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
  const c = 0.5;
  // built facing +y (towards the lower left of the screen); flipped to face +x when walking that way
  const leg = M(pick(LEGS));
  const legs: Prim[] = dress
    ? [
        box(c - 0.07, c - 0.03, 0, 0.06, 0.09, 0.04, M('black')),
        box(c + 0.01, c - 0.03, 0, 0.06, 0.09, 0.04, M('black')),
        box(c - 0.065, c - 0.025, 0.04, 0.05, 0.05, 0.14, skin),
        box(c + 0.015, c - 0.025, 0.04, 0.05, 0.05, 0.14, skin),
        frus(c, c, 0.14, 0.13, 0.085, 0.17, M(top === 'pink' ? 'purple' : pick(TOPS))),
      ]
    : [
        box(c - 0.085, c - 0.04, 0, 0.07, 0.11, 0.045, M('black')),
        box(c + 0.015, c - 0.04, 0, 0.07, 0.11, 0.045, M('black')),
        box(c - 0.08, c - 0.035, 0.045, 0.06, 0.07, 0.25, leg),
        box(c + 0.02, c - 0.035, 0.045, 0.06, 0.07, 0.25, leg),
      ];
  const sleeve = M(top, undefined, { k: -1 });
  const body: Prim[] = [
    box(c - 0.1, c - 0.055, 0.29, 0.2, 0.11, 0.24, M(top)),
    box(c - 0.165, c - 0.035, 0.33, 0.05, 0.07, 0.2, sleeve),
    box(c + 0.115, c - 0.035, 0.33, 0.05, 0.07, 0.2, sleeve),
    box(c - 0.165, c - 0.03, 0.28, 0.05, 0.06, 0.05, skin),
    box(c + 0.115, c - 0.03, 0.28, 0.05, 0.06, 0.05, skin),
    box(c - 0.035, c - 0.035, 0.53, 0.07, 0.07, 0.06, skin),
  ];
  const head: Prim[] = [
    ell(c, c, 0.7, 0.11, 0.105, 0.125, skin),
    // eyes
    box(c - 0.055, c + 0.085, 0.695, 0.03, 0.03, 0.045, M('black')),
    box(c + 0.025, c + 0.085, 0.695, 0.03, 0.03, 0.045, M('black')),
  ];
  if (hat) head.push(ell(c, c - 0.01, 0.79, 0.12, 0.115, 0.06, M(hat)), box(c - 0.09, c + 0.03, 0.785, 0.18, 0.11, 0.025, M(hat)));
  else {
    // hair: a cap over the top and back of the head, the face stays clear
    head.push(ell(c, c - 0.025, 0.775, 0.118, 0.11, 0.07, M(hair)), box(c - 0.1, c - 0.1, 0.66, 0.2, 0.05, 0.11, M(hair)));
    if (longHair) head.push(box(c - 0.11, c - 0.11, 0.5, 0.22, 0.07, 0.24, M(hair)));
  }
  const face = (p: Prim[]) => {
    const q = p.map((r) => scalePrim(r, 1.45, c, c));
    return walk.axis === 'x' ? flipXY(q) : q;
  };
  const g = b.group();
  const k = `person${n}`;
  const l = b.add({ name: dress ? 'Legs & skirt' : 'Legs & shoes', group: g, x, y, prims: face(legs), kind: k + 'l', walk });
  const t = b.add({ name: 'Shirt & arms', group: g, x, y, prims: face(body), deps: [l], kind: k + 'b', walk });
  b.add({ name: hat ? 'Head & hat' : 'Head & hair', group: g, x, y, prims: face(head), deps: [t], kind: k + 'h', walk });
}
