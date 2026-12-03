import { cookies } from 'next/headers';
import { LANG_IDS } from './i18n-extra';
export async function getLang() { try { const v = (await cookies()).get('lang')?.value; return LANG_IDS.includes(v) ? v : 'ar'; } catch { return 'ar'; } }
