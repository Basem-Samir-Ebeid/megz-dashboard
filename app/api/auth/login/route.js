import { NextResponse } from 'next/server';
import { getOrigin } from '@/lib/origin';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

export function GET(req) {
  const origin = getOrigin(req);
  const state = crypto.randomUUID();
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    redirect_uri: `${origin}/api/auth/callback`,
    response_type: 'code',
    scope: 'identify guilds',
    state,
  }).toString();
  const res = NextResponse.redirect(url);
  const next = new URL(req.url).searchParams.get('next') || '';
  if (/^\/shop\/\d{17,20}$/.test(next)) res.cookies.set('megz_next', next, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' });
  res.cookies.set('megz_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' });
  return res;
}
