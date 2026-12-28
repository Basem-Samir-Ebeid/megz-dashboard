import { FREE_BASIC_SERVICES } from './catalog';
import { cache } from 'react';
import { q, ensure } from './db';

export const isOwner = (id) => (process.env.OWNER_IDS || '').split(/[,\s]+/).filter(Boolean).includes(String(id));

export const getPlatform = cache(async function getPlatform() {
  await ensure();
  const v = { all_premium: false, premium_services: [], contact_link: '', contact_text: '', instapay_number: '', instapay_name: '', instapay_note: '', notify_user_id: '', notify_channel_id: '', reminder_channel_id: '', support_guild_id: '', subscriber_role_id: '', daily_checkin_amount: '5', maintenance_on: false, maintenance_msg: '', announce_guild_id: '', announce_channel_id: '', announce_autocreate: true, disabled_services: [] };
  const { rows } = await q('SELECT key, value FROM platform_settings');
  for (const r of rows) v[r.key] = r.value;
  return v;
});

export const getSub = cache(async function getSub(gid) {
  await ensure();
  const { rows } = await q(
    `SELECT s.expires_at, s.plan_id, p.name, p.features FROM subscriptions s JOIN plans p ON p.id=s.plan_id
     WHERE s.guild_id=$1 AND s.expires_at > NOW()`, [gid]);
  return rows[0] || null;
});

export const getStates = cache(async function getStates(gid) {
  await ensure();
  const { rows } = await q('SELECT service, enabled, disabled_commands FROM service_state WHERE guild_id=$1', [gid]);
  return Object.fromEntries(rows.map((r) => [r.service, r]));
});

// أساسيات مجانية دايمًا (منافسة): لوحة تذاكر واحدة + الحماية الأساسية،
// حتى لو الخدمة موجودة في premium_services أو all_premium مفعّل.
// المتقدم داخل الخدمتين يفضل بوابة اشتراك عند البوت/النسخ الأعلى.
export const isPremium = (p, key) => !FREE_BASIC_SERVICES.includes(key) && (!!p.all_premium || (p.premium_services || []).includes(key));
export const allowed = (p, sub, key) => !isPremium(p, key) || (!!sub && ((sub.features || []).includes('*') || sub.features.includes(key)));
// زر القتل العام: الخدمة معطّلة من إدارة المنصة. ملحوظة: allowed() متسابة زي ما هي عمدًا عشان
// صفحات الداشبورد تفضل تعرض ⛔ للخدمات المعطّلة (مش قفل اشتراك) — التطبيق على الـAPI بيحصل في guard().
export const isDisabled = (p, key) => !!key && (p?.disabled_services || []).includes(key);

export async function logActivity(gid, user, service, action) {
  try {
    await q('INSERT INTO audit_log(guild_id,user_id,user_name,service,action) VALUES($1,$2,$3,$4,$5)',
      [gid, user?.id || null, user?.name || null, service || null, action]);
  } catch { /* ignore */ }
}
