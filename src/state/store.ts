import { useSyncExternalStore } from 'react';
import { freshSave, writeSave, type SaveData, type Settings } from './save';
import { LEVELS, levelIndex } from '../game/levels';

export type Screen = { name: 'menu' } | { name: 'worlds' } | { name: 'levels'; world: string } | { name: 'game'; level: string; view?: boolean; fresh?: boolean };

interface State {
  save: SaveData;
  screen: Screen;
  settingsOpen: boolean;
  loaded: boolean;
}

let state: State = { save: freshSave(), screen: { name: 'menu' }, settingsOpen: false, loaded: false };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getState() {
  return state;
}

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state),
  );
}

let saveTimer: number | undefined;
export function updateSave(fn: (s: SaveData) => SaveData | void, immediate = false) {
  const draft: SaveData = JSON.parse(JSON.stringify(state.save));
  const next = fn(draft) ?? draft;
  state = { ...state, save: next };
  emit();
  window.clearTimeout(saveTimer);
  if (immediate) void writeSave(next);
  else saveTimer = window.setTimeout(() => void writeSave(state.save), 400);
}

export function flushSave() {
  window.clearTimeout(saveTimer);
  void writeSave(state.save);
}

export function setSettings(patch: Partial<Settings>) {
  updateSave((s) => {
    s.settings = { ...s.settings, ...patch };
  });
}

export function go(screen: Screen) {
  state = { ...state, screen };
  emit();
}

// ---- progression ------------------------------------------------------------
export function isCompleted(s: SaveData, id: string) {
  return !!s.completed[id];
}

export function isUnlocked(s: SaveData, id: string) {
  if (s.settings.freePlay) return true;
  const i = levelIndex(id);
  if (i <= 0) return true;
  return isCompleted(s, LEVELS[i - 1].id) || isCompleted(s, id);
}

export function isWorldUnlocked(s: SaveData, worldId: string) {
  const first = LEVELS.find((l) => l.world === worldId);
  return first ? isUnlocked(s, first.id) : false;
}

/** The level a "Continue" button should open. */
export function nextLevelToPlay(s: SaveData): string {
  if (s.current && isUnlocked(s, s.current) && !isCompleted(s, s.current)) return s.current;
  const firstOpen = LEVELS.find((l) => isUnlocked(s, l.id) && !isCompleted(s, l.id));
  return firstOpen ? firstOpen.id : LEVELS[LEVELS.length - 1].id;
}
