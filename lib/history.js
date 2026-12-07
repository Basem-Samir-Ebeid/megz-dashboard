import { q } from './db';
import { clampRange, fillHourly, fillDaily } from './historyCore';

// استعلامات الرسوم التاريخية — بتقرأ جداول موديول activity (wave-1) + daily_stats.
// بتتنده من API route ومن صفحة /dashboard/[id]/stats/history مباشرة.
export async function getHistory(guildId, days) {
  const D = clampRange(days);
  const [hourlyRows, dailyAct, dailyStats] = await Promise.all([
    q(`SELECT (EXTRACT(EPOCH FROM hour_bucket) * 1000)::bigint AS "hourMs",
              SUM(seconds)::bigint AS "voiceSeconds",
              COUNT(DISTINCT user_id)::int AS "activeMembers"
       FROM voice_activity_hourly
       WHERE guild_id=$1 AND hour_bucket >= date_trunc('hour', NOW()) - ($2 || ' hours')::interval
       GROUP BY hour_bucket ORDER BY hour_bucket`, [guildId, String(D * 24 - 1)]),
    q(`SELECT to_char(day,'YYYY-MM-DD') AS day, SUM(messages)::int AS messages, COUNT(DISTINCT user_id)::int AS "activeMembers"
       FROM message_activity_daily
       WHERE guild_id=$1 AND day >= CURRENT_DATE - $2
       GROUP BY day ORDER BY day`, [guildId, D - 1]),
    q(`SELECT to_char(day,'YYYY-MM-DD') AS day, messages, joins, leaves, voice_minutes
       FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - $2 ORDER BY day`, [guildId, D - 1]),
  ]);
  // دمج اليومي: رسائل/أعضاء نشطين من activity، ودخول/خروج/دقائق صوت من daily_stats
  const byDay = new Map();
  for (const r of dailyStats.rows) byDay.set(r.day, { day: r.day, joins: r.joins, leaves: r.leaves, voiceMinutes: r.voice_minutes });
  for (const r of dailyAct.rows) {
    const cur = byDay.get(r.day) || { day: r.day };
    cur.messages = r.messages;
    cur.activeMembers = r.activeMembers;
    byDay.set(r.day, cur);
  }
  const daily = fillDaily([...byDay.values()], D);
  const hourly = fillHourly(hourlyRows.rows, D);
  const totals = daily.reduce((a, r) => ({
    messages: a.messages + r.messages, joins: a.joins + r.joins, leaves: a.leaves + r.leaves,
    voiceMinutes: a.voiceMinutes + r.voiceMinutes, activePeak: Math.max(a.activePeak, r.activeMembers),
  }), { messages: 0, joins: 0, leaves: 0, voiceMinutes: 0, activePeak: 0 });
  return { days: D, hourly, daily, totals };
}
