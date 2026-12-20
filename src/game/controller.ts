import { Scene, type SceneObject, DROP_MS, POP_MS, type Part } from './scene';
import type { LevelDef } from './types';
import { hash2, rng } from '../engine/noise';
import { TW, TH } from '../engine/raster';

export interface InvItem {
  kind: string;
  name: string;
  count: number;
  sample: Part;
}

export interface ControllerHooks {
  onChange: () => void;
  onPlace: (history: string[]) => void;
  onComplete: () => void;
  onToast: (msg: string) => void;
  sound: (name: 'pick' | 'place' | 'wrong' | 'undo' | 'phase' | 'complete' | 'tap') => void;
  haptic: (kind: 'light' | 'medium' | 'success') => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  kind: 'spark' | 'confetti' | 'dust';
  g: number;
}

interface Drag {
  kind: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  el?: HTMLCanvasElement;
  itemEl: HTMLElement;
  scale: number;
  target: Part | null;
  warm: number;
}

const STAGE = 5; // pieces in the safety-net stage
const STAGE_OBJS = 3; // things to build per stage
const STAGE_MAX = 6; // …or more when they are tiny
const STAGE_PIECES = 45; // rough piece budget per stage
const LIFT = 70; // px the dragged piece floats above the finger

export class GameController {
  readonly scene: Scene;
  readonly placed = new Set<string>();
  history: string[] = [];
  inventory: InvItem[] = [];
  selected: string | null = null;
  complete = false;
  readonly total: number;
  readonly parts: Part[];
  /** Parts that can be placed right now (their phase is open and their base is built). */
  available = new Set<string>();
  /** The pieces of the current stage: a handful at a time, like levels within the level. */
  stage = new Set<string>();
  stageNo = 0;
  private defParts = new Map<string, Part[]>();
  phase = 0;
  /** Base tray order (shuffled within each phase). */
  private trayRank = new Map<string, number>();
  /** When each part became available: newest unlocks go to the front of the tray. */
  private unlockedAt = new Map<string, number>();
  private unlockTick = 0;
  objectsDone = 0;
  private vel = { x: 0, y: 0, t: 0 };
  private inertia: { vx: number; vy: number } | null = null;
  view: boolean;

  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private cacheDirty = true;
  private dirty = true;
  private dpr = 1;
  private W = 0;
  private H = 0;
  s = 1;
  tx = 0;
  ty = 0;
  private fitS = 1;
  private userMoved = false;
  insets = { top: 70, bottom: 150 };
  private anims = new Map<string, number>();
  private particles: Particle[] = [];
  private raf = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private gesture: { mode: 'none' | 'pan' | 'pinch'; downX: number; downY: number; downT: number; moved: boolean; lastDist: number; lastMid: [number, number] } = {
    mode: 'none',
    downX: 0,
    downY: 0,
    downT: 0,
    moved: false,
    lastDist: 0,
    lastMid: [0, 0],
  };
  private drag: Drag | null = null;
  private hint: { id: string; until: number } | null = null;
  private camAnim: { from: [number, number, number]; to: [number, number, number]; t0: number; dur: number } | null = null;
  private lastGlint = 0;
  private lastWalk = 0;
  /** objects that are people (they stroll about once built) */
  private walkers: number[] = [];
  private live = new Set<number>();
  private destroyed = false;
  private ro: ResizeObserver;

  constructor(
    readonly level: LevelDef,
    private container: HTMLElement,
    private hooks: ControllerHooks,
    initial: string[] = [],
    view = false,
  ) {
    this.scene = new Scene(level);
    this.parts = this.scene.allParts();
    for (let i = 0; i < this.scene.count; i++) if (this.scene.obj(i).walk) this.walkers.push(i);
    this.total = this.parts.length;
    for (const p of this.parts) {
      const l = this.defParts.get(p.def.id);
      if (l) l.push(p);
      else this.defParts.set(p.def.id, [p]);
    }
    trayOrder(this.parts, level.id).forEach((p, i) => this.trayRank.set(p.id, i));
    this.view = view;
    const valid = new Set(this.parts.map((p) => p.id));
    if (view) {
      for (const p of this.parts) this.placed.add(p.id);
      this.history = this.parts.map((p) => p.id);
    } else {
      for (const id of initial) {
        if (!valid.has(id)) continue;
        this.placed.add(id);
        this.history.push(id);
      }
    }
    this.complete = this.placed.size === this.total;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'game-canvas';
    container.appendChild(this.canvas);
    this.g = this.canvas.getContext('2d')!;
    this.recompute(false);
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.home(false);
    if (!view && !this.complete) this.frameStage(false);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.unbindInput();
    this.drag?.el?.remove();
    this.canvas.remove();
  }

