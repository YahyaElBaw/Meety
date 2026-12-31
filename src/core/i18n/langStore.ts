import { create } from 'zustand';

export type LanguagePreference = 'system' | 'en' | 'fr' | 'ar';
export type ResolvedLanguage = 'en' | 'fr' | 'ar';

const STORAGE_KEY = 'meety-lang';

function readInitialLanguage(): LanguagePreference {
  if (
    typeof window === 'undefined' ||
    typeof window.localStorage?.getItem !== 'function'
  ) {
    return 'system';
  }
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'en' || stored === 'fr' || stored === 'ar' || stored === 'system') {
    return stored;
  }
  return 'system';
}

export function resolveLanguage(pref: LanguagePreference): ResolvedLanguage {
  if (pref !== 'system') return pref;
  if (typeof navigator === 'undefined') return 'en';
  const navLang = (navigator.language || 'en').toLowerCase();
  if (navLang.startsWith('fr')) return 'fr';
  if (navLang.startsWith('ar')) return 'ar';
  return 'en';
}

export function applyLanguageToDocument(pref: LanguagePreference): void {
  if (typeof document === 'undefined') return;
  const resolved = resolveLanguage(pref);
  document.documentElement.lang = resolved;
  document.documentElement.dir = resolved === 'ar' ? 'rtl' : 'ltr';
}

interface LanguageState {
  language: LanguagePreference;
  setLanguage: (language: LanguagePreference) => void;
}

export const useLanguageStore = create<LanguageState>((set) => ({
  language: readInitialLanguage(),
  setLanguage: (language) => {
    if (
      typeof window !== 'undefined' &&
      typeof window.localStorage?.setItem === 'function'
    ) {
      window.localStorage.setItem(STORAGE_KEY, language);
    }
    applyLanguageToDocument(language);
    set({ language });
  },
}));
