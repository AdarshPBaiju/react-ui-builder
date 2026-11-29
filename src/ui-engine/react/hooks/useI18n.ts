import { useCallback, useSyncExternalStore } from 'react';
import {
  getLanguageMeta,
  globalLanguageStore,
  SUPPORTED_LANGUAGES,
  translateKey,
  type SupportedLocaleCode,
} from '../../core/engines/intl-engine/i18n';

export function useI18n() {
  const locale = useSyncExternalStore(
    globalLanguageStore.subscribe,
    globalLanguageStore.getLocale,
    globalLanguageStore.getLocale
  );

  const meta = getLanguageMeta(locale);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>, fallback?: string) =>
      translateKey(locale, key, params, fallback),
    [locale]
  );

  const setLanguage = useCallback((next: SupportedLocaleCode) => {
    globalLanguageStore.setLocale(next);
  }, []);

  return {
    locale,
    meta,
    dir: meta.dir,
    intlLocale: meta.intlLocale,
    languages: SUPPORTED_LANGUAGES,
    setLanguage,
    t,
  };
}
