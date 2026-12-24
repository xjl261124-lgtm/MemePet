import { useEffect } from 'react';
import type { T } from './App';

const PRIVACY_URL = 'https://xjl261124-lgtm.github.io/app-privacy/MemePet';

export function AboutModal({ t, onClose }: { t: T; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal>
        <div className="modal-badge">🐾</div>
        <h2>{t('about_title')}</h2>
        <p className="muted">{t('about_body')}</p>
        <div className="modal-links">
          <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
            {t('about_privacy')} ↗
          </a>
          <a href={`${PRIVACY_URL}#third-party`} target="_blank" rel="noreferrer">
            {t('about_license')} ↗
          </a>
        </div>
        <button className="btn btn-primary" onClick={onClose}>
          {t('about_ok')}
        </button>
      </div>
    </div>
  );
}
