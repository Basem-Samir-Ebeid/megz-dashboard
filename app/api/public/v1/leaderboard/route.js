import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { authApiKey } from '../_auth';

export const dynamic = 'force-dynamic';

// GET /api/public/v1/leaderboard — أفضل الأعضاء XP ورصيد في سيرفر المفتاح بس
export async function GET(req) {
  const a = await authApiKey(req);
  if (a.res) return a.res;
  const gid = a.key.guild_id;
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get('limit')) || 20));
  const [byXp, byBalance] = await Promise.all([
    q('SELECT user_id, level, xp FROM users WHERE guild_id=$1 AND (level>0 OR xp>0) ORDER BY level DESC, xp DESC LIMIT $2', [gid, limit]),
    q('SELECT user_id, balance::text AS balance FROM users WHERE guild_id=$1 AND balance>0 ORDER BY balance DESC LIMIT $2', [gid, limit]),
  ]);
  return NextResponse.json({ ok: true, guild_id: gid, by_xp: byXp.rows, by_balance: byBalance.rows });
}
