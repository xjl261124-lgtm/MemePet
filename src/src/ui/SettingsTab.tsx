import type { AppState, ThemeMode } from '../core/types';
import { LANGS, LANG_LABELS, type Lang } from '../core/i18n';
import { resetSettings, updateSettings } from '../core/state';
import type { T } from './App';

const THEMES: { id: ThemeMode; key: 'theme_auto' | 'theme_light' | 'theme_dark'; icon: string }[] = [
  { id: 'auto', key: 'theme_auto', icon: '🌗' },
  { id: 'light', key: 'theme_light', icon: '☀️' },
  { id: 'dark', key: 'theme_dark', icon: '🌙' },
];

export function SettingsTab({
  t,
  state,
  toast,
  onAbout,
  onBossHide,
}: {
  t: T;
  state: AppState;
  toast: (m: string) => void;
  onAbout: () => void;
  onBossHide: () => void;
}) {
  const s = state.settings;

  return (
    <div className="stack">
      <section className="card">
        <h2>{t('settings_title')}</h2>

        <div className="setting-row">
          <div className="setting-label">{t('settings_language')}</div>
          <select className="input select" value={s.lang} onChange={(e) => updateSettings({ lang: e.target.value as Lang })}>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANG_LABELS[l]}
              </option>
            ))}
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-label">{t('settings_theme')}</div>
          <div className="seg">
            {THEMES.map((th) => (
              <button key={th.id} className={`seg-btn ${s.theme === th.id ? 'seg-active' : ''}`} onClick={() => updateSettings({ theme: th.id })}>
                {th.icon} {t(th.key)}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">
            {t('settings_scale')} <b>{s.scale.toFixed(2)}{t('scale_suffix')}</b>
          </div>
          <input type="range" min={0.6} max={1.8} step={0.05} value={s.scale} onChange={(e) => updateSettings({ scale: Number(e.target.value) })} />
        </div>

        <div className="setting-row">
          <div className="setting-label">{t('settings_typing_avoid')}</div>
          <button className={`switch ${s.typingAvoid ? 'switch-on' : ''}`} aria-pressed={s.typingAvoid} onClick={() => updateSettings({ typingAvoid: !s.typingAvoid })}>
            <span className="switch-dot" />
          </button>
        </div>

        <div className="setting-row">
          <div className="setting-label">{t('settings_fullscreen_hide')}</div>
          <button className={`switch ${s.fullscreenHide ? 'switch-on' : ''}`} aria-pressed={s.fullscreenHide} onClick={() => updateSettings({ fullscreenHide: !s.fullscreenHide })}>
            <span className="switch-dot" />
          </button>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-label">{t('settings_boss_key')}</div>
            <div className="muted small">{t('settings_boss_hint')}</div>
          </div>
          <button className="btn" onClick={onBossHide}>
            🙈 {t('settings_boss_key')}
          </button>
        </div>
      </section>

      <section className="card">
        <div className="row between">
          <button className="btn" onClick={onAbout}>
            ♥ {t('settings_about')}
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              resetSettings();
              toast(t('common_done'));
            }}
          >
            ↺ {t('settings_reset_all')}
          </button>
        </div>
      </section>
    </div>
  );
}
