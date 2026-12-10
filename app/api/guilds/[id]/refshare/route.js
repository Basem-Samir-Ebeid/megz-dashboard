import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { guildRefCode, refLink, refStats, REWARD_DAYS } from '@/lib/refshare';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// GET: كود/رابط إحالة اشتراكات السيرفر ده + إحصائياته (سيرفرات مدعوة، أيام مكتسبة، رصيد معلّق)
export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  if (!hasGuild(s, params.id)) return bad('مش مسموحلك تعدّل السيرفر ده', 403);
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [params.id])).rowCount) {
    return bad('البوت مش موجود في السيرفر ده', 404);
  }
  const stats = await refStats(params.id).catch(() => ({ referred: 0, rewarded: 0, earnedDays: 0, pendingDays: 0 }));
  return NextResponse.json({
    ok: true,
    code: guildRefCode(params.id),
    link: refLink(params.id),
    rewardDays: REWARD_DAYS,
    stats,
  });
}
