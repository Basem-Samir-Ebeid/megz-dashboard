import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { checkin, evaluate, getWallet } from '@/lib/coins';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  const r = await checkin(s.user.id);
  const owned = s.guilds.filter((g) => g.owner && !g.staff).map((g) => g.id);
  const got = await evaluate(s.user.id, owned).catch(() => []);
  const w = await getWallet(s.user.id);
  if (!r.ok && r.why === 'already') return NextResponse.json({ ok: true, already: true, earned: got.reduce((a, x) => a + x.amount, 0), balance: w.balance, streak: w.streak });
  if (!r.ok) return bad(r.why === 'frozen' ? 'محفظتك متجمّدة' : r.why === 'cap' ? 'وصلت للحد اليومي' : 'مقدرتش أسجّل');
  return NextResponse.json({ ok: true, amount: r.amount, streak: r.streak, earned: got.reduce((a, x) => a + x.amount, 0), balance: w.balance });
}
