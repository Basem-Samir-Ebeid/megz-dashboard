import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { authApiKey, errJson } from '../_auth';

export const dynamic = 'force-dynamic';

// GET /api/public/v1/guild — بيانات السيرفر اللي المفتاح مربوط بيه بس
export async function GET(req) {
  const a = await authApiKey(req);
  if (a.res) return a.res;
  const gid = a.key.guild_id;
  const { rows: [g] } = await q('SELECT guild_id, name, icon, member_count, first_seen, updated_at FROM bot_guilds WHERE guild_id=$1', [gid]);
  if (!g) return errJson('guild_not_found', 404);
  const { rows: [counts] } = await q(
    'SELECT COUNT(*)::int AS tracked_members, COALESCE(SUM(balance),0)::text AS total_balance FROM users WHERE guild_id=$1', [gid]);
  return NextResponse.json({
    ok: true,
    guild: {
      id: g.guild_id, name: g.name, icon: g.icon, member_count: g.member_count,
      first_seen: g.first_seen, updated_at: g.updated_at,
      tracked_members: counts.tracked_members, total_balance: counts.total_balance,
    },
  });
}
