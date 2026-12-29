// مصدر الحقيقة الوحيد لأعداد الخدمات المعروضة تسويقيًا (الرئيسية/الأسعار/المقارنات).
// الإجمالي = مفاتيح SVC الفعلية في lib/schema.js (نفس قائمة الـ82 خدمة)،
// والمجاني = نفس القائمة بعد تطبيق بوابة المنصة الفعلية من DB:
// platform_settings.premium_services + all_premium، مع FREE_BASIC_SERVICES
// (tickets/protection) مجانية دايمًا — نفس منطق lib/platform.js:isPremium.
// لو DB غير متاحة (بناء/عطل مؤقت) بنرجع لآخر قيمة معروفة موثقة في
// lib/catalog.js (LAST_KNOWN_FREE) بدل رقم مخترع، وsource بيقول المصدر.
import { cache } from 'react';
import { q } from './db';
import { SVC } from './schema';
import { FREE_BASIC_SERVICES, LAST_KNOWN_FREE } from './catalog';

export const serviceKeys = () => Object.keys(SVC).filter((k) => !SVC[k].soon);

const parseVal = (v) => {
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return v; }
};

// حساب نقي قابل للاختبار: platform = { premium_services, all_premium }
export function countServices(platform, keys = serviceKeys()) {
  const premium = new Set(Array.isArray(platform?.premium_services) ? platform.premium_services : []);
  const allPremium = !!platform?.all_premium;
  const free = keys.filter((k) => FREE_BASIC_SERVICES.includes(k) || (!allPremium && !premium.has(k))).length;
  return { total: keys.length, free, paid: keys.length - free };
}

export const getServiceCounts = cache(async function getServiceCounts() {
  const keys = serviceKeys();
  try {
    const { rows } = await q(
      "SELECT key, value FROM platform_settings WHERE key IN ('premium_services','all_premium')");
    const platform = { premium_services: [], all_premium: false };
    for (const r of rows) platform[r.key] = parseVal(r.value);
    return { ...countServices(platform, keys), source: 'db' };
  } catch {
    const free = Math.min(LAST_KNOWN_FREE, keys.length);
    return { total: keys.length, free, paid: keys.length - free, source: 'fallback' };
  }
});
