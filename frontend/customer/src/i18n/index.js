import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import th from './th.json';
import en from './en.json';

// The words of the shop's pages in Thai and English. What comes from the database (names, types, units, brands,
// descriptions, images of the promotions) is shown as it is stored and is not in these files.
export const languages = ['th', 'en'];
const storageKey = 'sptc.lang';

function remembered() {
  try {
    const value = window.localStorage.getItem(storageKey);
    return languages.includes(value) ? value : '';
  } catch {
    return '';
  }
}

// What was chosen before, else the language of the browser when it is one of ours, else Thai.
function firstLanguage() {
  const chosen = remembered();
  if (chosen) return chosen;
  const asked = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const tag of asked) {
    const base = String(tag ?? '').slice(0, 2).toLowerCase();
    if (languages.includes(base)) return base;
  }
  return 'th';
}

i18next.use(initReactI18next).init({
  resources: { th: { translation: th }, en: { translation: en } },
  lng: firstLanguage(),
  fallbackLng: 'th',
  supportedLngs: languages,
  interpolation: { escapeValue: false },
  // The words are in the bundle, so the setup finishes before the first page is drawn.
  initAsync: false,
  returnNull: false,
});

if (typeof document !== 'undefined') document.documentElement.lang = i18next.language;

// Changes the language of every page at once, remembers it, and tells the browser what the page is written in.
export function setLanguage(language) {
  if (!languages.includes(language)) return;
  i18next.changeLanguage(language);
  try { window.localStorage.setItem(storageKey, language); } catch { /* Not remembered; the choice still holds until reload. */ }
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

// For the code that is not a component: messages, titles, formats.
export const t = (key, options) => i18next.t(key, options);

export default i18next;