  // ------------------------------------------------------------ state -------
  private recompute(notify = true) {
    const unplaced = this.parts.filter((p) => !this.placed.has(p.id));
    const oldPhase = this.phase;
    this.phase = unplaced.length ? Math.min(...unplaced.map((p) => p.def.phase)) : Infinity;
    for (const id of [...this.stage]) if (this.placed.has(id)) this.stage.delete(id);
    let newStage = false;
    if (!this.stage.size && unplaced.length) {
      this.buildStage();
      newStage = true;
    }
    // every piece of the current stage can go in, in any order
    this.available = new Set(this.stage);
    this.unlockTick++;
    for (const id of [...this.unlockedAt.keys()]) if (!this.available.has(id)) this.unlockedAt.delete(id);
    for (const id of this.available) if (!this.unlockedAt.has(id)) this.unlockedAt.set(id, this.unlockTick);
    const order = this.parts
      .filter((p) => this.stage.has(p.id))
      .sort((a, b) => this.unlockedAt.get(b.id)! - this.unlockedAt.get(a.id)! || mix(a.id) - mix(b.id));
    const map = new Map<string, InvItem>();
    for (const p of order) {
      const it = map.get(p.kind);
      if (it) it.count++;
      else map.set(p.kind, { kind: p.kind, name: p.name, count: 1, sample: p });
    }
    this.inventory = [...map.values()];
    if (this.selected && !map.has(this.selected)) this.selected = null;
    this.objectsDone = 0;
    for (let i = 0; i < this.scene.count; i++) if (this.scene.isDone(this.scene.obj(i), this.placed)) this.objectsDone++;
    this.cacheDirty = true;
    this.dirty = true;
    if (notify && newStage) {
      if (this.phase > oldPhase) {
        this.hooks.sound('phase');
        const maxPhase = Math.max(...this.parts.map((p) => p.def.phase));
        this.hooks.onToast(this.phase === maxPhase ? 'Finishing touches!' : 'Groundwork done – time to build!');
      }
      this.frameStage(true);
    }
    if (notify) this.hooks.onChange();
  }

  /** Is every piece of this part definition placed? */
  private defDone(defId: string) {
    return (this.defParts.get(defId) ?? []).every((p) => this.placed.has(p.id));
  }

  /**
   * The next stage: one object (its whole silhouette goes black), or a few small
   * neighbouring objects / ground sections together so a stage is never just one crumb.
   */
  private buildStage() {
    // a unit is one object, or a whole ground area (every piece of a field or path)
    const units = new Map<string, { i: number; parts: Part[]; rank: number; ground: boolean; blocked: boolean }>();
    for (let i = 0; i < this.scene.count; i++) {
      const o = this.scene.obj(i);
      const left = o.parts.filter((p) => !this.placed.has(p.id));
      if (!left.length) continue;
      const area = o.parts[0].def.area;
      const key = o.ground && area !== undefined ? `a${area}` : `o${i}`;
      const blocked = left[0].def.phase !== this.phase || o.parts.some((p) => p.def.deps.some((d) => this.defParts.get(d)?.[0]?.obj !== i && !this.defDone(d)));
      const rank = Math.min(...left.map((p) => this.trayRank.get(p.id)!));
      const u = units.get(key);
      if (u) {
        u.parts.push(...left);
        u.rank = Math.min(u.rank, rank);
        u.blocked ||= blocked;
      } else units.set(key, { i, parts: left, rank, ground: o.ground, blocked });
    }
    const objs = [...units.values()].filter((u) => !u.blocked);
    if (!objs.length) {
      // safety net: never get stuck behind a dependency
      const left = this.parts.filter((p) => !this.placed.has(p.id) && p.def.phase === this.phase);
      this.stage = new Set(left.slice(0, STAGE).map((p) => p.id));
      this.stageNo++;
      return;
    }
    objs.sort((a, b) => a.rank - b.rank);
    const first = objs[0];
    const pick = [first];
    let n = first.parts.length;
    // a few more things to find, from anywhere on the map: their black shapes
    // are scattered about, so you look around for where each piece goes
    const budget = Math.max(STAGE_PIECES, n + 10);
    const rest = objs
      .slice(1)
      .map((o) => ({ o, r: mix(`${this.stageNo}|${o.i}`) }))
      .sort((a, b) => a.r - b.r);
    for (const { o } of rest) {
      if (pick.length >= STAGE_MAX || (pick.length >= STAGE_OBJS && n >= 12)) break;
      if (n + o.parts.length > budget) continue;
      pick.push(o);
      n += o.parts.length;
    }
    this.stage = new Set(pick.flatMap((o) => o.parts.map((p) => p.id)));
    this.stageNo++;
  }

  /** Things in the current stage still to build. */
  stageThings() {
    return new Set(
      [...this.stage].map((id) => {
        const p = this.scene.part(id)!;
        return p.def.ground && p.def.area !== undefined ? `a${p.def.area}` : `o${p.obj}`;
      }),
    ).size;
  }

