import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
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

  const { rows: [pre] } = await q('SELECT kind, expires_at, used_by_guild FROM codes WHERE code=$1', [code]);
  if (pre && !pre.used_by_guild) {
    if (pre.expires_at && new Date(pre.expires_at) < new Date()) return bad('الكود ده انتهت صلاحيته');
    if (pre.kind === 'trial' && (await q("SELECT 1 FROM codes WHERE kind='trial' AND used_by_guild=$1", [params.id])).rowCount) return bad('السيرفر ده استخدم كود تجريبي قبل كده');
  }
  const { rows } = await q(
    'UPDATE codes SET used_by_guild=$1, used_at=NOW() WHERE code=$2 AND used_by_guild IS NULL AND (expires_at IS NULL OR expires_at > NOW()) RETURNING plan_id, days', [params.id, code]);
  if (!rows[0]) return bad('الكود غير صالح أو مستخدم قبل كده');
  const { plan_id, days } = rows[0];
  await q(
    `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by) VALUES($1,$2,NOW()+make_interval(days => $3),$4)
     ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, granted_by=EXCLUDED.granted_by,
       expires_at = CASE WHEN subscriptions.plan_id=EXCLUDED.plan_id AND subscriptions.expires_at > NOW()
                         THEN subscriptions.expires_at + make_interval(days => $3) ELSE NOW() + make_interval(days => $3) END`,
    [params.id, plan_id, days, `code:${code}`]);
  await queueSubRole(g.session.user.id, params.id, plan_id);
  await logActivity(params.id, g.session.user, 'subscription', `تفعيل كود اشتراك (${days} يوم)`);
  return NextResponse.json({ ok: true, message: `تم تفعيل الاشتراك لمدة ${days} يوم 🎉` });
}
