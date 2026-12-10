import { q, ensure } from './db';

// جداول آراء المستخدمين (الشهادات) — نفس تعريف جداول البوت (بيُنشأ من أي جهة تستخدمه الأول).
// النشر في الصفحة الرئيسية مش بيحصل غير لما: consent=true (موافقة صاحب السيرفر الصريحة)
// و status='published' (اعتماد مالك المنصة من لوحة المراجعة). أي صف غير كده مش بيظهر أبدًا.
let ready = null;
export function ensureReviews() {
  ready ||= (async () => {
    await ensure();
    await q(`CREATE TABLE IF NOT EXISTS testimonials (
      id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, guild_name TEXT, user_id TEXT NOT NULL,
      stars INT NOT NULL, text TEXT DEFAULT '', consent BOOLEAN DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'pending', created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS testimonials_asked (
      guild_id TEXT PRIMARY KEY, asked_at TIMESTAMPTZ DEFAULT NOW())`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// المنشور فعلًا في الموقع: معتمد من المالك + موافقة صاحب السيرفر — غير كده بيرجع فاضي.
export async function listPublished(limit = 6) {
  try {
    await ensureReviews();
    const { rows } = await q(
      `SELECT id, guild_name, stars, text, created_at FROM testimonials
       WHERE status='published' AND consent=TRUE AND stars >= 1
       ORDER BY created_at DESC LIMIT $1`, [limit]);
    return rows;
  } catch { return []; }
}

export async function listAllReviews(limit = 100) {
  await ensureReviews();
  const { rows } = await q(
    `SELECT id, guild_id, guild_name, user_id, stars, text, consent, status, created_at
     FROM testimonials ORDER BY (status='pending') DESC, created_at DESC LIMIT $1`, [limit]);
  return rows;
}