  /** Glide the camera over the stage (shapes far apart may need a look around). */
  frameStage(animate: boolean) {
    const ps = [...this.stage].map((id) => this.scene.part(id)!);
    if (!ps.length) return;
    const x0 = Math.min(...ps.map((p) => p.x + p.box.x)) - 6;
    const y0 = Math.min(...ps.map((p) => p.y + p.box.y)) - 14;
    const x1 = Math.max(...ps.map((p) => p.x + p.box.x + p.box.w)) + 6;
    const y1 = Math.max(...ps.map((p) => p.y + p.box.y + p.box.h)) + 6;
    const top = this.insets.top + 50;
    const bot = this.H - this.insets.bottom - 20;
    const b = this.scene.bounds;
    // close-up on the stage, like working on one model at a time
    const fitStage = Math.min((this.W - 24) / (x1 - x0), (bot - top) / (y1 - y0)) * 0.92;
    // no closer than a comfortable look-around zoom, no further than the home view
    const look = Math.min(this.maxS(), Math.max(this.fitS, Math.min(this.fitS * 2.2, 0.6)) * 1.35);
    const ns = Math.max(look, Math.min(fitStage, this.maxS(), Math.max(look, 1.25)));
    const ntx = this.W / 2 - ((x0 + x1) / 2 - b.x) * ns;
    const nty = (top + bot) / 2 - ((y0 + y1) / 2 - b.y) * ns;
    this.userMoved = true;
    this.inertia = null;
    if (animate) this.camAnim = { from: [this.s, this.tx, this.ty], to: [ns, ntx, nty], t0: performance.now(), dur: 700 };
    else {
      this.s = ns;
      this.tx = ntx;
      this.ty = nty;
      this.clampCam();
    }
    this.dirty = true;
  }

  /** Force a full redraw (e.g. after a settings change). */
  refresh() {
    this.cacheDirty = true;
    this.dirty = true;
  }

  progress() {
    return this.placed.size / this.total;
  }

  select(kind: string | null) {
    this.selected = this.selected === kind ? null : kind;
    if (this.selected) this.hooks.sound('pick');
    this.dirty = true;
    this.hooks.onChange();
  }

  /** Open spots a part of this kind can fill. */
  slotsOf(kind: string) {
    return this.parts.filter((p) => p.kind === kind && this.stage.has(p.id));
  }

  private place(p: Part) {
    this.placed.add(p.id);
    this.history.push(p.id);
    const now = performance.now();
    this.anims.set(p.id, now);
    const [cx, cy] = this.scene.center(p);
    this.burst(cx, cy, 10, 'spark');
    this.burst(cx, p.y + p.h * 0.85, 5, 'dust');
    const o = this.scene.obj(p.obj);
    if (o.parts.length > 1 && this.scene.isDone(o, this.placed)) {
      // whole object rebuilt: flash, sparkle and chime
      this.anims.set('o' + o.group, now + DROP_MS * 0.7);
      setTimeout(() => {
        if (this.destroyed) return;
        this.burst(o.x + o.cx, o.y + o.cy, 22, 'spark');
        this.burst(o.x + o.cx, o.y + o.h - 2, 10, 'dust');
        this.hooks.sound('phase');
        this.hooks.haptic('medium');
      }, DROP_MS * 0.7);
    }
    this.hooks.sound('place');
    this.hooks.haptic('light');
    this.hint = null;
    const wasSel = this.selected;
    this.recompute();
    // keep the selection if more of that kind remain
    if (wasSel && this.inventory.some((i) => i.kind === wasSel)) this.selected = wasSel;
    this.hooks.onPlace([...this.history]);
    if (this.placed.size === this.total) this.finish();
    this.hooks.onChange();
  }

  undo() {
    if (this.view || this.complete) return;
    const id = this.history.pop();
    if (!id) return;
    this.placed.delete(id);
    this.anims.delete(id);
    const p = this.scene.part(id)!;
    this.anims.delete('o' + this.scene.obj(p.obj).group);
    const [cx, cy] = this.scene.center(p);
    this.burst(cx, cy, 6, 'dust');
    this.hooks.sound('undo');
    this.stage.add(id);
    this.available.add(id);
    this.recompute();
    this.hooks.onPlace([...this.history]);
  }

  /** Point at where a piece goes (free & unlimited) without revealing its shape. */
  showHint() {
    if (this.complete || this.view) return;
    const kind = this.selected ?? this.inventory[0]?.kind;
    if (!kind) return;
    const slots = this.slotsOf(kind);
    if (!slots.length) return;
    const p = slots[0];
    this.selected = kind;
    this.hint = { id: p.id, until: performance.now() + 3200 };
    this.ensureVisible(p);
    this.hooks.sound('pick');
    this.hooks.onChange();
    this.dirty = true;
  }

  private finish() {
    this.complete = true;
    this.selected = null;
    setTimeout(() => {
      if (this.destroyed) return;
      this.hooks.sound('complete');
      this.hooks.haptic('success');
      const b = this.scene.bounds;
      for (let i = 0; i < 90; i++) {
        this.particles.push({
          x: b.x + Math.random() * b.w,
          y: b.y - 20 - Math.random() * 80,
          vx: (Math.random() - 0.5) * 30,
          vy: 20 + Math.random() * 40,
          life: 0,
          max: 3 + Math.random() * 2,
          color: ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#f9a8d4', '#ffffff'][i % 6],
          size: 2,
          kind: 'confetti',
          g: 25,
        });
      }
      this.hooks.onComplete();
    }, DROP_MS + POP_MS);
  }

