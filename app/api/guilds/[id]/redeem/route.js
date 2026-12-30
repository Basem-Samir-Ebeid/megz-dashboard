import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { pool } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { queueSubRole } from '@/lib/subs';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const code = String(body.code || '').trim().toUpperCase().slice(0, 40);
  if (!code) return bad('اكتب الكود');

  // كل الفحص والاستبدال جوه ترانزاكشن واحدة مقفولة بـadvisory lock على السيرفر:
  // بيمنع سباق كودين تجريبيين (أو كود تجريبي + تجربة ذاتية) يعدّوا مع بعض
  // ويدّوا السيرفر تجربتين. نفس مفتاح القفل في مسار التجربة الذاتية.
  const client = await pool.connect();
  let planId = null, days = null;
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`megz-trial:${params.id}`]);
    const { rows: [pre] } = await client.query('SELECT kind, expires_at, used_by_guild FROM codes WHERE code=$1', [code]);
    if (pre && !pre.used_by_guild) {
      if (pre.expires_at && new Date(pre.expires_at) < new Date()) { await client.query('ROLLBACK'); return bad('الكود ده انتهت صلاحيته'); }
      if (pre.kind === 'trial' && (await client.query("SELECT 1 FROM codes WHERE kind='trial' AND used_by_guild=$1", [params.id])).rowCount) {
        await client.query('ROLLBACK'); return bad('السيرفر ده استخدم كود تجريبي قبل كده');
      }
    }
    const { rows } = await client.query(
      'UPDATE codes SET used_by_guild=$1, used_at=NOW() WHERE code=$2 AND used_by_guild IS NULL AND (expires_at IS NULL OR expires_at > NOW()) RETURNING plan_id, days', [params.id, code]);
    if (!rows[0]) { await client.query('ROLLBACK'); return bad('الكود غير صالح أو مستخدم قبل كده'); }
    ({ plan_id: planId, days } = rows[0]);
    await client.query(
      `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by) VALUES($1,$2,NOW()+make_interval(days => $3),$4)
       ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, granted_by=EXCLUDED.granted_by,
         expires_at = CASE WHEN subscriptions.plan_id=EXCLUDED.plan_id AND subscriptions.expires_at > NOW()
                           THEN subscriptions.expires_at + make_interval(days => $3) ELSE NOW() + make_interval(days => $3) END`,
      [params.id, planId, days, `code:${code}`]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  await queueSubRole(g.session.user.id, params.id, planId);
  await logActivity(params.id, g.session.user, 'subscription', `تفعيل كود اشتراك (${days} يوم)`);
  return NextResponse.json({ ok: true, message: `تم تفعيل الاشتراك لمدة ${days} يوم 🎉` });
}
