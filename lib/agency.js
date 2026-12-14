import { q } from './db';

// خطة الوكالات: باقة واحدة بتغطي N سيرفر بفاتورة InstaPay واحدة.
// جداول منفصلة عن payment_requests عمدًا: موافقة طلب دفع عادي من لوحة الأدمن
// بتفعّل سيرفر واحد بس، فطلب الوكالة لازم يعيش في مساره الخاص عشان الموافقة
// تفعّل كل سيرفرات الباقة مرة واحدة ومفيش تفعيل جزئي بالغلط.

let ready = null;
export function ensureAgency() {
  ready ||= (async () => {
    await q(`CREATE TABLE IF NOT EXISTS agency_bundles (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, owner_user_id TEXT NOT NULL,
      owner_name TEXT, plan_id INTEGER NOT NULL, days INTEGER NOT NULL DEFAULT 30,
      price_text TEXT DEFAULT '', price_num NUMERIC,
      status TEXT DEFAULT 'active', created_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS agency_bundle_guilds (
      bundle_id INTEGER NOT NULL, guild_id TEXT NOT NULL,
      PRIMARY KEY (bundle_id, guild_id))`);
    await q(`CREATE TABLE IF NOT EXISTS agency_payments (
      id SERIAL PRIMARY KEY, bundle_id INTEGER NOT NULL, user_id TEXT, user_name TEXT,
      amount_text TEXT DEFAULT '', reference TEXT DEFAULT '',
      receipt BYTEA, receipt_mime TEXT, status TEXT DEFAULT 'pending', note TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(), decided_at TIMESTAMPTZ, decided_by TEXT)`);
    await q(`CREATE TABLE IF NOT EXISTS ai_builder_previews (
      token TEXT PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
      plan JSONB NOT NULL, used BOOLEAN DEFAULT FALSE,
      expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS ai_builder_uses (
      guild_id TEXT NOT NULL, day DATE NOT NULL DEFAULT CURRENT_DATE,
      generates INTEGER DEFAULT 0, applies INTEGER DEFAULT 0,
      PRIMARY KEY (guild_id, day))`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export async function bundleWithGuilds(id) {
  const { rows: [b] } = await q(
    `SELECT b.*, p.name AS plan_name FROM agency_bundles b
     LEFT JOIN plans p ON p.id=b.plan_id WHERE b.id=$1`, [id]);
  if (!b) return null;
  const { rows: guilds } = await q(
    `SELECT g.guild_id, bg.name, bg.member_count, s.expires_at
     FROM agency_bundle_guilds g
     LEFT JOIN bot_guilds bg ON bg.guild_id=g.guild_id
     LEFT JOIN subscriptions s ON s.guild_id=g.guild_id
     WHERE g.bundle_id=$1 ORDER BY bg.name NULLS LAST`, [id]);
  return { ...b, guilds };
}

export async function listBundles(where = '', params = []) {
  const { rows } = await q(
    `SELECT b.*, p.name AS plan_name,
       (SELECT COUNT(*)::int FROM agency_bundle_guilds g WHERE g.bundle_id=b.id) AS guild_count,
       (SELECT COUNT(*)::int FROM agency_payments ap WHERE ap.bundle_id=b.id AND ap.status='pending') AS pending_payments
     FROM agency_bundles b LEFT JOIN plans p ON p.id=b.plan_id ${where}
     ORDER BY b.id DESC LIMIT 100`, params);
  const out = [];
  for (const b of rows) out.push(await bundleWithGuilds(b.id));
  return out;
}
