import { NextResponse } from 'next/server';
import { getOrigin } from '@/lib/origin';
import { destroySession, COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  await destroySession();
  const res = NextResponse.redirect(`${getOrigin(req)}/`);
  res.cookies.set(COOKIE, '', { maxAge: 0, path: '/' });
  return res;
}
