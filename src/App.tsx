import { useEffect } from 'react';
import { setState, useStore, flushSave } from './state/store';
import { loadSave, requestPersistence } from './state/save';
import { playMusic, setAudioSettings, unlockAudio } from './audio/audio';
import { MainMenu } from './ui/MainMenu';
import { WorldSelect } from './ui/WorldSelect';
import { LevelSelect } from './ui/LevelSelect';
import { GameScreen } from './ui/GameScreen';
import { SettingsModal } from './ui/SettingsModal';
import { WORLDS } from './game/levels';

export function App() {
  const loaded = useStore((s) => s.loaded);
  const screen = useStore((s) => s.screen);
  const settings = useStore((s) => s.save.settings);

  useEffect(() => {
    void loadSave().then((save) => {
      setState({ save, loaded: true });
      setAudioSettings(save.settings);
    });
    requestPersistence();
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('touchend', unlock, true);
    const hide = () => {
      if (document.hidden) flushSave();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flushSave);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchend', unlock, true);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', flushSave);
    };
  }, []);

  useEffect(() => setAudioSettings(settings), [settings]);

  useEffect(() => {
    if (screen.name === 'menu' || screen.name === 'worlds') playMusic(0);
    else if (screen.name === 'levels') playMusic(WORLDS.find((w) => w.id === screen.world)?.music ?? 0);
  }, [screen]);

  if (!loaded) {
    return (
      <div className="splash">
        <div className="spinner" />
      </div>
    );
  }

  const key = JSON.stringify(screen);
  return (
    <div className="app">
      {screen.name === 'menu' && <MainMenu key={key} />}
      {screen.name === 'worlds' && <WorldSelect key={key} />}
      {screen.name === 'levels' && <LevelSelect key={key} world={screen.world} />}
      {screen.name === 'game' && <GameScreen key={gameKey(screen)} levelId={screen.level} view={screen.view} fresh={screen.fresh} />}
      <SettingsModal />
      <div className="rotate-hint">Turn your phone upright to keep building 📱</div>
    </div>
  );
}

let gk = 0;
const gameKeys = new WeakMap<object, string>();
function gameKey(screen: object) {
  let k = gameKeys.get(screen);
  if (!k) {
    k = 'g' + gk++;
    gameKeys.set(screen, k);
  }
  return k;
}
