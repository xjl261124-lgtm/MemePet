import { useEffect, useRef, useState } from 'react';
import type { AppState } from '../core/types';
import { addPet, updateSettings } from '../core/state';
import { processImageBlob, type ProcessedImage } from '../importer/pipeline';
import { listLibrary, removeLibraryItem, saveLibraryItem, customSpriteId } from '../importer/library';
import type { LibraryItem } from '../core/types';
import { invalidateSprites } from '../pet/sprites';
import type { T } from './App';

interface RawInput {
  blob: Blob;
  url: string;
}

export function WorkshopTab({
  t,
  state,
  toast,
  incoming,
  clearIncoming,
}: {
  t: T;
  state: AppState;
  toast: (m: string) => void;
  incoming: RawInput | null;
  clearIncoming: () => void;
}) {
  const [raw, setRaw] = useState<RawInput | null>(null);
  const [processed, setProcessed] = useState<ProcessedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const [name, setName] = useState('');
  const [lib, setLib] = useState<LibraryItem[]>(() => listLibrary());
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const rawUrlRef = useRef<string | null>(null);

  const tol = state.settings.tolerance;
  const removeBg = state.settings.autoRemoveBg;

  function accept(blob: Blob, url?: string) {
    if (rawUrlRef.current) URL.revokeObjectURL(rawUrlRef.current);
    const nextUrl = url ?? URL.createObjectURL(blob);
    rawUrlRef.current = nextUrl;
    setRaw({ blob, url: nextUrl });
    const fname = (blob as File).name?.replace(/\.[^.]+$/, '') ?? '';
    setName(fname || 'Mascot');
  }

  useEffect(() => {
    if (incoming) {
      accept(incoming.blob, incoming.url);
      rawUrlRef.current = null;
      clearIncoming();
    }
  }, [incoming]);

  useEffect(() => {
    if (!raw) {
      setProcessed(null);
      return;
    }
    let cancelled = false;
    setBusy(true);
    processImageBlob(raw.blob, { removeBg, tolerance: tol })
      .then((p) => {
        if (!cancelled) setProcessed(p);
      })
      .catch(() => {
        if (!cancelled) {
          setProcessed(null);
          toast(t('workshop_need_image'));
        }
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [raw, tol, removeBg]);

  function onFile(f: File | null | undefined) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      toast(t('workshop_need_image'));
      return;
    }
    accept(f);
  }

  function saveToLibrary(addToDesktop: boolean) {
    if (!processed) return;
    const id = `lib-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
    const item: LibraryItem = {
      id,
      name: name.trim() || 'Mascot',
      dataUrl: processed.dataUrl,
      naturalW: processed.naturalW,
      naturalH: processed.naturalH,
      isGif: processed.isGif,
      frames: processed.frames,
    };
    setLib(saveLibraryItem(item));
    invalidateSprites();
    if (addToDesktop) {
      addPet({ name: item.name, spriteId: customSpriteId(id), personality: 'troublemaker', lines: [], visible: true, lockedAerial: null });
    }
    toast(t('workshop_saved'));
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>{t('workshop_title')}</h2>
        <p className="muted">{t('workshop_hint')}</p>

        <div
          className={`dropzone ${dragOver ? 'dropzone-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            onFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileRef.current?.click()}
        >
          <div className="dropzone-icon">🖼</div>
          <div className="dropzone-text">{t('workshop_drop')}</div>
          <div className="dropzone-sub">
            <button
              className="btn btn-sm btn-primary"
              onClick={(e) => {
                e.stopPropagation();
                fileRef.current?.click();
              }}
            >
              {t('workshop_choose')}
            </button>
            <span>{t('workshop_paste')}</span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/webp,image/gif,image/jpeg,image/bmp"
            hidden
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <div className="controls-row">
          <label className="check">
            <input type="checkbox" checked={removeBg} onChange={(e) => updateSettings({ autoRemoveBg: e.target.checked })} />
            {t('workshop_remove_bg')}
          </label>
          <div className="size-control">
            <label htmlFor="tol">
              {t('workshop_tolerance')} <b>{tol}</b>
            </label>
            <input
              id="tol"
              type="range"
              min={5}
              max={80}
              step={1}
              value={tol}
              onChange={(e) => updateSettings({ tolerance: Number(e.target.value) })}
            />
          </div>
          <button className="btn" disabled={!processed} onClick={() => setCompare((v) => !v)}>
            {compare ? t('workshop_cutout') : t('workshop_compare')}
          </button>
        </div>
        <p className="muted small">{t('workshop_tolerance_hint')}</p>
      </section>

      {(raw || processed) && (
        <section className="card">
          <div className="preview-row">
            {compare && raw && (
              <div className="preview-pane">
                <div className="label">{t('workshop_original')}</div>
                <div className="checker">
                  <img src={raw.url} alt="original" />
                </div>
              </div>
            )}
            <div className="preview-pane">
              <div className="label">{compare ? t('workshop_cutout') : t('workshop_compare')}</div>
              <div className="checker">
                {processed ? <img src={processed.dataUrl} alt="cutout" /> : <span className="muted">…</span>}
              </div>
              {processed && (
                <div className="muted small">
                  {processed.croppedW}×{processed.croppedH} → {processed.isGif ? `${processed.frames}f GIF` : 'PNG'}
                  {processed.removed > 0 ? ` · -${processed.removed}px` : ''}
                </div>
              )}
            </div>
          </div>
          {processed?.isGif && <p className="muted small">{t('workshop_gif_hint')}</p>}

          <div className="save-row">
            <input className="input" value={name} placeholder={t('workshop_name_ph')} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary" disabled={!processed || busy} onClick={() => saveToLibrary(true)}>
              {t('common_save')}
            </button>
            <button className="btn" disabled={!processed || busy} onClick={() => saveToLibrary(false)}>
              {t('common_add')} 📚
            </button>
          </div>
        </section>
      )}

      <section className="card">
        <h2>{t('workshop_library')}</h2>
        {lib.length === 0 ? (
          <p className="empty">{t('workshop_library_empty')}</p>
        ) : (
          <div className="lib-grid">
            {lib.map((item) => (
              <div key={item.id} className="lib-item">
                <div className="checker checker-sm">
                  <img src={item.dataUrl} alt={item.name} />
                </div>
                <div className="lib-name">{item.name}</div>
                <div className="lib-actions">
                  <button
                    className="btn btn-sm"
                    onClick={() => {
                      addPet({ name: item.name, spriteId: customSpriteId(item.id), personality: 'troublemaker', lines: [], visible: true, lockedAerial: null });
                      toast(t('toast_saved'));
                    }}
                  >
                    ＋
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      setLib(removeLibraryItem(item.id));
                      invalidateSprites();
                      toast(t('toast_deleted'));
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
