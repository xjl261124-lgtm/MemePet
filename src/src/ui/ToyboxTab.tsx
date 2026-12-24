import { useState } from 'react';
import { busPost } from '../core/bus';
import type { I18nKey } from '../core/i18n';
import type { T } from './App';

interface ToyDef {
  id: string;
  icon: string;
  titleKey: I18nKey;
  descKey: I18nKey;
  toggle: boolean;
}

const TOYS: ToyDef[] = [
  { id: 'bouncy_ball', icon: '🏀', titleKey: 'toy_bouncy_ball', descKey: 'toy_bouncy_ball_desc', toggle: true },
  { id: 'laser_dot', icon: '🔴', titleKey: 'toy_laser_dot', descKey: 'toy_laser_dot_desc', toggle: true },
  { id: 'earthquake', icon: '🌋', titleKey: 'toy_earthquake', descKey: 'toy_earthquake_desc', toggle: false },
  { id: 'recall_all', icon: '🪄', titleKey: 'toy_recall_all', descKey: 'toy_recall_all_desc', toggle: false },
];

export function ToyboxTab({ t }: { t: T }) {
  const [active, setActive] = useState<Record<string, boolean>>({});

  function play(toy: ToyDef) {
    busPost({ type: 'toy', id: toy.id, action: 'trigger' });
    if (toy.toggle) setActive((a) => ({ ...a, [toy.id]: !a[toy.id] }));
  }

  function stopAll() {
    for (const id of ['bouncy_ball', 'laser_dot']) {
      if (active[id]) busPost({ type: 'toy', id, action: 'off' });
    }
    setActive({});
    busPost({ type: 'cmd', name: 'show-all' });
  }

  const anyActive = Object.values(active).some(Boolean);

  return (
    <div className="stack">
      <section className="card">
        <div className="row between">
          <div>
            <h2>{t('toybox_title')}</h2>
            <p className="muted">{t('toybox_hint')}</p>
          </div>
          <button className="btn btn-danger" disabled={!anyActive} onClick={stopAll}>
            ⏹ {t('toy_stop')}
          </button>
        </div>

        <div className="toy-grid">
          {TOYS.map((toy) => (
            <button
              key={toy.id}
              className={`toy-card ${active[toy.id] ? 'toy-card-on' : ''}`}
              onClick={() => play(toy)}
              aria-pressed={!!active[toy.id]}
            >
              <div className="toy-icon">{toy.icon}</div>
              <div className="toy-title">{t(toy.titleKey)}</div>
              <div className="toy-desc">{t(toy.descKey)}</div>
              {toy.toggle && (
                <div className="toy-badge">{active[toy.id] ? `● ${t('toy_active')}` : t('common_off')}</div>
              )}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
