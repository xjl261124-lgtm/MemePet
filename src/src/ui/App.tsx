import { useEffect, useState } from 'react';
import { translator, type I18nKey } from '../core/i18n';
import { getState, subscribeState, updateSettings } from '../core/state';
import { call, on } from '../core/tauri';
import { PetsTab } from './PetsTab';
import { WorkshopTab } from './WorkshopTab';
import { ToyboxTab } from './ToyboxTab';
import { HookTab } from './HookTab';
import { SettingsTab } from './SettingsTab';
import { AboutModal } from './AboutModal';

export type Tab = 'pets' | 'workshop' | 'toybox' | 'hook' | 'settings';
export type T = (k: I18nKey) => string;

const TABS: { id: Tab; key: I18nKey; icon: string }[] = [
  { id: 'pets', key: 'tab_pets', icon: '🐾' },
  { id: 'workshop', key: 'tab_workshop', icon: '🎨' },
  { id: 'toybox', key: 'tab_toybox', icon: '🧸' },
  { id: 'hook', key: 'tab_hook', icon: '🤖' },
  { id: 'settings', key: 'tab_settings', icon: '⚙️' },
];

export default function App() {
  const [state, setState] = useState(getState());
  const [tab, setTab] = useState<Tab>('pets');
  const [toast, setToast] = useState('');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [bossHidden, setBossHidden] = useState(getState().settings.bossHidden);
  const [incoming, setIncoming] = useState<{ blob: Blob; url: string } | null>(null);

  const t: T = translator(state.settings.lang);

  useEffect(() => subscribeState((s) => setState(s)), []);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const mode = state.settings.theme;
      const dark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.dataset.theme = dark ? 'dark' : 'light';
      call('set_titlebar_theme', { theme: mode });
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.settings.theme]);

  useEffect(() => {
    on<boolean>('boss-hidden', (hidden) => {
      setBossHidden(hidden);
      updateSettings({ bossHidden: hidden });
    });
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('image/')) showInWorkshop(file);
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.startsWith('image/')) {
          const file = it.getAsFile();
          if (file) showInWorkshop(file);
          break;
        }
      }
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    window.addEventListener('drop', onDrop);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('paste', onPaste);
    };
  }, []);

  function showInWorkshop(file: Blob) {
    const url = URL.createObjectURL(file);
    setIncoming({ blob: file, url });
    setTab('workshop');
  }

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2000);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <div className="brand-badge" aria-hidden>
            <span>🐾</span>
          </div>
          <div>
            <h1>{t('appName')}</h1>
            <p>{t('tagline')}</p>
          </div>
        </div>
        <div className="header-actions">
          {bossHidden && (
            <button className="btn btn-warn" onClick={() => call('set_boss_hidden', { hidden: false })}>
              👁 {t('boss_show')}
            </button>
          )}
          <button className="btn" onClick={() => setAboutOpen(true)}>
            ♥ {t('common_about')}
          </button>
        </div>
      </header>

      {bossHidden && <div className="banner">{t('boss_hidden_banner')}</div>}

      <nav className="tabs" role="tablist">
        {TABS.map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={tab === x.id}
            className={`tab ${tab === x.id ? 'tab-active' : ''}`}
            onClick={() => setTab(x.id)}
          >
            <span className="tab-icon">{x.icon}</span>
            {t(x.key)}
          </button>
        ))}
      </nav>

      <main className="content">
        {tab === 'pets' && <PetsTab t={t} state={state} toast={showToast} />}
        {tab === 'workshop' && <WorkshopTab t={t} state={state} toast={showToast} incoming={incoming} clearIncoming={() => setIncoming(null)} />}
        {tab === 'toybox' && <ToyboxTab t={t} />}
        {tab === 'hook' && <HookTab t={t} />}
        {tab === 'settings' && (
          <SettingsTab t={t} state={state} toast={showToast} onAbout={() => setAboutOpen(true)} onBossHide={() => call('set_boss_hidden', { hidden: true })} />
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
      {aboutOpen && <AboutModal t={t} onClose={() => setAboutOpen(false)} />}
    </div>
  );
}
