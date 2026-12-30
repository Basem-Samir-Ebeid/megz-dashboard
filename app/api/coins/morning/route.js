import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getWallet } from '@/lib/coins';
import { getPlatform } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// حالة الهدية اليومية للترحيب الصباحي: مستلمة النهاردة (قاهرة) ولا لسه + قيمتها والرصيد.
export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ ok: false }, { status: 401 });
  const [w, p] = await Promise.all([getWallet(s.user.id), getPlatform()]);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  return NextResponse.json({
    ok: true,
    claimed: w.lc === today,
    amount: Math.max(1, Math.trunc(Number(p.daily_checkin_amount)) || 5),
    balance: w.balance,
    streak: w.streak,
    frozen: !!w.frozen,
  });
}
