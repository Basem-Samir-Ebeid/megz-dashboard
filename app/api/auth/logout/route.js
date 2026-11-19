import { NextResponse } from 'next/server';
import { destroySession, COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  await destroySession();
  const res = NextResponse.redirect(`${process.env.APP_URL || new URL(req.url).origin}/`);
  res.cookies.set(COOKIE, '', { maxAge: 0, path: '/' });
  return res;
}
