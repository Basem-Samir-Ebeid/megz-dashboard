import { NextResponse } from 'next/server';
import { getOrigin } from '@/lib/origin';
import { createSession, COOKIE, TTL } from '@/lib/session';
import { canManage } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const origin = getOrigin(req);
  const fail = () => NextResponse.redirect(`${origin}/?error=login`);
  const params = new URL(req.url).searchParams;
  const code = params.get('code');
  const state = params.get('state');
  const saved = req.cookies.get('megz_state')?.value;
  if (!code || !state || state !== saved) return fail();

  try {
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${origin}/api/auth/callback`,
      }),
    });
    if (!tokenRes.ok) return fail();
    const { access_token, refresh_token, expires_in } = await tokenRes.json();
    const headers = { Authorization: `Bearer ${access_token}` };
    const [me, guilds] = await Promise.all([
      fetch('https://discord.com/api/v10/users/@me', { headers }).then((r) => r.json()),
      fetch('https://discord.com/api/v10/users/@me/guilds', { headers }).then((r) => r.json()),
    ]);
    if (!me?.id || !Array.isArray(guilds)) return fail();

    const manageable = guilds.filter((g) => canManage(g.permissions))
      .map((g) => ({ id: g.id, name: g.name, icon: g.icon, owner: !!g.owner }));
    const sid = await createSession(
      { id: me.id, name: me.global_name || me.username, avatar: me.avatar }, manageable, { access_token, refresh_token, expires_in });

    const nx = req.cookies.get('megz_next')?.value || '';
    const res = NextResponse.redirect(`${origin}${/^\/shop\/\d{17,20}$/.test(nx) ? nx : '/dashboard'}`);
    res.cookies.set('megz_next', '', { maxAge: 0, path: '/' });
    res.cookies.set(COOKIE, sid, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: TTL / 1000, path: '/' });
    res.cookies.set('megz_state', '', { maxAge: 0, path: '/' });
    return res;
  } catch (e) {
    console.error('[auth]', e);
    return fail();
  }
}
