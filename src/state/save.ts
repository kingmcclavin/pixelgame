/** Persistent save data stored in IndexedDB (with a localStorage fallback). */

export interface Settings {
  music: number; // 0..1
  sfx: number; // 0..1
  muted: boolean;
  haptics: boolean;
  freePlay: boolean; // unlock every level
}

export interface LevelRecord {
  completedAt: number;
  plays: number;
  bricks: number;
}

export interface SaveData {
  v: 1;
  completed: Record<string, LevelRecord>;
  /** In-progress levels: placed piece ids in placement order. */
  progress: Record<string, string[]>;
  current: string | null;
  bricks: number;
  settings: Settings;
  seenIntro: boolean;
  /** Piece layout the in-progress levels were saved with. */
  layout?: number;
}

/** Bump when pieces change shape: in-progress levels restart, finished ones stay. */
export const LAYOUT = 4;

export const DEFAULT_SETTINGS: Settings = {
  music: 0.55,
  sfx: 0.8,
  muted: false,
  haptics: true,
  freePlay: false,
};

export function freshSave(): SaveData {
  return { v: 1, completed: {}, progress: {}, current: null, bricks: 0, settings: { ...DEFAULT_SETTINGS }, seenIntro: false, layout: LAYOUT };
}

const DB = 'tiny-dioramas';
const STORE = 'kv';
const KEY = 'save';
const LS_KEY = 'tiny-dioramas-save';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;
function db() {
  if (!dbPromise) dbPromise = openDb();
  return dbPromise;
}

function normalize(raw: unknown): SaveData {
  const base = freshSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  return {
    ...base,
    ...r,
    completed: r.completed ?? {},
    progress: r.layout === LAYOUT ? (r.progress ?? {}) : {},
    layout: LAYOUT,
    settings: { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) },
  };
}

export async function loadSave(): Promise<SaveData> {
  try {
    const d = await db();
    const value = await new Promise<unknown>((resolve, reject) => {
      const tx = d.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (value) return normalize(value);
  } catch {
    /* fall through to localStorage */
  }
  try {
    const s = localStorage.getItem(LS_KEY);
    if (s) return normalize(JSON.parse(s));
  } catch {
    /* ignore */
  }
  return freshSave();
}

export async function writeSave(data: SaveData): Promise<void> {
  const copy = JSON.parse(JSON.stringify(data));
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(copy));
  } catch {
    /* quota or private mode */
  }
  try {
    const d = await db();
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(copy, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* localStorage copy already written */
  }
}

/** Ask the browser to keep our storage (helps on iOS home-screen apps). */
export function requestPersistence() {
  try {
    navigator.storage?.persist?.();
  } catch {
    /* ignore */
  }
}
