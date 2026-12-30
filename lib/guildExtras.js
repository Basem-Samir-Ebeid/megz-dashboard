// جداول وبوابات قوالب السيرفرات + بروفايل البوت لكل سيرفر.
// الجداول بتتنشئ هنا (مش في lib/db.js) عشان الميزة تبقى معزولة تمامًا.
import { q, ensure } from './db';

let ready = null;
export function ensureExtras() {
  ready ||= (async () => {
    await ensure();
    await q(`CREATE TABLE IF NOT EXISTS template_uses (
      template_key TEXT PRIMARY KEY, uses INTEGER NOT NULL DEFAULT 0, updated_at TIMESTAMPTZ DEFAULT NOW())`);
    // معاينة القالب بتطلع توكن تأكيد عمره 60 ثانية — التطبيق من غير معاينة حديثة مرفوض
    await q(`CREATE TABLE IF NOT EXISTS template_previews (
      token TEXT PRIMARY KEY, guild_id TEXT NOT NULL, template_key TEXT NOT NULL,
      user_id TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, used BOOLEAN DEFAULT FALSE)`);
    await q(`CREATE TABLE IF NOT EXISTS guild_bot_profile (
      guild_id TEXT PRIMARY KEY, nick TEXT DEFAULT '', avatar_url TEXT DEFAULT '',
      banner_url TEXT DEFAULT '', bio TEXT DEFAULT '', updated_by TEXT, updated_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`DELETE FROM template_previews WHERE expires_at < NOW() - INTERVAL '1 day'`).catch(() => {});
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// بوابة Prime+: كل الخطط features=['*'] فـallowed() مش بتميّز بينهم —
// التمييز هنا بالترتيب/السعر (Go=100، Prime=200، MêGz=300) من جدول plans نفسه.
export async function primePlus(gid) {
  await ensureExtras();
  const { rows } = await q(
    `SELECT p.name, p.price_num, p.sort, s.expires_at FROM subscriptions s JOIN plans p ON p.id = s.plan_id
     WHERE s.guild_id = $1 AND s.expires_at > NOW()`, [gid]);
  const r = rows[0];
  if (!r) return { ok: false, plan: null };
  const rank = Number(r.sort) || 0;
  const price = Number(r.price_num) || 0;
  return { ok: rank >= 2 || price >= 200, plan: r.name, expires_at: r.expires_at };
}

// اشتراك نشط في أي خطة (لقالب MeGz vip — القالب الوحيد المدفوع).
export async function anyPlan(gid) {
  await ensureExtras();
  const { rows } = await q(
    `SELECT p.name, s.expires_at FROM subscriptions s JOIN plans p ON p.id = s.plan_id
     WHERE s.guild_id = $1 AND s.expires_at > NOW()`, [gid]);
  const r = rows[0];
  return r ? { ok: true, plan: r.name, expires_at: r.expires_at } : { ok: false, plan: null };
}

const isHttpsUrl = (s) => {
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password; }
  catch { return false; }
};

// تنقية حقول بروفايل البوت: فاضي = مسح (رجوع للافتراضي)، وكل حقل اختياري لوحده.
// حدود ديسكورد: الاسم 32 حرف، البايو 190 حرف. الصور روابط https بس —
// البوت بينزّلها ويحوّلها data URI لأن ديسكورد مبيقبلش رابط مباشر في @me.
export function cleanProfile(body) {
  const out = {};
  if ('nick' in body) {
    out.nick = String(body.nick || '').trim().slice(0, 32);
  }
  if ('bio' in body) {
    out.bio = String(body.bio || '').trim().slice(0, 190);
  }
  for (const k of ['avatar_url', 'banner_url']) {
    if (k in body) {
      const v = String(body[k] || '').trim().slice(0, 500);
      if (v && !isHttpsUrl(v)) return { error: 'رابط الصورة لازم يكون https صالح.' };
      out[k] = v;
    }
  }
  if (!Object.keys(out).length) return { error: 'مفيش حاجة تتطبّق.' };
  return { value: out };
}
