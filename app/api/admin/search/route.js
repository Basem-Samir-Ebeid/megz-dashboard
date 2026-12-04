import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';

// بحث شامل في لوحة الأدمن: مستخدمين الداشبورد، السيرفرات، أكواد التفعيل،
// الاشتراكات — 8 نتائج بالكتير من كل مجموعة، وبيشتغل من حرفين على الأقل.
export async function GET(req) {
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return NextResponse.json({ error: 'للمالك فقط' }, { status: 403 });
  if (!(await gateOk(s.id))) return NextResponse.json({ error: 'سجّل دخول Admin الأول' }, { status: 401 });
  const raw = String(new URL(req.url).searchParams.get('q') || '').trim();
  const empty = { users: [], guilds: [], codes: [], subs: [] };
  if (raw.length < 2) return NextResponse.json(empty);
  await ensure();
  // نهرب محارف LIKE الخاصة عشان البحث يفضل نصيًا حرفيًا
  const like = `%${raw.replace(/[%_\\]/g, '\\$&')}%`;
  const [users, guilds, codes, subs] = await Promise.all([
    q('SELECT user_id, name FROM dashboard_users WHERE name ILIKE $1 OR user_id LIKE $1 ORDER BY last_seen DESC LIMIT 8', [like]),
    q('SELECT guild_id, name, member_count FROM bot_guilds WHERE name ILIKE $1 OR guild_id LIKE $1 ORDER BY member_count DESC NULLS LAST LIMIT 8', [like]),
    q(`SELECT c.code, c.days, c.used_by_guild, p.name AS plan_name FROM codes c
       LEFT JOIN plans p ON p.id=c.plan_id WHERE c.code ILIKE $1 ORDER BY c.created_at DESC LIMIT 8`, [like]),
    q(`SELECT s.guild_id, s.expires_at, p.name AS plan_name, g.name AS guild_name FROM subscriptions s
       LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id
       WHERE g.name ILIKE $1 OR s.guild_id LIKE $1 ORDER BY s.expires_at DESC LIMIT 8`, [like]),
  ]).catch(() => [null, null, null, null]);
  if (!users) return NextResponse.json(empty);
  return NextResponse.json({
    users: users.rows.map((r) => ({ id: r.user_id, name: r.name || '' })),
    guilds: guilds.rows.map((r) => ({ id: r.guild_id, name: r.name || '', members: r.member_count ?? null })),
    codes: codes.rows.map((r) => ({ code: r.code, days: r.days, plan_name: r.plan_name || '', used_by_guild: r.used_by_guild || null })),
    subs: subs.rows.map((r) => ({ guild_id: r.guild_id, guild_name: r.guild_name || '', plan_name: r.plan_name || '', expires_at: r.expires_at })),
  });
}
