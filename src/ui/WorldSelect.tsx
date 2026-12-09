import { WORLDS, levelsOfWorld } from '../game/levels';
import { go, isCompleted, isWorldUnlocked, useStore } from '../state/store';
import { sfx } from '../audio/audio';
import { Thumb } from './Thumb';
import { IconBack } from './icons';

export function WorldSelect() {
  const save = useStore((s) => s.save);
  return (
    <div className="screen list-bg">
      <div className="header">
        <button
          className="icon-btn"
          aria-label="Back"
          onClick={() => {
            sfx.tap();
            go({ name: 'menu' });
          }}
        >
          <IconBack />
        </button>
        <h2>Worlds</h2>
      </div>
      <div className="scroll">
        {WORLDS.map((w, i) => {
          const levels = levelsOfWorld(w.id);
          const done = levels.filter((l) => isCompleted(save, l.id)).length;
          const unlocked = isWorldUnlocked(save, w.id);
          const showcase = levels.slice().reverse().find((l) => isCompleted(save, l.id));
          const prev = WORLDS[i - 1];
          return (
            <button
              key={w.id}
              className={'world-card' + (unlocked ? '' : ' locked')}
              onClick={() => {
                sfx.tap();
                go({ name: 'levels', world: w.id });
              }}
            >
              <div className="art" style={{ background: `linear-gradient(${w.sky[0]}, ${w.sky[1]})` }}>
                <Thumb level={showcase?.id ?? levels[0].id} placed={showcase ? 'all' : []} maxW={330} maxH={160} />
              </div>
              {!unlocked && prev && <div className="lock-note">🔒 Complete {prev.name} to unlock</div>}
              <div className="info">
                <div style={{ fontSize: 34 }}>{w.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3>{w.name}</h3>
                  <p>{w.tagline}</p>
                  <div className="bar" style={{ marginTop: 8 }}>
                    <div style={{ width: `${(done / levels.length) * 100}%` }} />
                  </div>
                </div>
                <div className="badge">
                  {done}/{levels.length}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
