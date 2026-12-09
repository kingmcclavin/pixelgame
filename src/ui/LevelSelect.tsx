import { useState } from 'react';
import { LEVELS, WORLDS, getLevel, levelsOfWorld } from '../game/levels';
import { go, isCompleted, isUnlocked, useStore } from '../state/store';
import { sfx } from '../audio/audio';
import { Thumb } from './Thumb';
import { IconBack } from './icons';

export function LevelSelect({ world }: { world: string }) {
  const save = useStore((s) => s.save);
  const w = WORLDS.find((x) => x.id === world)!;
  const levels = levelsOfWorld(world);
  const [choice, setChoice] = useState<string | null>(null);
  return (
    <div className="screen" style={{ background: `linear-gradient(${w.sky[0]}, ${w.sky[1]})` }}>
      <div className="header">
        <button
          className="icon-btn"
          aria-label="Back"
          onClick={() => {
            sfx.tap();
            go({ name: 'worlds' });
          }}
        >
          <IconBack />
        </button>
        <div style={{ flex: 1 }}>
          <h2>
            {w.icon} {w.name}
          </h2>
          <div className="sub">{w.tagline}</div>
        </div>
      </div>
      <div className="scroll">
        <div className="level-grid">
          {levels.map((l) => {
            const n = LEVELS.indexOf(l) + 1;
            const done = isCompleted(save, l.id);
            const open = isUnlocked(save, l.id);
            const prog = save.progress[l.id] ?? [];
            const total = getLevel(l.id).pieces.length;
            return (
              <button
                key={l.id}
                className={'level-card' + (open ? '' : ' locked')}
                onClick={() => {
                  sfx.tap();
                  if (!open) return;
                  if (done) setChoice(l.id);
                  else go({ name: 'game', level: l.id });
                }}
              >
                <div className="art">
                  <Thumb level={l.id} placed={done ? 'all' : prog} maxW={160} maxH={120} />
                </div>
                {done && <div className="corner">✓</div>}
                {!open && <div className="corner lock">🔒</div>}
                <div className="meta">
                  <div className="num">LEVEL {n}</div>
                  <div className="name">{l.name}</div>
                  <div className="state">
                    {done ? (
                      <>🖼️ Completed</>
                    ) : prog.length ? (
                      <div style={{ flex: 1 }}>
                        <div className="bar">
                          <div style={{ width: `${(prog.length / total) * 100}%` }} />
                        </div>
                      </div>
                    ) : open ? (
                      <>🧩 {total} pieces</>
                    ) : (
                      <>Locked</>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {choice && (
        <div className="overlay" onClick={() => setChoice(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{getLevel(choice).name}</h2>
            <p className="lead">You finished this diorama. Admire it or build it again from scratch.</p>
            <div className="actions">
              <button
                className="btn light"
                onClick={() => {
                  sfx.tap();
                  go({ name: 'game', level: choice, view: true });
                }}
              >
                👀 View
              </button>
              <button
                className="btn green"
                onClick={() => {
                  sfx.tap();
                  go({ name: 'game', level: choice, fresh: true });
                }}
              >
                🔨 Rebuild
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
