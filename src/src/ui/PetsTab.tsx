import { useMemo } from 'react';
import type { AppState, Personality } from '../core/types';
import { addPet, removePet, updatePet, updateSettings } from '../core/state';
import { BUILTIN_SPRITES } from '../pet/sprites';
import { listLibrary, customSpriteId, libraryIdFromSprite } from '../importer/library';
import type { T } from './App';

const MAX_PETS = 12;
const PERSONALITIES: Personality[] = ['troublemaker', 'lazy', 'clingy'];
const AERIALS: { id: string | null; icon: string }[] = [
  { id: null, icon: '🎲' },
  { id: 'parachute', icon: '🪂' },
  { id: 'balloon', icon: '🎈' },
  { id: 'propeller', icon: '🌀' },
  { id: 'super_bounce', icon: '🏀' },
  { id: 'glass_splat', icon: '🪟' },
];

export function PetsTab({ t, state, toast }: { t: T; state: AppState; toast: (m: string) => void }) {
  const library = useMemo(() => listLibrary(), [state.pets.length]);

  const thumb = (spriteId: string) => {
    const builtin = BUILTIN_SPRITES.find((s) => s.id === spriteId);
    if (builtin) return builtin.frames.idle;
    const libId = libraryIdFromSprite(spriteId);
    const item = library.find((x) => x.id === libId);
    return item?.dataUrl;
  };

  const add = (spriteId: string, name: string) => {
    if (state.pets.length >= MAX_PETS) return;
    addPet({ name, spriteId, personality: 'troublemaker', lines: [], visible: true, lockedAerial: null });
    toast(t('toast_saved'));
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="row between">
          <div>
            <h2>{t('pets_title')}</h2>
            <p className="muted">{t('pets_hint')}</p>
          </div>
          <div className="size-control">
            <label htmlFor="global-scale">
              {t('pets_size')} <b>{state.settings.scale.toFixed(2)}{t('scale_suffix')}</b>
            </label>
            <input
              id="global-scale"
              type="range"
              min={0.6}
              max={1.8}
              step={0.05}
              value={state.settings.scale}
              onChange={(e) => updateSettings({ scale: Number(e.target.value) })}
            />
          </div>
        </div>

        {state.pets.length === 0 && <p className="empty">{t('pets_empty')}</p>}

        <div className="pet-grid">
          {state.pets.map((pet) => (
            <div key={pet.id} className={`pet-card ${pet.visible ? '' : 'pet-card-off'}`}>
              <div className="pet-card-head">
                <div className="thumb">
                  {thumb(pet.spriteId) ? <img src={thumb(pet.spriteId)} alt={pet.name} draggable={false} /> : <span>🐾</span>}
                </div>
                <input
                  className="input"
                  value={pet.name}
                  onChange={(e) => updatePet(pet.id, { name: e.target.value })}
                  aria-label="name"
                />
                <button
                  className="btn btn-icon"
                  title={pet.visible ? t('pets_hide') : t('pets_show')}
                  onClick={() => updatePet(pet.id, { visible: !pet.visible })}
                >
                  {pet.visible ? '👁' : '🙈'}
                </button>
                <button className="btn btn-icon btn-danger" title={t('pets_remove')} onClick={() => removePet(pet.id)}>
                  ✕
                </button>
              </div>

              <div className="label">{t('pets_personality')}</div>
              <div className="seg">
                {PERSONALITIES.map((p) => (
                  <button
                    key={p}
                    className={`seg-btn ${pet.personality === p ? 'seg-active' : ''}`}
                    title={t(`personality_${p}_desc` as never)}
                    onClick={() => updatePet(pet.id, { personality: p })}
                  >
                    {t(`personality_${p}` as never)}
                  </button>
                ))}
              </div>

              <div className="seg seg-emoji" title="Aerial">
                {AERIALS.map((a) => (
                  <button
                    key={a.id ?? 'random'}
                    className={`seg-btn ${(pet.lockedAerial ?? null) === a.id ? 'seg-active' : ''}`}
                    title={a.id ?? 'random'}
                    onClick={() => updatePet(pet.id, { lockedAerial: a.id })}
                  >
                    {a.icon}
                  </button>
                ))}
              </div>

              <div className="label">{t('pets_lines')}</div>
              <textarea
                className="input textarea"
                rows={2}
                placeholder={t('pets_lines_ph')}
                value={pet.lines.join('\n')}
                onChange={(e) =>
                  updatePet(pet.id, {
                    lines: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 20),
                  })
                }
              />
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>{t('common_add')}</h2>
        <div className="sprite-picker">
          {BUILTIN_SPRITES.map((s) => (
            <button key={s.id} className="sprite-chip" title={s.credit ?? s.name} onClick={() => add(s.id, s.name)}>
              <img src={s.frames.idle} alt={s.name} draggable={false} />
              <span>{s.name}</span>
            </button>
          ))}
          {library.map((item) => (
            <button key={item.id} className="sprite-chip" onClick={() => add(customSpriteId(item.id), item.name)}>
              <img src={item.dataUrl} alt={item.name} draggable={false} />
              <span>{item.name}</span>
            </button>
          ))}
        </div>
        <p className="muted">{t('pets_size_hint')}</p>
      </section>
    </div>
  );
}
