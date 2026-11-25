import { cookies } from 'next/headers';
export function getLang() { try { return cookies().get('lang')?.value === 'en' ? 'en' : 'ar'; } catch { return 'ar'; } }
