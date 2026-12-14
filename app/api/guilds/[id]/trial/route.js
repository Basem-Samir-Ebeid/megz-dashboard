import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q, pool } from '@/lib/db';
import { getGuildInfo } from '@/lib/discord';
import { queueSubRole, dmCustomer } from '@/lib/subs';

export const dynamic = 'force-dynamic';

const TRIAL_DAYS = 7;

// تجربة ذاتية 7 أيام: مالك السيرفر بس، مرة واحدة لكل سيرفر للأبد.
// ضد الإساءة: (1) تحقق حي من مالك السيرفر عبر ديسكورد (مش لقطة الجلسة بس)،
// (2) قفل advisory على مستوى السيرفر جوه ترانزاكشن — نفس القفل اللي بيستخدمه
// استبدال الأكواد التجريبية، فمفيش سباق بين التجربة الذاتية وكود تجريبي،
// (3) التسجيل بيتم في جدول codes كصف kind='trial' مستخدم فعلًا، فأي محاولة
// تانية (ذاتية أو بكود) بتترفض حتى بعد انتهاء التجربة،
// (4) مفيش تجربة فوق اشتراك فعّال (منع التكديس وإهدار التجربة).
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const uid = String(g.session.user?.id || '');
  const sessGuild = g.session.guilds?.find((x) => x.id === params.id);
  if (sessGuild?.staff) return bad('التجربة المجانية لمالك السيرفر بس', 403);

  // تحقق حي: صاحب الطلب هو مالك السيرفر فعلًا دلوقتي
  const info = await getGuildInfo(params.id).catch(() => null);
  if (!info?.ok || !info.data?.owner_id) return bad('مقدرتش أتحقق من مالك السيرفر دلوقتي، جرّب تاني بعد شوية', 502);
  if (String(info.data.owner_id) !== uid) return bad('التجربة المجانية لمالك السيرفر بس', 403);

  // خطة التجربة: الخطة المميزة (الأعلى) لو موجودة، وإلا أعلى خطة فعّالة
  const { rows: [plan] } = await q(
    'SELECT id, name FROM plans WHERE active ORDER BY highlighted DESC, sort DESC, id DESC LIMIT 1');
  if (!plan) return bad('مفيش خطط متاحة للتجربة دلوقتي');

  const client = await pool.connect();
  let expiresAt = null;
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`megz-trial:${params.id}`]);
    const used = await client.query(
      "SELECT 1 FROM codes WHERE kind='trial' AND used_by_guild=$1 LIMIT 1", [params.id]);
    if (used.rowCount) { await client.query('ROLLBACK'); return bad('السيرفر ده استخدم التجربة المجانية قبل كده'); }
    const active = await client.query(
      'SELECT 1 FROM subscriptions WHERE guild_id=$1 AND expires_at > NOW() LIMIT 1', [params.id]);
    if (active.rowCount) { await client.query('ROLLBACK'); return bad('عندك اشتراك فعّال أصلًا — التجربة بتتفعّل لما ميكونش فيه اشتراك شغال'); }
    // صف كود تجريبي مستخدم: هو سجل «مرة واحدة للأبد» وبيظهر في إحصائيات التجربة
    await client.query(
      `INSERT INTO codes(code,plan_id,days,kind,used_by_guild,used_at,note)
       VALUES($1,$2,$3,'trial',$4,NOW(),'self-service trial')`,
      [`SELF-TRIAL-${params.id}`, plan.id, TRIAL_DAYS, params.id]);
    const { rows: [sub] } = await client.query(
      `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by)
       VALUES($1,$2,NOW()+make_interval(days => $3),$4)
       ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, granted_by=EXCLUDED.granted_by,
         expires_at=NOW()+make_interval(days => $3)
       RETURNING expires_at`,
      [params.id, plan.id, TRIAL_DAYS, `self-trial:${uid}`]);
    expiresAt = sub.expires_at;
    await client.query(
      'INSERT INTO audit_log(guild_id,user_id,user_name,service,action) VALUES($1,$2,$3,$4,$5)',
      [params.id, uid, g.session.user?.name || null, 'subscription', `تفعيل تجربة مجانية ذاتية (${TRIAL_DAYS} أيام، خطة ${plan.name})`]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    // تعارض مفتاح صف التجربة = محاولة متزامنة كسبت السباق
    if (e?.code === '23505') return bad('السيرفر ده استخدم التجربة المجانية قبل كده');
    throw e;
  } finally {
    client.release();
  }

  await queueSubRole(uid, params.id, plan.id);
  const until = new Date(expiresAt).toLocaleDateString('ar-EG');
  await dmCustomer(uid,
    `🎉 اتفعّلت التجربة المجانية لسيرفرك لمدة ${TRIAL_DAYS} أيام على خطة ${plan.name} — كل الخدمات المدفوعة مفتوحة لحد ${until}. استمتع، ولو عجبتك تقدر تشترك من صفحة «إدارة الاشتراك» في لوحة التحكم قبل ما تخلص.`);
  return NextResponse.json({ ok: true, message: `تم تفعيل التجربة المجانية لمدة ${TRIAL_DAYS} أيام على خطة ${plan.name} 🎉` });
}
