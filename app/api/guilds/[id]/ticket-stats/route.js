import { NextResponse } from 'next/server';
import { guard } from '@/lib/guard';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// M̷e̷G̷z̷ Wave2/STAFF — إحصائيات طاقم التذاكر للداشبورد (قراءة بس):
// مستلمة/مقفولة + متوسط زمن أول رد لكل موظف، من ticket_staff_stats اللي البوت بيحدّثها.
export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'tickets', 'tickets');
  if (g.res) return g.res;
  await q(`CREATE TABLE IF NOT EXISTS ticket_staff_stats (
    guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
    handled INTEGER DEFAULT 0, closed INTEGER DEFAULT 0,
    first_responses INTEGER DEFAULT 0, first_response_seconds BIGINT DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (guild_id, user_id))`).catch(() => {});
  const { rows } = await q(
    `SELECT user_id, handled, closed, first_responses, first_response_seconds, updated_at,
       CASE WHEN first_responses > 0 THEN ROUND(first_response_seconds::numeric / first_responses) END AS avg_first_response_seconds
     FROM ticket_staff_stats WHERE guild_id=$1 ORDER BY closed DESC, handled DESC LIMIT 50`, [params.id]);
  const { rows: [tot] } = await q(
    `SELECT COUNT(*)::int AS open_now FROM tickets WHERE guild_id=$1 AND status='open'`, [params.id]);
  return NextResponse.json({ ok: true, staff: rows, open_now: tot?.open_now || 0 });
}
