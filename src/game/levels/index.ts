import type { LevelDef, LevelEntry, WorldDef } from '../types';
import { WORLD1 } from './world1';
import { WORLD2 } from './world2';
import { WORLD3 } from './world3';
import { WORLD4 } from './world4';

export const WORLDS: WorldDef[] = [
  { id: 'countryside', name: 'Countryside', tagline: 'Rolling fields & cosy farms', color: '#6cbf4a', sky: ['#bfe8ff', '#e9f8e0'], music: 0, icon: '🌾' },
  { id: 'city', name: 'The City', tagline: 'Busy streets & tall towers', color: '#5b8de8', sky: ['#c8d8ff', '#f3e9ff'], music: 1, icon: '🏙️' },
  { id: 'recreation', name: 'Recreation', tagline: 'Race, play & have fun', color: '#ef7d45', sky: ['#ffe2c4', '#fff6dc'], music: 2, icon: '🎡' },
  { id: 'coastal', name: 'Coastal', tagline: 'Harbours, beaches & sea air', color: '#2fb3c9', sky: ['#aeeaff', '#e8fbff'], music: 3, icon: '⚓' },
];

export const LEVELS: LevelEntry[] = [...WORLD1, ...WORLD2, ...WORLD3, ...WORLD4];

const built = new Map<string, LevelDef>();

export function getLevel(id: string): LevelDef {
  let l = built.get(id);
  if (!l) {
    const e = LEVELS.find((x) => x.id === id);
    if (!e) throw new Error('No level ' + id);
    l = e.build();
    l.index = LEVELS.indexOf(e);
    built.set(id, l);
  }
  return l;
}

export function levelIndex(id: string) {
  return LEVELS.findIndex((l) => l.id === id);
}

export function worldOf(id: string): WorldDef {
  const e = LEVELS.find((l) => l.id === id)!;
  return WORLDS.find((w) => w.id === e.world)!;
}

export function levelsOfWorld(worldId: string) {
  return LEVELS.filter((l) => l.world === worldId);
}
