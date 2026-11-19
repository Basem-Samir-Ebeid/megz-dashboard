import { NextResponse } from 'next/server';
import { INVITE_PERMS } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export function GET(req) {
  const gid = new URL(req.url).searchParams.get('guild_id');
  const url = new URL('https://discord.com/oauth2/authorize');
  const p = {
    client_id: process.env.DISCORD_CLIENT_ID,
    permissions: INVITE_PERMS,
    scope: 'bot applications.commands',
  };
  if (gid && /^\d{17,20}$/.test(gid)) { p.guild_id = gid; p.disable_guild_select = 'true'; }
  url.search = new URLSearchParams(p).toString();
  return NextResponse.redirect(url);
}
