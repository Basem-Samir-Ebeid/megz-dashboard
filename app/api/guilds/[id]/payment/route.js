import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// طلب اشتراك بعد تحويل InstaPay يدوي. التفعيل بيتم بس بموافقة المالك من /admin.
export async function POST(req, { params }) {
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const planId = Number(body.plan_id);
  const { rows: [plan] } = await q('SELECT id, name, price, duration_days FROM plans WHERE id=$1 AND active', [planId]);
  if (!plan) return bad('الخطة مش موجودة');
  const reference = String(body.reference || '').trim().slice(0, 120);
  const { rowCount } = await q("SELECT 1 FROM payment_requests WHERE guild_id=$1 AND status='pending'", [params.id]);
  if (rowCount) return bad('عندك طلب بانتظار المراجعة بالفعل.');
  await q(
    'INSERT INTO payment_requests(guild_id,user_id,user_name,plan_id,days,amount_text,reference) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [params.id, g.session.user.id, g.session.user.name || null, plan.id, plan.duration_days, plan.price || '', reference]);
  await logActivity(params.id, g.session.user, 'subscription', `طلب اشتراك (${plan.name}) بانتظار الموافقة`);
  return NextResponse.json({ ok: true, message: 'تم إرسال طلبك ✅ هيتفعّل أول ما المالك يأكد التحويل.' });
}
