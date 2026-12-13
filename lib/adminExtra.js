import { q, ensure } from './db';

// إضافات لوحة الأدمن (2026-12-13): حالة محادثات الشات، ملاحظات CRM، مهام داخلية،
// سجل استردادات، ورمز إيصال العميل. جداول جديدة بس — مفيش تعديل على بيانات موجودة.
let ready = null;
export function ensureAdminExtra() {
  ready ||= (async () => {
    await ensure();
    await q(`CREATE TABLE IF NOT EXISTS admin_chat_threads (
      user_id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'open',
      resolved_at TIMESTAMPTZ, resolved_by TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS admin_notes (
      id BIGSERIAL PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
      body TEXT NOT NULL, author_id TEXT, author_name TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await q('CREATE INDEX IF NOT EXISTS admin_notes_target_idx ON admin_notes (target_type, target_id, id DESC)');
    await q(`CREATE TABLE IF NOT EXISTS admin_tasks (
      id BIGSERIAL PRIMARY KEY, title TEXT NOT NULL, due_at TIMESTAMPTZ,
      done BOOLEAN NOT NULL DEFAULT FALSE, done_at TIMESTAMPTZ,
      created_by TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS payment_refunds (
      id BIGSERIAL PRIMARY KEY, guild_id TEXT NOT NULL, guild_name TEXT, plan_name TEXT,
      remaining_days INTEGER, amount NUMERIC, reason TEXT DEFAULT '',
      actor_id TEXT, actor_name TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await q('ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS receipt_token TEXT');
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

const normRef = (v) => String(v || '').replace(/[\s\-_]/g, '').toLowerCase();

// كشف الدفع المكرر/المشبوه لطلبات الدفع المعلّقة:
// - نفس مرجع التحويل اتستخدم في طلب تاني (أي حالة)
// - نفس الإيصال (بصمة md5) اترفع قبل كده
// - المبلغ المكتوب مش مطابق لسعر الخطة بعد الخصم
// بيرجع خريطة id -> [تحذيرات] للطلبات المعلّقة بس.
export async function suspiciousFlags() {
  try {
    await ensureAdminExtra();
    const { rows } = await q(
      `SELECT r.id, r.reference, r.amount_text, r.discount_pct, r.status,
              CASE WHEN r.receipt IS NOT NULL THEN md5(r.receipt) END AS receipt_hash,
              p.price_num
       FROM payment_requests r LEFT JOIN plans p ON p.id = r.plan_id
       ORDER BY r.id DESC LIMIT 1000`);
    const byRef = new Map(); const byReceipt = new Map();
    for (const r of rows) {
      const ref = normRef(r.reference);
      if (ref.length >= 4) { if (!byRef.has(ref)) byRef.set(ref, []); byRef.get(ref).push(r.id); }
      if (r.receipt_hash) { if (!byReceipt.has(r.receipt_hash)) byReceipt.set(r.receipt_hash, []); byReceipt.get(r.receipt_hash).push(r.id); }
    }
    const flags = {};
    for (const r of rows) {
      if (r.status !== 'pending') continue;
      const out = [];
      const ref = normRef(r.reference);
      if (ref.length >= 4 && (byRef.get(ref) || []).length > 1) {
        out.push(`⚠️ مرجع التحويل ده اتستخدم في طلب تاني (#${byRef.get(ref).filter((x) => x !== r.id).join(', #')})`);
      }
      if (r.receipt_hash && (byReceipt.get(r.receipt_hash) || []).length > 1) {
        out.push(`⚠️ نفس صورة الإيصال اترفعت قبل كده (#${byReceipt.get(r.receipt_hash).filter((x) => x !== r.id).join(', #')})`);
      }
      const price = Number(r.price_num);
      const paid = parseFloat(String(r.amount_text || '').replace(/[^\d.]/g, ''));
      if (price > 0 && Number.isFinite(paid) && paid > 0) {
        const expected = Math.round(price * (1 - (Number(r.discount_pct) || 0) / 100));
        if (Math.abs(paid - expected) > 1) out.push(`⚠️ المبلغ المكتوب (${paid} ج) مش مطابق لسعر الخطة المتوقع (${expected} ج)`);
      }
      if (out.length) flags[r.id] = out;
    }
    return flags;
  } catch { return {}; }
}

// قمع التجريبي ← المدفوع: أكواد تجريبية اتفعّلت، وكام سيرفر منها دفع بعدها.
export async function trialFunnel() {
  try {
    await ensure();
    const { rows: [r] } = await q(
      `SELECT
         COUNT(*) FILTER (WHERE kind='trial')::int AS trial_codes,
         COUNT(*) FILTER (WHERE kind='trial' AND used_by_guild IS NOT NULL)::int AS trial_used,
         COUNT(DISTINCT used_by_guild) FILTER (WHERE kind='trial' AND used_by_guild IS NOT NULL)::int AS trial_guilds
       FROM codes`);
    const { rows: [c] } = await q(
      `SELECT COUNT(DISTINCT c.used_by_guild)::int AS converted
       FROM codes c
       WHERE c.kind='trial' AND c.used_by_guild IS NOT NULL
         AND EXISTS (SELECT 1 FROM payment_requests pr
                     WHERE pr.guild_id = c.used_by_guild AND pr.status='approved'
                       AND (c.used_at IS NULL OR pr.decided_at >= c.used_at))`);
    const guilds = r?.trial_guilds || 0;
    const converted = c?.converted || 0;
    return {
      trialCodes: r?.trial_codes || 0, trialUsed: r?.trial_used || 0,
      trialGuilds: guilds, converted,
      rate: guilds ? Math.round((converted / guilds) * 1000) / 10 : 0,
    };
  } catch { return null; }
}

// استرجاع العملاء: اشتراكات انتهت قريب + سيرفرات سابت البوت.
export async function winbackList() {
  try {
    await ensure();
    const [expired, churned] = await Promise.all([
      q(`SELECT s.guild_id, g.name AS guild_name, p.name AS plan_name, s.expires_at
         FROM subscriptions s LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id
         WHERE s.suspended_at IS NULL AND s.expires_at <= NOW() AND s.expires_at >= NOW() - INTERVAL '90 days'
         ORDER BY s.expires_at DESC LIMIT 50`),
      q('SELECT guild_id, name AS guild_name, member_count, left_at FROM guild_churn ORDER BY id DESC LIMIT 30'),
    ]);
    return { expired: expired.rows, churned: churned.rows };
  } catch { return { expired: [], churned: [] }; }
}

// شرائح الإجراءات الجماعية: بترجع guild_ids الشريحة (سقف 100).
export async function segmentGuilds(segment) {
  await ensure();
  const queries = {
    expiring3: `SELECT s.guild_id FROM subscriptions s JOIN bot_guilds g ON g.guild_id=s.guild_id
      WHERE s.suspended_at IS NULL AND s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '3 days' LIMIT 100`,
    expiring14: `SELECT s.guild_id FROM subscriptions s JOIN bot_guilds g ON g.guild_id=s.guild_id
      WHERE s.suspended_at IS NULL AND s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '14 days' LIMIT 100`,
    expired30: `SELECT s.guild_id FROM subscriptions s JOIN bot_guilds g ON g.guild_id=s.guild_id
      WHERE s.suspended_at IS NULL AND s.expires_at <= NOW() AND s.expires_at >= NOW() - INTERVAL '30 days' LIMIT 100`,
    free_active: `SELECT g.guild_id FROM bot_guilds g
      WHERE NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.guild_id=g.guild_id AND s.expires_at > NOW())
      ORDER BY g.member_count DESC NULLS LAST LIMIT 100`,
    paid_active: `SELECT s.guild_id FROM subscriptions s JOIN bot_guilds g ON g.guild_id=s.guild_id
      WHERE s.suspended_at IS NULL AND s.expires_at > NOW() LIMIT 100`,
  };
  const sql = queries[segment];
  if (!sql) return null;
  const { rows } = await q(sql);
  return rows.map((r) => r.guild_id);
}

export const SEGMENTS = {
  expiring3: 'هينتهوا خلال 3 أيام',
  expiring14: 'هينتهوا خلال 14 يوم',
  expired30: 'انتهوا آخر 30 يوم',
  free_active: 'سيرفرات مجانية نشطة',
  paid_active: 'مشتركين شغالين',
};
