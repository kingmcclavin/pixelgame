import { Scene, DROP_MS } from './scene';
import type { LevelDef, PieceDef } from './types';
import { hash2 } from '../engine/noise';

export interface InvItem {
  kind: string;
  name: string;
  count: number;
  sample: PieceDef;
}

export interface ControllerHooks {
  onChange: () => void;
  onPlace: (history: string[]) => void;
  onComplete: () => void;
  onToast: (msg: string) => void;
  sound: (name: 'pick' | 'place' | 'wrong' | 'undo' | 'phase' | 'complete' | 'tap') => void;
  haptic: (kind: 'light' | 'medium' | 'success') => void;
  guides: () => boolean;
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
  target: PieceDef | null;
}

const LIFT = 70; // px the dragged piece floats above the finger

export class GameController {
  readonly scene: Scene;
  readonly placed = new Set<string>();
  history: string[] = [];
  available = new Set<string>();
  inventory: InvItem[] = [];
  selected: string | null = null;
  phase = 0;
  complete = false;
  readonly total: number;
  view: boolean;

  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private cache: HTMLCanvasElement;
  private cg: CanvasRenderingContext2D;
  private cacheDirty = true;
  private dirty = true;
  private dpr = 1;
  private W = 0;
  private H = 0;
  s = 1;
  tx = 0;
  ty = 0;
  private fitS = 1;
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
    this.total = level.pieces.length;
    this.view = view;
    const valid = new Set(level.pieces.map((p) => p.id));
    if (view) {
      for (const p of level.pieces) this.placed.add(p.id);
      this.history = level.pieces.map((p) => p.id);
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
    this.cache = document.createElement('canvas');
    this.cache.width = this.scene.bounds.w;
    this.cache.height = this.scene.bounds.h;
    this.cg = this.cache.getContext('2d')!;
    this.recompute(false);
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.fit(false);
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
    const unplaced = this.level.pieces.filter((p) => !this.placed.has(p.id));
    const oldPhase = this.phase;
    this.phase = unplaced.length ? Math.min(...unplaced.map((p) => p.phase)) : Infinity;
    this.available = new Set(unplaced.filter((p) => p.phase === this.phase && p.deps.every((d) => this.placed.has(d))).map((p) => p.id));
    const map = new Map<string, InvItem>();
    for (const p of this.level.pieces) {
      if (!this.available.has(p.id)) continue;
      const it = map.get(p.kind);
      if (it) it.count++;
      else map.set(p.kind, { kind: p.kind, name: p.name, count: 1, sample: p });
    }
    this.inventory = [...map.values()];
    if (this.selected && !map.has(this.selected)) this.selected = null;
    this.cacheDirty = true;
    this.dirty = true;
    if (notify && this.phase > oldPhase && this.phase !== Infinity) {
      this.hooks.sound('phase');
      const maxPhase = Math.max(...this.level.pieces.map((p) => p.phase));
      this.hooks.onToast(this.phase === maxPhase ? 'Finishing touches unlocked!' : 'Groundwork done – start building!');
    }
    if (notify) this.hooks.onChange();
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

  slotsOf(kind: string) {
    return this.level.pieces.filter((p) => p.kind === kind && this.available.has(p.id));
  }

  private place(p: PieceDef) {
    this.placed.add(p.id);
    this.history.push(p.id);
    this.anims.set(p.id, performance.now());
    const [cx, cy] = this.scene.center(p);
    this.burst(cx, cy, 10, 'spark');
    this.burst(cx, cy + this.scene.sprite(p).h * 0.35, 6, 'dust');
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
    const p = this.scene.byId.get(id)!;
    const [cx, cy] = this.scene.center(p);
    this.burst(cx, cy, 6, 'dust');
    this.hooks.sound('undo');
    this.recompute();
    this.hooks.onPlace([...this.history]);
  }

  /** Reveal where a piece goes (free & unlimited). */
  showHint() {
    if (this.complete || this.view) return;
    const kind = this.selected ?? this.inventory[0]?.kind;
    if (!kind) return;
    const slots = this.slotsOf(kind);
    if (!slots.length) return;
    // pick the slot nearest the current view centre
    const [vx, vy] = this.screenToWorld(this.W / 2, (this.insets.top + this.H - this.insets.bottom) / 2);
    slots.sort((a, b) => dist2(this.scene.center(a), vx, vy) - dist2(this.scene.center(b), vx, vy));
    const p = slots[0];
    this.selected = kind;
    this.hint = { id: p.id, until: performance.now() + 2600 };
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
    }, DROP_MS + 250);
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
    if (old !== this.fitS) this.fit(false);
    this.dirty = true;
  }

  setInsets(top: number, bottom: number, mode: 'instant' | 'animate' = 'instant') {
    if (top === this.insets.top && bottom === this.insets.bottom) return;
    this.insets = { top, bottom };
    this.fitS = this.computeFit()[0];
    this.fit(mode === 'animate');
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
    const [s, tx, ty] = this.computeFit(k);
    if (animate) this.camAnim = { from: [this.s, this.tx, this.ty], to: [s, tx, ty], t0: performance.now(), dur: 900 };
    else {
      this.s = s;
      this.tx = tx;
      this.ty = ty;
    }
    this.dirty = true;
  }

  private ensureVisible(p: PieceDef) {
    const [cx, cy] = this.scene.center(p);
    const [sx, sy] = this.worldToScreen(cx, cy);
    const pad = 60;
    if (sx > pad && sx < this.W - pad && sy > this.insets.top + pad && sy < this.H - this.insets.bottom - pad) return;
    const ntx = this.tx + (this.W / 2 - sx);
    const nty = this.ty + ((this.insets.top + this.H - this.insets.bottom) / 2 - sy);
    this.camAnim = { from: [this.s, this.tx, this.ty], to: [this.s, ntx, nty], t0: performance.now(), dur: 450 };
  }

  private clampCam() {
    const b = this.scene.bounds;
    const minS = this.fitS * 0.75;
    const maxS = Math.max(this.fitS * 5, 4);
    this.s = Math.max(minS, Math.min(maxS, this.s));
    const w = b.w * this.s;
    const h = b.h * this.s;
    const marginX = this.W * 0.45;
    const marginY = (this.H - this.insets.top - this.insets.bottom) * 0.45;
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
        this.tx += dx;
        this.ty += dy;
        this.clampCam();
        this.dirty = true;
      }
    } else if (this.gesture.mode === 'pinch' && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid: [number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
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

  /** Tap on the scene: places the selected piece if aimed at a matching slot. */
  private tap(sx: number, sy: number) {
    if (this.view || this.complete) return;
    const [wx, wy] = this.screenToWorld(sx, sy);
    const tol = 16 / this.s + 2;
    if (this.selected) {
      const hit = this.bestSlotAtPoint(this.selected, wx, wy, tol);
      if (hit) {
        this.place(hit);
        return;
      }
      // tapped another (non-matching) empty slot: gentle "not here" feedback
      const other = this.level.pieces.find((p) => this.available.has(p.id) && p.kind !== this.selected && this.scene.distanceTo(p, wx, wy, 2) === 0);
      if (other) this.wrong();
    } else if (this.level.pieces.some((p) => this.available.has(p.id) && this.scene.distanceTo(p, wx, wy, 2) === 0)) {
      this.hooks.onToast('Pick a matching piece from the tray below');
    }
  }

  private bestSlotAtPoint(kind: string, wx: number, wy: number, tol: number): PieceDef | null {
    let best: PieceDef | null = null;
    let bd = Infinity;
    for (const p of this.slotsOf(kind)) {
      const d = this.scene.distanceTo(p, wx, wy, tol);
      if (d > tol) continue;
      const cd = dist2(this.scene.center(p), wx, wy);
      const score = d * 1000 + cd;
      if (score < bd) {
        bd = score;
        best = p;
      }
    }
    return best;
  }

  /** Target for a dragged piece whose visual centre is at (wx, wy). */
  private dropTarget(kind: string, wx: number, wy: number): PieceDef | null {
    let best: PieceDef | null = null;
    let bd = Infinity;
    for (const p of this.slotsOf(kind)) {
      const s = this.scene.sprite(p);
      const [cx, cy] = this.scene.center(p);
      const d = Math.hypot(cx - wx, cy - wy);
      const thr = Math.max(9, 0.42 * Math.max(s.w, s.h)) + 14 / this.s;
      if (d < thr && d < bd) {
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
    this.drag = { kind, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, itemEl, scale: 1, target: null };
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
      if (dy < -10 && Math.abs(dy) > Math.abs(dx) * 0.8) this.beginDrag();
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
    const spr = this.scene.sprite(sample);
    const el = document.createElement('canvas');
    el.width = spr.w;
    el.height = spr.h;
    el.getContext('2d')!.drawImage(spr.canvas, 0, 0);
    el.className = 'drag-ghost';
    const scale = Math.max(this.s, 34 / Math.max(spr.w, spr.h), 1.2);
    d.scale = scale;
    el.style.width = spr.w * scale + 'px';
    el.style.height = spr.h * scale + 'px';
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
    const spr = this.scene.sprite(sample);
    const [gx, gy] = this.ghostCenterScreen();
    const left = gx - spr.cx * d.scale;
    const top = gy - spr.cy * d.scale;
    d.el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    const r = this.canvas.getBoundingClientRect();
    const [wx, wy] = this.screenToWorld(gx - r.left, gy - r.top);
    const t = this.dropTarget(d.kind, wx, wy);
    if (t !== d.target) {
      d.target = t;
      d.el.classList.toggle('snap', !!t);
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
      if (now - t0 > DROP_MS) this.anims.delete(id);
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
    const pulsing = (this.selected && this.hooks.guides()) || this.hint || this.drag?.active;
    const glintTick = this.scene.water.length > 0 && now - this.lastGlint > 120;
    if (pulsing || glintTick) this.dirty = true;
    if (glintTick) this.lastGlint = now;
    if (this.hint && now > this.hint.until) {
      this.hint = null;
      this.dirty = true;
    }
    if (!this.dirty && !this.cacheDirty) return;
    if (this.cacheDirty) this.drawCache(now);
    this.draw(now);
    this.dirty = false;
  }

  private drawCache(now: number) {
    const g = this.cg;
    const b = this.scene.bounds;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, b.w, b.h);
    g.setTransform(1, 0, 0, 1, -b.x, -b.y);
    this.scene.draw(g, { placed: this.placed, available: this.available, ghosts: this.hooks.guides() && !this.view, anims: this.anims, now });
    this.cacheDirty = false;
  }

  private draw(now: number) {
    const g = this.g;
    const k = this.s * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.imageSmoothingEnabled = false;
    const ox = Math.round(this.tx * this.dpr);
    const oy = Math.round(this.ty * this.dpr);
    g.setTransform(k, 0, 0, k, ox, oy);
    g.drawImage(this.cache, 0, 0);
    const b = this.scene.bounds;
    g.translate(-b.x, -b.y);
    // water glints
    if (this.scene.water.length) {
      const tt = Math.floor(now / 120);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [x, y] of this.scene.water) {
        const h = hash2(x, y, tt >> 3);
        if (h > 0.35) continue;
        const ph = (tt % 8) / 8;
        if (ph > 0.6) continue;
        const sx = (x - y) * 16 + (hash2(x, y, 3 + (tt >> 3)) - 0.5) * 16;
        const sy = (x + y) * 8 + 8 - 2 + (hash2(y, x, 5 + (tt >> 3)) - 0.5) * 6;
        g.fillRect(Math.round(sx), Math.round(sy), ph < 0.3 ? 2 : 3, 1);
      }
    }
    // target highlights
    const pulse = 0.55 + 0.45 * Math.sin(now / 180);
    if (this.hooks.guides() && this.selected && !this.drag?.target) {
      g.globalAlpha = 0.35 + pulse * 0.5;
      for (const p of this.slotsOf(this.selected)) {
        const gl = this.scene.glow(p);
        const [x, y] = this.scene.origin(p);
        g.drawImage(gl.canvas, x - gl.pad, y - gl.pad);
      }
      g.globalAlpha = 1;
    }
    if (this.drag?.target) {
      const p = this.drag.target;
      const gl = this.scene.glow(p);
      const [x, y] = this.scene.origin(p);
      g.globalAlpha = 0.8 + pulse * 0.2;
      g.drawImage(gl.canvas, x - gl.pad, y - gl.pad);
      g.globalAlpha = 0.45;
      g.drawImage(this.scene.sprite(p).canvas, x, y);
      g.globalAlpha = 1;
    }
    if (this.hint) {
      const p = this.scene.byId.get(this.hint.id)!;
      const gl = this.scene.glow(p);
      const [x, y] = this.scene.origin(p);
      g.globalAlpha = 0.6 + pulse * 0.4;
      g.drawImage(gl.canvas, x - gl.pad, y - gl.pad);
      g.globalAlpha = 1;
      // bouncing arrow
      const [cx] = this.scene.center(p);
      const ay = y - 10 - Math.abs(Math.sin(now / 160)) * 6;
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
    return this.cache;
  }
}

function dist2([x, y]: [number, number], wx: number, wy: number) {
  return (x - wx) ** 2 + (y - wy) ** 2;
}

function drawArrow(g: CanvasRenderingContext2D, x: number, y: number) {
  const rows = [7, 5, 3, 1];
  g.fillStyle = '#3a2a10';
  g.fillRect(x - 2, y - 9, 5, 6);
  rows.forEach((w, i) => g.fillRect(x - Math.floor(w / 2) - 1, y - 3 + i, w + 2, 1));
  g.fillStyle = '#ffe14d';
  g.fillRect(x - 1, y - 8, 3, 5);
  rows.forEach((w, i) => g.fillRect(x - Math.floor(w / 2), y - 3 + i, w, 1));
}
