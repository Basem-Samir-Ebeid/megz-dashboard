import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import { checkCreds, makeGateToken, gateConfigured, GATE_COOKIE, GATE_TTL } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';
const tries = new Map(); // ip -> {n, until}

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return NextResponse.json({ error: 'للمالك فقط' }, { status: 403 });
  if (!gateConfigured()) return NextResponse.json({ error: 'بيانات دخول اللوحة لسه ما اتضبطتش.' }, { status: 503 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  const t = tries.get(ip) || { n: 0, until: 0 };
  if (t.until > Date.now()) return NextResponse.json({ error: 'محاولات كتير. جرّب بعد شوية.' }, { status: 429 });
  let b; try { b = await req.json(); } catch { b = {}; }
  if (!checkCreds(String(b.username || ''), String(b.password || ''))) {
    t.n += 1; if (t.n >= 5) { t.until = Date.now() + 15 * 60000; t.n = 0; }
    tries.set(ip, t);
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json({ error: 'اسم المستخدم أو كلمة السر غلط.' }, { status: 401 });
  }
  tries.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, makeGateToken(s.id), { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: GATE_TTL / 1000 });
  return res;
}
