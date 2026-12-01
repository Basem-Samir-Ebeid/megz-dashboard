import { cookies } from 'next/headers';
import { LANG_IDS } from './i18n-extra';
export function getLang() { try { const v = cookies().get('lang')?.value; return LANG_IDS.includes(v) ? v : 'ar'; } catch { return 'ar'; } }