  // ----------------------------------------------------------- camera -------
  private resize() {
    const r = this.container.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.W = r.width;
    this.H = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.canvas.style.width = r.width + 'px';
    this.canvas.style.height = r.height + 'px';
    const old = this.fitS;
    this.fitS = this.computeFit()[0];
    if (old !== this.fitS) this.relayout();
    this.dirty = true;
  }

  setInsets(top: number, bottom: number, mode: 'instant' | 'animate' = 'instant') {
    if (top === this.insets.top && bottom === this.insets.bottom) return;
    this.insets = { top, bottom };
    this.fitS = this.computeFit()[0];
    if (mode === 'animate') this.fit(true);
    else this.relayout();
  }

  /** Fit button: whole diorama, or back to the close-up view. */
  toggleFit() {
    if (Math.abs(this.s - this.fitS) < this.fitS * 0.05) {
      this.userMoved = false;
      this.home(true);
    } else this.fit(true);
  }

  /** Re-apply the starting view until the player moves the camera themselves. */
  private relayout() {
    if (this.userMoved) {
      this.clampCam();
      this.dirty = true;
    } else this.home(false);
  }

  /**
   * Starting view: close enough that pieces are comfortable to place on a
   * phone; the Fit button shows the whole world.
   */
  home(animate: boolean) {
    if (this.view || this.complete) return this.fit(animate);
    const target = Math.max(this.fitS, Math.min(this.fitS * 2.2, 0.6));
    this.fit(animate, target / this.fitS);
  }

  private computeFit(k = 1): [number, number, number] {
    const b = this.scene.bounds;
    const aw = this.W - 16;
    const ah = Math.max(100, this.H - this.insets.top - this.insets.bottom - 16);
    const s = Math.min(aw / b.w, ah / b.h) * k;
    const tx = (this.W - b.w * s) / 2;
    const ty = this.insets.top + 8 + (ah - b.h * s) / 2;
    return [s, tx, ty];
  }

  fit(animate: boolean, k = 1) {
    if (k === 1) this.userMoved = true;
    const [s, tx, ty] = this.computeFit(k);
    if (animate) this.camAnim = { from: [this.s, this.tx, this.ty], to: [s, tx, ty], t0: performance.now(), dur: 900 };
    else {
      this.s = s;
      this.tx = tx;
      this.ty = ty;
    }
    this.dirty = true;
  }

  /** Glide the camera so a part is on screen (zooming in if the view is far out). */
  private ensureVisible(p: Part) {
    const [cx, cy] = this.scene.center(p);
    const ns = Math.max(this.s, Math.min(this.maxS(), 0.75));
    const [sx, sy] = this.worldToScreen(cx, cy);
    const pad = 70;
    if (ns === this.s && sx > pad && sx < this.W - pad && sy > this.insets.top + pad && sy < this.H - this.insets.bottom - pad) return;
    this.userMoved = true;
    const b = this.scene.bounds;
    const midY = (this.insets.top + this.H - this.insets.bottom) / 2;
    const ntx = this.W / 2 - (cx - b.x) * ns;
    const nty = midY - (cy - b.y) * ns;
    this.inertia = null;
    this.camAnim = { from: [this.s, this.tx, this.ty], to: [ns, ntx, nty], t0: performance.now(), dur: 550 };
  }

  private maxS() {
    return Math.max(this.fitS * 8, 2.6);
  }

  private clampCam() {
    const b = this.scene.bounds;
    const minS = this.fitS * 0.85;
    this.s = Math.max(minS, Math.min(this.maxS(), this.s));
    const w = b.w * this.s;
    const h = b.h * this.s;
    // the world can always be dragged until its edge reaches the middle of the screen
    const marginX = this.W * 0.5;
    const marginY = (this.H - this.insets.top - this.insets.bottom) * 0.5;
    this.tx = Math.min(this.W - marginX, Math.max(marginX - w, this.tx));
    this.ty = Math.min(this.H - this.insets.bottom - marginY, Math.max(this.insets.top + marginY - h, this.ty));
  }

  worldToScreen(wx: number, wy: number): [number, number] {
    const b = this.scene.bounds;
    return [(wx - b.x) * this.s + this.tx, (wy - b.y) * this.s + this.ty];
  }

  screenToWorld(sx: number, sy: number): [number, number] {
    const b = this.scene.bounds;
    return [(sx - this.tx) / this.s + b.x, (sy - this.ty) / this.s + b.y];
  }

  zoomBy(f: number, cx = this.W / 2, cy = this.H / 2) {
    const [wx, wy] = this.screenToWorld(cx, cy);
    this.s *= f;
    this.clampCam();
    const [nx, ny] = this.worldToScreen(wx, wy);
    this.tx += cx - nx;
    this.ty += cy - ny;
    this.clampCam();
    this.dirty = true;
  }

