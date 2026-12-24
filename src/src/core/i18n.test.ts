import { describe, expect, it } from 'vitest';
import { DICTS, LANGS, LANG_LABELS, detectLang, translator } from './i18n';

const BASE = Object.keys(DICTS['en-US']).sort();

describe('8-language i18n', () => {
  it('ships exactly the 8 golden languages', () => {
    expect([...LANGS]).toEqual(['en-US', 'zh-CN', 'zh-TW', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'es-ES']);
  });

  it('every language has a display label', () => {
    for (const l of LANGS) expect(LANG_LABELS[l].length).toBeGreaterThan(1);
  });

  it('every language defines the same key set as en-US', () => {
    for (const l of LANGS) {
      const keys = Object.keys(DICTS[l]).sort();
      const missing = BASE.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !BASE.includes(k));
      expect(missing, `${l} missing keys`).toEqual([]);
      expect(extra, `${l} extra keys`).toEqual([]);
    }
  });

  it('no translation is empty', () => {
    for (const l of LANGS) {
      for (const k of BASE) {
        expect(String(DICTS[l][k as keyof (typeof DICTS)['en-US']]).trim().length, `${l}.${k}`).toBeGreaterThan(0);
      }
    }
  });

  it('translator falls back to English for unknown keys', () => {
    const t = translator('ja-JP');
    expect(t('tab_pets' as never)).not.toBe('tab_pets');
    expect(translator('en-US')('appName')).toBe('MemePet');
  });

  it('detects a supported language or falls back to en-US', () => {
    expect(LANGS).toContain(detectLang());
  });
});
