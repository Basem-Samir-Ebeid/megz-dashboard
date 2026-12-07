// POST /api/verify/[token] — تشغيل فحص التحقق عبر الويب لمرة واحدة.
// الشروط: جلسة داشبورد صالحة + الجلسة لنفس مستخدم التوكن + التوكن ساري ومش مستخدم.
// الخصوصية: الـIP بييجي من هيدر المنصة (x-forwarded-for)، بيُستخدم لاستعلام ip-api
// وحساب هاش SHA-256 بس — الخام مش بيتخزّن ولا بيترجع في أي رد.
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { findToken, tokenState, accountAgeDays, ipSignals, computeScore, hashIp, hashToken, storeResult } from '@/lib/webverify';

export const dynamic = 'force-dynamic';

const MSG = {
  login: 'لازم تسجل دخول الأول بنفس حساب Discord اللي طلب التحقق.',
  missing: 'رابط التحقق مش صالح.',
  used: 'رابط التحقق ده اتستخدم خلاص. اطلب رابط جديد من البوت.',
  expired: 'رابط التحقق انتهت صلاحيته. اطلب رابط جديد من البوت.',
  wrong_user: 'رابط التحقق ده معمول لحساب Discord تاني. سجل دخول بالحساب الصح.',
};

export async function POST(req, { params }) {
  const { token } = await params;
  const s = await getSession();
  if (!s?.user?.id) return NextResponse.json({ ok: false, error: MSG.login }, { status: 401 });

  const row = await findToken(token).catch(() => null);
  const state = tokenState(row, s.user.id);
  if (state !== 'ok') return NextResponse.json({ ok: false, error: MSG[state] || MSG.missing }, { status: 400 });

  // أول IP في x-forwarded-for هو العميل الأصلي على Vercel؛ الوقوع على أي هيدر بديل لو غايب.
  const fwd = req.headers.get('x-forwarded-for') || '';
  const clientIp = (fwd.split(',')[0] || '').trim()
    || req.headers.get('x-real-ip')
    || '';

  const signals = clientIp ? await ipSignals(clientIp) : null;
  const age = accountAgeDays(s.user.id);
  const { score, flags } = computeScore(signals || {}, age);
  if (!signals) flags.push('ip_check_failed');

  await storeResult({
    guildId: row.guild_id,
    userId: row.user_id,
    score,
    flags,
    ipHash: clientIp ? hashIp(clientIp) : null,
    tokenHash: hashToken(token),
  });

  // مش بنرجع الدرجة ولا الأعلام للعميل — القرار عند البوت/الإدارة بس.
  return NextResponse.json({ ok: true, message: 'اتسجل الفحص. البوت هيكمل التحقق خلال دقيقة تقريبًا — ارجع لديسكورد.' });
}
