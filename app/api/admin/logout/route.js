import { NextResponse } from 'next/server';
import { GATE_COOKIE } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';
export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, '', { maxAge: 0, path: '/' });
  return res;
}
