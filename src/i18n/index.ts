import zh from './zh.json';
import en from './en.json';

export type Lang = 'zh' | 'en';
export type Key = keyof typeof zh;

const dict: Record<Lang, Record<Key, string>> = { zh, en };
const STORAGE_KEY = 'huadie.lang';
const listeners = new Set<(lang: Lang) => void>();

function isLang(v: unknown): v is Lang {
  return v === 'zh' || v === 'en';
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function detect(): Lang {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (isLang(fromUrl)) return fromUrl;
  const stored = readStored();
  if (isLang(stored)) return stored;
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

let current: Lang = detect();

function applyDocumentLang(lang: Lang): void {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = dict[lang].docTitle;
}
applyDocumentLang(current);

export const i18n = {
  get lang(): Lang {
    return current;
  },
  t(key: Key): string {
    return dict[current][key];
  },
  set(lang: Lang): void {
    if (lang === current) return;
    current = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Storage can be unavailable in private modes; the choice still applies for this session.
    }
    applyDocumentLang(lang);
    listeners.forEach((fn) => fn(lang));
  },
  toggle(): void {
    this.set(current === 'zh' ? 'en' : 'zh');
  },
  onChange(fn: (lang: Lang) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
