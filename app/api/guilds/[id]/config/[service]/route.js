import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { saveValues, readValues } from '@/lib/config';
import { SVC } from '@/lib/schema';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// ملخص قبل/بعد لسجل التدقيق: بيقارن القيم المقروءة قبل الحفظ وبعده ويرجع نص مختصر بالتغييرات بس.
// أي فشل هنا مبيأثرش على الحفظ نفسه (السجل بيكمل بالسطر العام «حفظ الإعدادات»).
function diffSummary(before, after) {
  try {
    const fmt = (v) => {
      const s = typeof v === 'string' ? v : JSON.stringify(v ?? null);
      return s.length > 80 ? `${s.slice(0, 80)}…` : s;
    };
    const parts = [];
    for (const k of Object.keys(after || {})) {
      if (JSON.stringify(before?.[k] ?? null) !== JSON.stringify(after[k] ?? null)) {
        parts.push(`${k}: ${fmt(before?.[k])} ← ${fmt(after[k])}`);
      }
    }
    return parts.join('؛ ').slice(0, 900);
  } catch { return ''; }
}

export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params.id, params.service);
  if (g.res) return g.res;
  if (!SVC[params.service]?.fields?.length) return bad('خدمة غير معروفة');
  if (SVC[params.service].only && !SVC[params.service].only.includes(params.id)) return bad('الخدمة دي مش متاحة للسيرفر ده', 403);
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const values = body?.values || {};
  // لقطة قبل الحفظ لسجل التدقيق (مين غيّر إيه: قبل ← بعد) — بتتقرأ بهدوء ولو فشلت الحفظ بيكمل عادي
  let before = null;
  try { before = await readValues(params.id, params.service); } catch { before = null; }
  try {
    // فحص الرتب الخطيرة/الأعلى من البوت بيحصل جوه saveValues لكل حقول role/roles في كل الخدمات
    // (بما فيها مكافآت متتبع الدعوات اللي كانت بتتفحص هنا لوحدها قبل كده)
    await saveValues(params.id, params.service, values);
  } catch (e) {
    if (e?.code === 'RISKY_ROLE') return bad(e.message);
    throw e;
  }
  let action = 'حفظ الإعدادات';
  if (before) {
    try {
      const after = await readValues(params.id, params.service);
      const diff = diffSummary(before, after);
      if (diff) action = `حفظ الإعدادات — ${diff}`;
    } catch { /* السجل العام يكفي */ }
  }
  await logActivity(params.id, g.session.user, params.service, action);
  return NextResponse.json({ ok: true });
}
