import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { saveValues } from '@/lib/config';
import { SVC } from '@/lib/schema';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params.id, params.service);
  if (g.res) return g.res;
  if (!SVC[params.service]?.fields?.length) return bad('خدمة غير معروفة');
  if (SVC[params.service].only && !SVC[params.service].only.includes(params.id)) return bad('الخدمة دي مش متاحة للسيرفر ده', 403);
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const values = body?.values || {};
  try {
    // فحص الرتب الخطيرة/الأعلى من البوت بيحصل جوه saveValues لكل حقول role/roles في كل الخدمات
    // (بما فيها مكافآت متتبع الدعوات اللي كانت بتتفحص هنا لوحدها قبل كده)
    await saveValues(params.id, params.service, values);
  } catch (e) {
    if (e?.code === 'RISKY_ROLE') return bad(e.message);
    throw e;
  }
  await logActivity(params.id, g.session.user, params.service, 'حفظ الإعدادات');
  return NextResponse.json({ ok: true });
}