  // ------------------------------------------------------------ input -------
  private onDown = (e: PointerEvent) => {
    if (this.drag) return;
    const r = this.canvas.getBoundingClientRect();
    this.pointers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    this.camAnim = null;
    this.inertia = null;
    this.vel = { x: 0, y: 0, t: performance.now() };
    if (this.pointers.size === 1) {
      this.gesture = { mode: 'pan', downX: e.clientX, downY: e.clientY, downT: performance.now(), moved: false, lastDist: 0, lastMid: [e.clientX - r.left, e.clientY - r.top] };
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.gesture.mode = 'pinch';
      this.gesture.moved = true;
      this.gesture.lastDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.gesture.lastMid = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    }
  };

  private onMove = (e: PointerEvent) => {
    const pt = this.pointers.get(e.pointerId);
    if (!pt) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const dx = x - pt.x;
    const dy = y - pt.y;
    pt.x = x;
    pt.y = y;
    if (this.gesture.mode === 'pan' && this.pointers.size === 1) {
      if (!this.gesture.moved && Math.hypot(e.clientX - this.gesture.downX, e.clientY - this.gesture.downY) > 7) this.gesture.moved = true;
      if (this.gesture.moved) {
        this.userMoved = true;
        this.tx += dx;
        this.ty += dy;
        const now = performance.now();
        const dt = Math.max(1, now - this.vel.t);
        const a = Math.min(1, dt / 40);
        this.vel = { x: this.vel.x * (1 - a) + (dx / dt) * a, y: this.vel.y * (1 - a) + (dy / dt) * a, t: now };
        this.clampCam();
        this.dirty = true;
      }
    } else if (this.gesture.mode === 'pinch' && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid: [number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      this.userMoved = true;
      if (this.gesture.lastDist > 0) this.zoomBy(d / this.gesture.lastDist, mid[0], mid[1]);
      this.tx += mid[0] - this.gesture.lastMid[0];
      this.ty += mid[1] - this.gesture.lastMid[1];
      this.clampCam();
      this.gesture.lastDist = d;
      this.gesture.lastMid = mid;
      this.dirty = true;
    }
  };

  private onUp = (e: PointerEvent) => {
    const pt = this.pointers.get(e.pointerId);
    if (!pt) return;
    this.pointers.delete(e.pointerId);
    if (this.gesture.mode === 'pan' && !this.gesture.moved && e.type === 'pointerup' && performance.now() - this.gesture.downT < 500) {
      this.tap(pt.x, pt.y);
    } else if (this.gesture.mode === 'pan' && this.pointers.size === 0 && performance.now() - this.vel.t < 60) {
      // fling: keep gliding (velocity in px/ms)
      const sp = Math.hypot(this.vel.x, this.vel.y);
      if (sp > 0.25) this.inertia = { vx: this.vel.x * 1000, vy: this.vel.y * 1000 };
    }
    if (this.pointers.size === 1) {
      const [p] = [...this.pointers.values()];
      this.gesture.mode = 'pan';
      this.gesture.moved = true;
      this.gesture.lastMid = [p.x, p.y];
    } else if (this.pointers.size === 0) this.gesture.mode = 'none';
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.userMoved = true;
    const r = this.canvas.getBoundingClientRect();
    this.zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  };

  private bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onUp);
    c.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private unbindInput() {
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    c.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragUp);
    window.removeEventListener('pointercancel', this.onDragCancel);
  }

  /** Tap on the scene: places the selected part if tapped where it belongs. */
  private tap(sx: number, sy: number) {
    if (this.view || this.complete) return;
    if (!this.selected) return;
    const [wx, wy] = this.screenToWorld(sx, sy);
    const hit = this.dropTarget(this.selected, wx, wy, 1.25);
    if (hit) this.place(hit);
    else this.wrong();
  }

  /** Snap radius (world px) for a part: generous, since the spot is not shown. */
  private snapRadius(p: Part, k = 1) {
    // tight: the piece has to go where it really belongs
    return (Math.max(4, 0.14 * Math.max(p.box.w, p.box.h)) + 9 / this.s) * k;
  }

  /** Target for a dragged part whose visual centre is at world (wx, wy). */
  private dropTarget(kind: string, wx: number, wy: number, k = 1): Part | null {
    let best: Part | null = null;
    let bd = Infinity;
    for (const p of this.slotsOf(kind)) {
      const [cx, cy] = this.scene.center(p);
      const d = Math.hypot(cx - wx, cy - wy);
      if (d < this.snapRadius(p, k) && d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  private wrong() {
    this.hooks.sound('wrong');
    this.hooks.haptic('medium');
    const el = this.container.parentElement?.querySelector(`[data-kind="${CSS.escape(this.selected ?? '')}"]`);
    if (el) {
      el.classList.remove('shake');
      void (el as HTMLElement).offsetWidth;
      el.classList.add('shake');
    }
  }

  // -------------------------------------------------------- tray drag -------
  trayDown(kind: string, e: PointerEvent, itemEl: HTMLElement) {
    if (this.view || this.complete || this.drag) return;
    this.drag = { kind, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, itemEl, scale: 1, target: null, warm: -1 };
    window.addEventListener('pointermove', this.onDragMove);
    window.addEventListener('pointerup', this.onDragUp);
    window.addEventListener('pointercancel', this.onDragCancel);
  }

  private onDragMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    const dx = d.x - d.startX;
    const dy = d.y - d.startY;
    if (!d.active) {
      // anything clearly upward is a drag (shapes can be low and off to the side); flat swipes scroll the tray
      if (dy < -10 && Math.abs(dy) > Math.abs(dx) * 0.45) this.beginDrag();
      else return;
    }
    e.preventDefault();
    this.positionGhost();
  };

  private beginDrag() {
    const d = this.drag!;
    d.active = true;
    this.selected = d.kind;
    const sample = this.inventory.find((i) => i.kind === d.kind)?.sample;
    if (!sample) return;
    const hi = this.scene.hiOf(sample);
    const el = document.createElement('canvas');
    el.width = hi.canvas.width;
    el.height = hi.canvas.height;
    el.getContext('2d')!.drawImage(hi.canvas, 0, 0);
    el.className = 'drag-ghost';
    // true scene scale, so it reads as part of the world while aiming
    const scale = this.s;
    d.scale = scale;
    el.style.width = hi.w * scale + 'px';
    el.style.height = hi.h * scale + 'px';
    document.body.appendChild(el);
    d.el = el;
    d.itemEl.classList.add('dragging');
    this.hooks.sound('pick');
    this.hooks.haptic('light');
    this.hooks.onChange();
    this.dirty = true;
  }

  private ghostCenterScreen(): [number, number] {
    const d = this.drag!;
    return [d.x, d.y - LIFT];
  }

  private positionGhost() {
    const d = this.drag!;
    if (!d.el) return;
    const sample = this.inventory.find((i) => i.kind === d.kind)?.sample;
    if (!sample) return;
    const spr = sample;
    const [gx, gy] = this.ghostCenterScreen();
    const hi = this.scene.hiOf(spr);
    const left = gx - (spr.cx - hi.x) * d.scale;
    const top = gy - (spr.cy - hi.y) * d.scale;
    d.el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    const r = this.canvas.getBoundingClientRect();
    const [wx, wy] = this.screenToWorld(gx - r.left, gy - r.top);
    const t = this.dropTarget(d.kind, wx, wy);
    if (t !== d.target) {
      d.target = t;
      d.el.classList.toggle('snap', !!t);
      if (t) this.hooks.haptic('light');
      this.dirty = true;
    }
  }

  private endDrag() {
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragUp);
    window.removeEventListener('pointercancel', this.onDragCancel);
    this.drag?.itemEl.classList.remove('dragging');
    this.drag = null;
    this.dirty = true;
  }

  private onDragUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (!d.active) {
      // a simple tap on the tray item toggles selection
      this.endDrag();
      this.select(d.kind);
      return;
    }
    const target = d.target;
    if (target) {
      d.el?.remove();
      this.endDrag();
      this.place(target);
      return;
    }
    const overTray = d.y > this.H - this.insets.bottom + 10;
    this.flyBack(d, !overTray);
    this.endDrag();
  };

  private onDragCancel = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.active) this.flyBack(d, false);
    this.endDrag();
  };

  private flyBack(d: Drag, wrong: boolean) {
    const el = d.el;
    if (wrong) this.wrong();
    if (!el) return;
    const r = d.itemEl.getBoundingClientRect();
    const w = parseFloat(el.style.width);
    const h = parseFloat(el.style.height);
    const k = Math.min(1, 44 / Math.max(w, h));
    el.classList.add('fly-back');
    el.style.transform = `translate3d(${r.left + r.width / 2 - (w * k) / 2}px, ${r.top + r.height / 2 - (h * k) / 2}px, 0) scale(${k})`;
    el.style.transformOrigin = '0 0';
    el.style.opacity = '0.2';
    setTimeout(() => el.remove(), 380);
  }

  // ---------------------------------------------------------- effects -------
  private burst(x: number, y: number, n: number, kind: 'spark' | 'dust') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'spark' ? 20 + Math.random() * 35 : 8 + Math.random() * 12;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.6 - (kind === 'spark' ? 15 : 2),
        life: 0,
        max: kind === 'spark' ? 0.5 + Math.random() * 0.4 : 0.45 + Math.random() * 0.25,
        color: kind === 'spark' ? (i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe680' : '#fff3b0') : 'rgba(255,255,255,0.75)',
        size: kind === 'spark' ? (i % 4 === 0 ? 2 : 1) : 2,
        kind,
        g: kind === 'spark' ? 40 : -6,
      });
    }
  }

  // ------------------------------------------------------------ render ------
  private lastT = performance.now();

  private loop(now: number) {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;
    if (this.inertia && !this.camAnim) {
      const it = this.inertia;
      this.tx += it.vx * dt;
      this.ty += it.vy * dt;
      const f = Math.exp(-dt * 4.5);
      it.vx *= f;
      it.vy *= f;
      this.clampCam();
      if (Math.hypot(it.vx, it.vy) < 8) this.inertia = null;
      this.dirty = true;
    }
    if (this.camAnim) {
      const a = this.camAnim;
      const k = Math.min(1, (now - a.t0) / a.dur);
      const e = 1 - Math.pow(1 - k, 3);
      this.s = a.from[0] + (a.to[0] - a.from[0]) * e;
      this.tx = a.from[1] + (a.to[1] - a.from[1]) * e;
      this.ty = a.from[2] + (a.to[2] - a.from[2]) * e;
      if (k >= 1) this.camAnim = null;
      this.dirty = true;
    }
    for (const [id, t0] of this.anims) {
      if (now - t0 > (id[0] === 'o' ? POP_MS : DROP_MS)) this.anims.delete(id);
      this.cacheDirty = true;
    }
    if (this.particles.length) {
      for (const p of this.particles) {
        p.life += dt;
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'confetti') p.vx += Math.sin(p.life * 6 + p.y) * 10 * dt;
      }
      this.particles = this.particles.filter((p) => p.life < p.max);
      this.dirty = true;
    }
    const pulsing = this.hint || this.drag?.active;
    const glintTick = this.scene.water.length > 0 && now - this.lastGlint > 120;
    if (pulsing || glintTick) this.dirty = true;
    if (glintTick) this.lastGlint = now;
    if (this.live.size && now - this.lastWalk > 60) {
      this.lastWalk = now;
      this.dirty = true;
    }
    if (this.hint && now > this.hint.until) {
      this.hint = null;
      this.dirty = true;
    }
    if (!this.dirty && !this.cacheDirty) return;
    if (this.cacheDirty) this.updateLive();
    this.draw(now);
    this.dirty = false;
  }

  /** Sharp picture of a part, for the tray. */
  pieceImage(p: Part) {
    return this.scene.hiOf(p);
  }

  private updateLive() {
    // finished people (their pop is over) leave the still picture and walk about on top
    this.live = new Set(
      this.walkers.filter((i) => {
        const o = this.scene.obj(i);
        return this.scene.isDone(o, this.placed) && !this.anims.has('o' + o.group) && !o.parts.some((p) => this.anims.has(p.id));
      }),
    );
    this.cacheDirty = false;
  }

  /** Where a person is on their stroll: screen offset, and whether mid-step. */
  private stroll(i: number, now: number): [number, number, boolean, number] {
    const w = this.scene.obj(i).walk!;
    const v = 0.45; // tiles per second
    const pause = 1.4 + (i % 3) * 0.6;
    const L = w.b - w.a;
    const T = 2 * (pause + L / v);
    let t = (now / 1000 + i * 2.7) % T;
    let d: number;
    let moving = true;
    if (t < pause) {
      d = w.a;
      moving = false;
    } else if ((t -= pause) < L / v) d = w.a + t * v;
    else if ((t -= L / v) < pause) {
      d = w.b;
      moving = false;
    } else d = w.b - (t - pause) * v;
    const dx = Math.round((w.axis === 'x' ? 1 : -1) * d * (TW / 2));
    const dy = Math.round(d * (TH / 2));
    return [dx, dy, moving, d];
  }

  private drawWalkers(g: CanvasRenderingContext2D, now: number, still = false) {
    const ws = [...this.live].map((i) => ({ i, o: this.scene.obj(i), at: still ? ([0, 0, false, 0] as [number, number, boolean, number]) : this.stroll(i, now) }));
    ws.sort((a, b) => a.o.y + a.o.h + a.at[1] - (b.o.y + b.o.h + b.at[1]));
    for (const { o, at } of ws) {
      const bob = at[2] && Math.floor(now / 150) % 2 ? -1 : 0;
      const fx = o.x + at[0];
      const fy = o.y + at[1] + bob;
      if (still) g.drawImage(this.scene.figure(o), fx, fy);
      else this.scene.drawFigure(g, o, fx, fy);
      this.coverWalker(g, o, at[3], fx, fy, !still);
    }
  }

  /**
   * People are drawn over the finished picture, so whatever stands in front of
   * them (a well, a tree, a house) is drawn again over them, clipped to their
   * outline box: they walk behind things, never on top of them.
   */
  private coverWalker(g: CanvasRenderingContext2D, w: SceneObject, d: number, fx: number, fy: number, hi: boolean) {
    const def = w.parts[0].def;
    const walk = w.walk!;
    const px = def.x + (walk.axis === 'x' ? d : 0);
    const py = def.y + (walk.axis === 'y' ? d : 0);
    // the person's own footprint on the ground (tiles)
    const f = { x0: px + 0.3, y0: py + 0.3, x1: px + 0.7, y1: py + 0.7 };
    const feet = this.footprints();
    let clipped = false;
    for (let i = 0; i < this.scene.count; i++) {
      const o = this.scene.obj(i);
      if (o.ground || o.walk) continue;
      if (o.x >= fx + w.w || o.x + o.w <= fx || o.y >= fy + w.h || o.y + o.h <= fy) continue;
      const b = feet.get(o.group);
      if (!b) continue;
      const inFront = b.x0 >= f.x1 - 0.02 || b.y0 >= f.y1 - 0.02;
      if (!inFront) continue;
      if (!clipped) {
        g.save();
        g.beginPath();
        g.rect(fx, fy, w.w, w.h);
        g.clip();
        clipped = true;
      }
      for (const p of o.parts) {
        if (this.placed.has(p.id)) this.scene.drawPart(g, p, hi);
        else if (!this.complete && this.stage.has(p.id)) this.scene.drawSilhouette(g, p, hi);
      }
    }
    if (clipped) g.restore();
  }

  private feet?: Map<number, { x0: number; y0: number; x1: number; y1: number }>;
  private footprints() {
    if (!this.feet) this.feet = new Map(this.scene.level.groups.map((gr) => [gr.id, gr]));
    return this.feet;
  }


  private draw(now: number) {
    const g = this.g;
    const k = this.s * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const ox = Math.round(this.tx * this.dpr);
    const oy = Math.round(this.ty * this.dpr);
    g.setTransform(k, 0, 0, k, ox, oy);
    const b = this.scene.bounds;
    g.translate(-b.x, -b.y);
    const [vx0, vy0] = this.screenToWorld(0, 0);
    const [vx1, vy1] = this.screenToWorld(this.W, this.H);
    const view = { x: vx0 - 8, y: vy0 - 8, w: vx1 - vx0 + 16, h: vy1 - vy0 + 16 };
    this.scene.draw(g, { placed: this.placed, shadows: this.complete ? undefined : this.stage, anims: this.anims, now, live: this.live, hi: true, view });
    // water glints
    if (this.scene.water.length) {
      const tt = Math.floor(now / 120);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [x, y] of this.scene.water) {
        const h = hash2(x, y, tt >> 3);
        if (h > 0.35) continue;
        const ph = (tt % 8) / 8;
        if (ph > 0.6) continue;
        const sx = (x - y) * (TW / 2) + (hash2(x, y, 3 + (tt >> 3)) - 0.5) * (TW / 2);
        const sy = (x + y) * (TH / 2) + TH / 2 - 4 + (hash2(y, x, 5 + (tt >> 3)) - 0.5) * 12;
        g.fillRect(Math.round(sx), Math.round(sy), ph < 0.3 ? 4 : 6, 2);
      }
    }
    this.drawWalkers(g, now);
    // hint: the stage outline of that piece pulses white
    if (this.hint) {
      const p = this.scene.part(this.hint.id)!;
      const [cx] = this.scene.center(p);
      g.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(now / 220));
      this.scene.drawSilhouette(g, p, true, 0xffffffff);
      g.globalAlpha = 1;
      const ay = p.y - 4 - Math.abs(Math.sin(now / 160)) * 6;
      drawArrow(g, Math.round(cx), Math.round(ay));
    }
    for (const p of this.particles) {
      const a = 1 - p.life / p.max;
      g.globalAlpha = Math.max(0, Math.min(1, p.kind === 'confetti' ? a * 3 : a));
      g.fillStyle = p.color;
      if (p.kind === 'spark' && p.size === 2) {
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        g.fillRect(x - 1, y, 3, 1);
        g.fillRect(x, y - 1, 1, 3);
      } else if (p.kind === 'confetti') {
        g.fillRect(Math.round(p.x), Math.round(p.y), Math.sin(p.life * 9 + p.x) > 0 ? 2 : 1, 2);
      } else g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    g.globalAlpha = 1;
  }

  /** Render the current state to an image (for thumbnails). */
  snapshot(): HTMLCanvasElement {
    const b = this.scene.bounds;
    const c = document.createElement('canvas');
    c.width = b.w;
    c.height = b.h;
    const g = c.getContext('2d')!;
    g.translate(-b.x, -b.y);
    this.scene.draw(g, { placed: this.placed, shadows: this.complete ? undefined : this.stage, anims: new Map(), now: 0, live: this.live });
    this.drawWalkers(g, 0, true);
    return c;
  }
}

/** Deterministic tray order: by phase, shuffled within each phase. */
function trayOrder(parts: Part[], seedStr: string): Part[] {
  let seed = 7;
  for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = rng(seed);
  // roughly back-to-front, jittered, so neighbouring pieces tend to arrive together without giving away exact spots
  const a = parts.map((p) => ({ p, k: p.def.phase * 1000 + p.def.x + p.def.y + rand() * 7 }));
  a.sort((x, y) => x.k - y.k);
  return a.map((x) => x.p);
}

/** Stable pseudo-random number for shuffling the tray. */
function mix(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // final avalanche so ids differing in one digit land far apart
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function drawArrow(g: CanvasRenderingContext2D, x: number, y: number) {
  const rows = [7, 5, 3, 1];
  g.fillStyle = '#3a2a10';
  g.fillRect(x - 2, y - 9, 5, 6);
  rows.forEach((w, i) => g.fillRect(x - Math.floor(w / 2) - 1, y - 3 + i, w + 2, 1));
  g.fillStyle = '#ffffff';
  g.fillRect(x - 1, y - 8, 3, 5);
  rows.forEach((w, i) => g.fillRect(x - Math.floor(w / 2), y - 3 + i, w, 1));
}
