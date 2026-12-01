// اللغات المدعومة + ترجمات إضافية (fr/es/tr/it) — أي نص ناقص بيرجع للإنجليزي ثم العربي
export const LANGS = [
  { id: 'ar', name: 'العربية', flag: 'eg' },
  { id: 'en', name: 'English', flag: 'us' },
  { id: 'fr', name: 'Français', flag: 'fr' },
  { id: 'es', name: 'Español', flag: 'es' },
  { id: 'tr', name: 'Türkçe', flag: 'tr' },
  { id: 'it', name: 'Italiano', flag: 'it' },
];
export const LANG_IDS = LANGS.map((l) => l.id);
import { FR } from './i18n-fr';
import { ES } from './i18n-es';
import { TR } from './i18n-tr';
import { IT } from './i18n-it';
export const EXTRA = { fr: FR, es: ES, tr: TR, it: IT };
