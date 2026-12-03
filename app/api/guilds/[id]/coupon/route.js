import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { checkCoupon } from '@/lib/coupons';

export const dynamic = 'force-dynamic';

// فحص كود خصم قبل إرسال طلب الدفع (مفيش تأثير على الداتابيز)
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const r = await checkCoupon(body.code, body.plan_id);
  if (!r.ok) return bad(r.error);
  return NextResponse.json(r);
}
