/**
 * The 3D game: the level as a real 3D diorama you can spin, tilt and zoom.
 * Each stage shows a few things to build as dark shapes; their chunks sit in
 * the tray and are dragged onto the shape they belong to.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { LevelDef } from '../game/types';
import type { ControllerHooks } from '../game/controller';
import { clipsOf, instance, loadModels } from './models';
import { buildGround, buildObjects, GHOST, type Object3D, type Piece3D } from './world3d';

const STAGE_OBJS = 3;
const STAGE_PIECES = 22;
const LIFT = 70; // px the dragged piece floats above the finger
const DROP_MS = 420;
const POP_MS = 600;

interface Drag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  el?: HTMLImageElement;
  itemEl: HTMLElement;
  target: Piece3D | null;
}

interface Walker {
  o: Object3D;
  root: THREE.Object3D;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walk?: THREE.AnimationAction;
  idle?: THREE.AnimationAction;
  t0: number;
  moving?: boolean;
}

function mix(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const easeOutBack = (t: number) => 1 + 2.9 * Math.pow(t - 1, 3) + 1.9 * Math.pow(t - 1, 2);

export class Game3D {
  objects: Object3D[] = [];
  pieces: Piece3D[] = [];
  placed = new Set<string>();
  history: string[] = [];
  stage = new Set<string>();
  /** tray contents (piece ids), in tray order */
  inventory: string[] = [];
  complete = false;
  ready = false;
  phase = 1;
  objectsDone = 0;
  total = 0;
  error = '';
  /** share of the loading done, 0–1 */
  loaded = 0;
  /** how long loading took (ms since the start), by step */
  timings: Record<string, number> = {};

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private sun: THREE.DirectionalLight;
  private byId = new Map<string, Piece3D>();
  private anims = new Map<string, number>(); // piece id or 'o<index>' → start
  private drag: Drag | null = null;
  private dirty = true;
  private raf = 0;
  private destroyed = false;
  private ro: ResizeObserver;
  private camAnim: { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; t0: number; dur: number } | null = null;
  private walkers = new Map<number, Walker>();
  private hint: { id: string; until: number } | null = null;
  private hintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthTest: false });
  private icons = new Map<string, string>();
  private iconR?: THREE.WebGLRenderer;
  private center = new THREE.Vector3();
  private radius = 8;
  private clock = new THREE.Clock();
  insets = { top: 80, bottom: 220 };

  constructor(
    readonly level: LevelDef,
    private container: HTMLElement,
    private hooks: ControllerHooks,
    private initial: string[],
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'game-canvas';
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9a, 1.6));
    this.sun = new THREE.DirectionalLight(0xffffff, 2.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.screenSpacePanning = false;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = 1.32;
    this.controls.rotateSpeed = 0.8;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.addEventListener('change', () => {
      this.clampTarget();
      this.dirty = true;
    });
    this.controls.addEventListener('start', () => (this.camAnim = null));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
    this.init().catch((e) => {
      this.error = String(e?.message ?? e);
      this.hooks.onChange();
    });
  }

  private async init() {
    const t0 = performance.now();
    const keys = this.level.pieces.flatMap((p) => p.imgs?.map((i) => i.key) ?? []);
    await loadModels(keys, (done, total) => {
      this.loaded = total ? (0.85 * done) / total : 0.85;
      this.hooks.onChange();
    });
    this.timings.models = Math.round(performance.now() - t0);
    if (this.destroyed) return;
    const { w, h } = this.level;
    this.scene.add(buildGround(this.level));
    // yield between heavy steps so the page stays responsive
    await new Promise((r) => setTimeout(r, 0));
    this.timings.ground = Math.round(performance.now() - t0);
    const { objects, fixed } = buildObjects(this.level);
    this.timings.objects = Math.round(performance.now() - t0);
    if (this.destroyed) return;
    this.scene.add(fixed);
    this.objects = objects;
    this.pieces = objects.flatMap((o) => o.pieces);
    for (const p of this.pieces) this.byId.set(p.id, p);
    this.total = this.pieces.length;
    for (const id of this.initial) if (this.byId.has(id) && !this.placed.has(id)) this.place(id, false);
    // sun and its shadow cover the whole map
    this.center.set(w / 2, 0, h / 2);
    this.radius = Math.hypot(w, h) / 2;
    const r = this.radius + 2;
    this.sun.position.set(this.center.x - 0.35 * 30, 30, this.center.z + 0.75 * 30);
    this.sun.target.position.copy(this.center);
    const sc = this.sun.shadow.camera;
    sc.left = -r;
    sc.right = r;
    sc.top = r;
    sc.bottom = -r;
    sc.near = 1;
    sc.far = 90;
    sc.updateProjectionMatrix();
    this.controls.minDistance = 3;
    this.controls.maxDistance = this.radius * 4.5;
    this.home(false);
    this.complete = this.placed.size === this.total;
    this.ready = true;
    this.timings.ready = Math.round(performance.now() - t0);
    this.loaded = 1;
    window.dispatchEvent(new Event('game3d-ready'));
    this.recompute(false);
    if (!this.complete) this.frameStage(false);
    this.hooks.onChange();
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.endDrag();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.iconR?.dispose();
  }

  // ------------------------------------------------------------- camera ----
  private resize() {
    const r = this.container.getBoundingClientRect();
    this.renderer.setSize(r.width, r.height, false);
    this.renderer.domElement.style.width = r.width + 'px';
    this.renderer.domElement.style.height = r.height + 'px';
    this.camera.aspect = r.width / Math.max(1, r.height);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  setInsets(top: number, bottom: number) {
    this.insets = { top, bottom };
    // keep the middle of the free area in the middle of the view
    const H = this.container.clientHeight || 1;
    const shift = (bottom - top) / 2;
    this.camera.setViewOffset(this.container.clientWidth || 1, H, 0, shift, this.container.clientWidth || 1, H);
    this.dirty = true;
  }

  private clampTarget() {
    const t = this.controls.target;
    const { w, h } = this.level;
    t.x = Math.max(-1, Math.min(w + 1, t.x));
    t.z = Math.max(-1, Math.min(h + 1, t.z));
    t.y = Math.max(-1, Math.min(4, t.y));
  }

  /** Camera position for looking at `target` from the current direction at `dist`. */
  private lookFrom(target: THREE.Vector3, dist: number, dir?: THREE.Vector3) {
    const d = dir ?? this.camera.position.clone().sub(this.controls.target).normalize();
    return target.clone().addScaledVector(d, dist);
  }

  private glide(target: THREE.Vector3, pos: THREE.Vector3, animate: boolean, dur = 800) {
    if (animate) this.camAnim = { from: [this.controls.target.clone(), this.camera.position.clone()], to: [target, pos], t0: performance.now(), dur };
    else {
      this.camAnim = null;
      this.controls.target.copy(target);
      this.camera.position.copy(pos);
      this.controls.update();
    }
    this.dirty = true;
  }

  /** Distance at which a ball of radius R fits in the free part of the view (between the bars). */
  private fitDist(R: number) {
    const H = this.container.clientHeight || 1;
    const free = Math.max(0.3, (H - this.insets.top - this.insets.bottom) / H);
    const t = Math.tan((this.camera.fov * Math.PI) / 360);
    const tt = Math.min(t * free, t * this.camera.aspect);
    return R / Math.sin(Math.atan(tt));
  }

  /** The whole diorama, from the classic corner view. */
  home(animate = true) {
    const dir = new THREE.Vector3(1, 1.05, 1).normalize();
    const dist = this.fitDist(this.radius * 1.1);
    this.glide(this.center.clone(), this.lookFrom(this.center, dist, dir), animate);
  }

  /** Swing over to the current stage's shapes. */
  frameStage(animate = true) {
    const ps = [...this.stage].map((id) => this.byId.get(id)!).filter(Boolean);
    if (!ps.length) return;
    const box = new THREE.Box3();
    for (const p of ps) box.union(p.box);
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const dist = Math.max(6, Math.min(this.fitDist(this.radius), this.fitDist(size * 0.5 + 0.8)));
    this.glide(c, this.lookFrom(c, dist), animate);
  }

  // -------------------------------------------------------------- stages ----
  private objDone(o: Object3D) {
    return o.pieces.every((p) => this.placed.has(p.id));
  }

  private defDone(defId: string) {
    const o = this.objects.find((x) => x.defIds.includes(defId));
    return !o || this.objDone(o);
  }

  private recompute(notify = true) {
    const left = this.pieces.filter((p) => !this.placed.has(p.id));
    const oldPhase = this.phase;
    this.phase = left.length ? Math.min(...left.map((p) => p.phase)) : this.phase;
    for (const id of [...this.stage]) if (this.placed.has(id)) this.stage.delete(id);
    let fresh = false;
    if (!this.stage.size && left.length) {
      this.buildStage();
      fresh = true;
    }
    this.inventory = [...this.stage].sort((a, b) => mix(a) - mix(b));
    this.objectsDone = this.objects.filter((o) => this.objDone(o)).length;
    this.syncVisibility();
    if (notify && fresh) {
      if (this.phase > oldPhase) {
        this.hooks.sound('phase');
        this.hooks.onToast('Finishing touches!');
      }
      this.frameStage(true);
    }
    if (notify) this.hooks.onChange();
  }

  private buildStage() {
    const open = this.objects.filter((o) => !this.objDone(o) && o.phase === this.phase && o.deps.every((d) => o.defIds.includes(d) || this.defDone(d)));
    const pool = open.length ? open : this.objects.filter((o) => !this.objDone(o));
    if (!pool.length) return;
    const rank = (o: Object3D) => o.center.x + o.center.z + mix(`${this.level.id}|${o.index}`) * 7;
    pool.sort((a, b) => rank(a) - rank(b));
    const pick = [pool[0]];
    let n = pool[0].pieces.length;
    const rest = pool.slice(1).sort((a, b) => mix(`${this.history.length}|${a.index}`) - mix(`${this.history.length}|${b.index}`));
    for (const o of rest) {
      if (pick.length >= STAGE_OBJS + 2 || (pick.length >= STAGE_OBJS && n >= 10)) break;
      if (n + o.pieces.length > Math.max(STAGE_PIECES, n + 6)) continue;
      pick.push(o);
      n += o.pieces.length;
    }
    this.stage = new Set(pick.flatMap((o) => o.pieces.filter((p) => !this.placed.has(p.id)).map((p) => p.id)));
  }

  /** Things in the current stage still to build. */
  stageThings() {
    return new Set([...this.stage].map((id) => this.byId.get(id)?.obj)).size;
  }

  private syncVisibility() {
    for (const p of this.pieces) {
      const shown = this.placed.has(p.id);
      const ghost = !shown && this.stage.has(p.id) && !this.complete;
      if (shown && !p.mesh.parent && !this.walkers.has(p.obj)) this.scene.add(p.mesh);
      if (!shown && p.mesh.parent) p.mesh.removeFromParent();
      if (ghost && !p.ghost.parent) this.scene.add(p.ghost);
      if (!ghost && p.ghost.parent) p.ghost.removeFromParent();
    }
    this.dirty = true;
  }

  progress() {
    return this.total ? this.placed.size / this.total : 0;
  }

  // -------------------------------------------------------------- placing ----
  private place(id: string, animate: boolean) {
    const p = this.byId.get(id)!;
    this.placed.add(id);
    this.history.push(id);
    if (animate) this.anims.set(id, performance.now());
    const o = this.objects[p.obj];
    if (this.objDone(o)) {
      this.setSolid(o, true);
      if (animate) this.anims.set('o' + o.index, performance.now() + DROP_MS * 0.7);
      if (o.live) this.startLive(o, animate ? DROP_MS + POP_MS : 0);
    }
  }

  /**
   * A finished object is closed, so it is drawn with its models' own
   * one-sided materials; while chunks are missing, their insides show.
   */
  private setSolid(o: Object3D, solid: boolean) {
    for (const p of o.pieces)
      for (const m of p.mesh.children as THREE.Mesh[]) {
        const mat = m.material as THREE.Material;
        m.userData.open ??= mat.userData.solid ? mat : undefined;
        if (!m.userData.open) continue;
        m.material = solid ? m.userData.open.userData.solid : m.userData.open;
      }
  }

  undo() {
    const id = this.history.pop();
    if (!id || this.complete) return;
    this.placed.delete(id);
    const p = this.byId.get(id)!;
    this.setSolid(this.objects[p.obj], false);
    this.stopLive(p.obj);
    this.stage.add(id);
    this.hooks.sound('undo');
    this.hooks.onPlace(this.history);
    this.recompute();
  }

  private drop(p: Piece3D) {
    this.place(p.id, true);
    this.hooks.sound('place');
    this.hooks.haptic('light');
    this.hooks.onPlace(this.history);
    if (this.hint?.id === p.id) this.hint = null;
    const o = this.objects[p.obj];
    if (this.objDone(o)) {
      setTimeout(() => {
        this.hooks.sound('phase');
        this.hooks.haptic('medium');
      }, DROP_MS * 0.7);
    }
    if (this.placed.size === this.total) {
      this.complete = true;
      setTimeout(() => {
        this.hooks.sound('complete');
        this.hooks.haptic('success');
        this.home(true);
        this.hooks.onComplete();
      }, DROP_MS + POP_MS);
    }
    this.recompute();
  }

  // ---------------------------------------------------------------- tray ----
  /** Picture of a chunk for the tray (rendered once, from the corner view). */
  icon(id: string): string {
    const hit = this.icons.get(id);
    if (hit) return hit;
    const p = this.byId.get(id);
    if (!p) return '';
    const S = 160;
    if (!this.iconR) {
      this.iconR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.iconR.setSize(S, S, false);
      this.iconR.outputColorSpace = THREE.SRGBColorSpace;
    }
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9a, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(-0.35, 1, 0.75);
    sc.add(sun);
    const g = p.mesh.clone();
    g.position.set(0, 0, 0);
    sc.add(g);
    const box = new THREE.Box3().setFromObject(g);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    const dir = new THREE.Vector3(1, 0.85, 1).normalize();
    cam.position.copy(sphere.center).addScaledVector(dir, sphere.radius * 4 + 1);
    cam.lookAt(sphere.center);
    cam.updateMatrixWorld(true);
    // fit the chunk's corners tightly
    const inv = cam.matrixWorldInverse;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const v = new THREE.Vector3(x, y, z).applyMatrix4(inv);
          x0 = Math.min(x0, v.x);
          x1 = Math.max(x1, v.x);
          y0 = Math.min(y0, v.y);
          y1 = Math.max(y1, v.y);
        }
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.08;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    cam.left = cx - half;
    cam.right = cx + half;
    cam.top = cy + half;
    cam.bottom = cy - half;
    cam.updateProjectionMatrix();
    this.iconR.setClearColor(0x000000, 0);
    this.iconR.render(sc, cam);
    const url = this.iconR.domElement.toDataURL('image/png');
    this.icons.set(id, url);
    return url;
  }

  trayDown(id: string, e: PointerEvent, itemEl: HTMLElement) {
    if (this.complete || this.drag) return;
    this.drag = { id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, itemEl, target: null };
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
      if (dy < -10 && Math.abs(dy) > Math.abs(dx) * 0.45) this.beginDrag();
      else return;
    }
    e.preventDefault();
    this.positionGhost();
  };

  private beginDrag() {
    const d = this.drag!;
    d.active = true;
    const el = document.createElement('img');
    el.src = this.icon(d.id);
    el.className = 'drag-ghost';
    const size = this.ghostSize(this.byId.get(d.id)!);
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    document.body.appendChild(el);
    d.el = el;
    d.itemEl.classList.add('dragging');
    this.hooks.sound('pick');
    this.hooks.haptic('light');
  }

  /** On-screen size of a chunk at its place, for the dragged picture. */
  private ghostSize(p: Piece3D) {
    const s = p.box.getBoundingSphere(new THREE.Sphere());
    const dist = this.camera.position.distanceTo(s.center);
    const H = this.container.clientHeight || 1;
    const px = (s.radius * 2 * H) / (2 * dist * Math.tan((this.camera.fov * Math.PI) / 360));
    return Math.max(56, Math.min(220, px * 1.1));
  }

  private positionGhost() {
    const d = this.drag!;
    if (!d.el) return;
    const size = parseFloat(d.el.style.width);
    const gx = d.x;
    const gy = d.y - LIFT;
    d.el.style.transform = `translate3d(${gx - size / 2}px, ${gy - size / 2}px, 0)`;
    const t = this.dropTarget(d.id, gx, gy);
    if (t !== d.target) {
      d.target = t;
      d.el.classList.toggle('snap', !!t);
      if (t) this.hooks.haptic('light');
    }
  }

  /** The chunk's own dark shape if the point is on it, or close to its middle. */
  private dropTarget(id: string, sx: number, sy: number): Piece3D | null {
    const p = this.byId.get(id);
    if (!p || this.placed.has(id) || !p.ghost.parent) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    if (ray.intersectObject(p.ghost, true).length) return p;
    // forgiving: near the middle of its shape on screen
    const c = p.center.clone().project(this.camera);
    const px = ((c.x + 1) / 2) * r.width + r.left;
    const py = ((1 - c.y) / 2) * r.height + r.top;
    const tol = Math.max(28, this.ghostSize(p) * 0.3);
    return Math.hypot(px - sx, py - sy) < tol ? p : null;
  }

  private onDragUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.active) {
      const t = d.target ?? this.dropTarget(d.id, d.x, d.y - LIFT);
      if (t) this.drop(t);
      else {
        this.hooks.sound('wrong');
        this.hooks.haptic('light');
      }
    }
    this.endDrag();
  };

  private onDragCancel = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) this.endDrag();
  };

  private endDrag() {
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragUp);
    window.removeEventListener('pointercancel', this.onDragCancel);
    this.drag?.el?.remove();
    this.drag?.itemEl.classList.remove('dragging');
    this.drag = null;
  }

  // ---------------------------------------------------------------- hint ----
  showHint() {
    const left = this.inventory.filter((id) => !this.placed.has(id));
    if (!left.length) return;
    const id = left[Math.floor(Math.random() * left.length)];
    const p = this.byId.get(id)!;
    this.hint = { id, until: performance.now() + 2600 };
    const dist = Math.max(6, Math.min(this.camera.position.distanceTo(this.controls.target), 14));
    this.glide(p.center.clone(), this.lookFrom(p.center, dist), true, 600);
    this.hooks.sound('tap');
    this.hooks.onChange();
  }

  /** Which piece the hint is pointing at (the tray scrolls to it). */
  hintId() {
    return this.hint?.id ?? null;
  }

  // ---------------------------------------------------------- people ----
  private startLive(o: Object3D, delay: number) {
    if (!o.live || this.walkers.has(o.index)) return;
    const root = instance(o.live.key, o.live.x, o.live.y, o.live.z, o.live.k);
    const model = root.children[0];
    root.traverse((m) => ((m as THREE.Mesh).isMesh ? (m.castShadow = true) : 0));
    const mixer = new THREE.AnimationMixer(model);
    const clips = clipsOf(o.live.key);
    const walkClip = clips.find((c) => c.name === 'walk');
    const idleClip = clips.find((c) => c.name === 'idle');
    const w: Walker = { o, root, model, mixer, t0: performance.now() + delay, walk: walkClip && mixer.clipAction(walkClip), idle: idleClip && mixer.clipAction(idleClip) };
    w.idle?.play();
    this.walkers.set(o.index, w);
    const swap = () => {
      if (this.walkers.get(o.index) !== w) return;
      for (const p of o.pieces) p.mesh.removeFromParent();
      this.scene.add(root);
      this.dirty = true;
    };
    if (delay) setTimeout(swap, delay);
    else swap();
  }

  private stopLive(index: number) {
    const w = this.walkers.get(index);
    if (!w) return;
    w.root.removeFromParent();
    w.mixer.stopAllAction();
    this.walkers.delete(index);
    this.syncVisibility();
  }

  private stepWalkers(now: number, dt: number) {
    for (const w of this.walkers.values()) {
      w.mixer.update(dt);
      const walk = w.o.walk;
      if (!walk || !w.walk || now < w.t0) continue;
      const v = 0.45;
      const pause = 1.6 + (w.o.index % 3) * 0.6;
      const L = walk.b - walk.a;
      const T = 2 * (pause + L / v);
      let t = ((now - w.t0) / 1000 + w.o.index * 2.7) % T;
      let d: number;
      let moving = true;
      let dirSign = 1;
      if (t < pause) {
        d = walk.a;
        moving = false;
      } else if ((t -= pause) < L / v) d = walk.a + t * v;
      else if ((t -= L / v) < pause) {
        d = walk.b;
        moving = false;
      } else {
        d = walk.b - (t - pause) * v;
        dirSign = -1;
      }
      const base = w.o.live!;
      w.root.position.x = base.x + (walk.axis === 'x' ? d : 0);
      w.root.position.z = base.y + (walk.axis === 'y' ? d : 0);
      if (moving) w.model.rotation.y = walk.axis === 'x' ? (dirSign > 0 ? Math.PI / 2 : -Math.PI / 2) : dirSign > 0 ? 0 : Math.PI;
      if (moving !== w.moving) {
        w.moving = moving;
        const [a, b] = moving ? [w.walk, w.idle] : [w.idle, w.walk];
        a?.reset().fadeIn(0.25).play();
        b?.fadeOut(0.25);
      }
    }
  }

  // -------------------------------------------------------------- render ----
  private loop(now: number) {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.camAnim) {
      const a = this.camAnim;
      const k = Math.min(1, (now - a.t0) / a.dur);
      const e = 1 - Math.pow(1 - k, 3);
      this.controls.target.lerpVectors(a.from[0], a.to[0], e);
      this.camera.position.lerpVectors(a.from[1], a.to[1], e);
      if (k >= 1) this.camAnim = null;
      this.dirty = true;
    }
    if (this.controls.update()) this.dirty = true;
    // drop-in and pop animations
    for (const [id, t0] of this.anims) {
      this.dirty = true;
      if (id[0] === 'o') {
        const o = this.objects[+id.slice(1)];
        const k = (now - t0) / POP_MS;
        const s = k < 0 ? 1 : k >= 1 ? 1 : 1 + 0.12 * Math.sin(k * Math.PI) * (1 - k);
        for (const p of o.pieces) {
          p.mesh.scale.setScalar(s);
          p.mesh.position.copy(p.center).sub(o.center).multiplyScalar(s).add(o.center);
        }
        if (k >= 1) this.anims.delete(id);
        continue;
      }
      const p = this.byId.get(id)!;
      const k = Math.min(1, (now - t0) / DROP_MS);
      p.mesh.position.copy(p.center);
      p.mesh.position.y += (1 - easeOutBack(k)) * 1.6;
      if (k >= 1) this.anims.delete(id);
    }
    if (this.walkers.size) {
      this.stepWalkers(now, dt);
      this.dirty = true;
    }
    // hint: the shape glows white for a moment
    if (this.hint) {
      const p = this.byId.get(this.hint.id);
      if (now > this.hint.until || !p || this.placed.has(p.id)) {
        p?.ghost.children.forEach((m) => ((m as THREE.Mesh).material = GHOST));
        this.hint = null;
      } else {
        this.hintMat.opacity = 0.35 + 0.45 * Math.abs(Math.sin(now / 220));
        p.ghost.children.forEach((m) => ((m as THREE.Mesh).material = this.hintMat));
      }
      this.dirty = true;
    }
    if (this.drag?.active) this.positionGhost();
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }
}
