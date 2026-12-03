import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { authApiKey, errJson } from '../../_auth';

export const dynamic = 'force-dynamic';

// GET /api/public/v1/member/<userId> — صف العضو ده في سيرفر المفتاح بس (مفيش تسريب عبر السيرفرات)
export async function GET(req, { params }) {
  params = await params;
  const a = await authApiKey(req);
  if (a.res) return a.res;
  const uid = String(params.userId || '');
  if (!/^\d{15,25}$/.test(uid)) return errJson('invalid_user_id', 400);
  const gid = a.key.guild_id;
  const { rows: [u] } = await q(
    'SELECT user_id, level, xp, vlevel, vxp, balance::text AS balance FROM users WHERE guild_id=$1 AND user_id=$2', [gid, uid]);
  if (!u) return errJson('member_not_found', 404);
  const { rows: [rk] } = await q(
    'SELECT COUNT(*)::int + 1 AS pos FROM users WHERE guild_id=$1 AND (level > $2 OR (level = $2 AND xp > $3))', [gid, u.level, u.xp]);
  return NextResponse.json({ ok: true, guild_id: gid, member: { ...u, rank: rk.pos } });
}
