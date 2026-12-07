import { NextResponse } from 'next/server';
import { guard } from '@/lib/guard';
import { getHistory } from '@/lib/history';
import { clampRange } from '@/lib/historyCore';

export const dynamic = 'force-dynamic';

// سلاسل النشاط التاريخية: ?range=7|30|90 (افتراضي 30)
// hourly: [{hour, voiceMinutes, activeMembers}] من voice_activity_hourly (آخر range*24 ساعة)
// daily:  [{day, messages, joins, leaves, net, voiceMinutes, activeMembers}]
//   الرسائل والأعضاء النشطون من جداول activity، والدخول/الخروج من daily_stats.
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id, null, 'stats');
  if (g.res) return g.res;
  const days = clampRange(new URL(req.url).searchParams.get('range'));
  const data = await getHistory(params.id, days);
  return NextResponse.json({ ok: true, ...data });
}
