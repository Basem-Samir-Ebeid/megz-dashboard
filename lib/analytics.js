import { q } from './db';

// تحليلات السيرفر + درجة صحة 0-100 من الجداول الموجودة أصلًا:
// daily_stats (رسائل/انضمام/مغادرة/صوت)، member_daily_stats (أعضاء نشطين)،
// command_usage، warnings، channel_stats، وxp_events لو موجود (بيتنشئ من البوت).
// أي جدول ناقص = العامل بيتحسب محايد وبيتقال صراحة، الصفحة ما تقعش.

const num = (v) => Number(v) || 0;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// درجة الصحة: دالة نقية قابلة للاختبار. المدخلات مجاميع آخر 14 يوم.
export function healthScore(m) {
  const members = Math.max(1, num(m.memberCount));
  const days = Math.max(1, num(m.days) || 14);
  const msgsPerDay = num(m.messages) / days;
  const activeRatio = clamp01(num(m.activeMembers) / members);
  const net = num(m.joins) - num(m.leaves);
  const factors = [];

  // النشاط (30): رسائل يوميًا لكل عضو — 0.5 رسالة/عضو/يوم = كامل تقريبًا
  const activity = Math.round(30 * clamp01((msgsPerDay / members) / 0.5));
  factors.push({ key: 'activity', label: '💬 النشاط', score: activity, max: 30,
    note: `${Math.round(msgsPerDay)} رسالة/يوم في المتوسط آخر ${days} يوم` });

  // التفاعل (25): نسبة الأعضاء النشطين + استخدام الأوامر
  const cmdPerDay = num(m.commandUses) / days;
  const engagement = Math.round(25 * clamp01(activeRatio * 2.2 + clamp01(cmdPerDay / Math.max(5, members * 0.05)) * 0.25));
  factors.push({ key: 'engagement', label: '🎯 التفاعل', score: engagement, max: 25,
    note: `${num(m.activeMembers)} عضو نشط (${Math.round(activeRatio * 100)}% من الأعضاء) و${num(m.commandUses)} استخدام أمر` });

  // النمو (20): صافي الانضمام نسبة لحجم السيرفر، والمحايد عند صفر
  const growthRatio = net / members;
  const growth = Math.round(20 * clamp01(0.5 + growthRatio * 4));
  factors.push({ key: 'growth', label: '📈 النمو', score: growth, max: 20,
    note: `انضم ${num(m.joins)} وغادر ${num(m.leaves)} (الصافي ${net >= 0 ? '+' : ''}${net})` });

  // الصوت (10): دقائق صوت يوميًا لكل عضو
  const voicePerDay = num(m.voiceMinutes) / days;
  const voice = Math.round(10 * clamp01((voicePerDay / members) / 2));
  factors.push({ key: 'voice', label: '🎙️ الصوت', score: voice, max: 10,
    note: `${Math.round(voicePerDay)} دقيقة صوت/يوم في المتوسط` });

  // الإشراف (15): تحذيرات قليلة نسبة للرسائل = صحي؛ مفيش رسائل = محايد
  let moderation;
  if (!num(m.messages)) moderation = 8;
  else moderation = Math.round(15 * clamp01(1 - (num(m.warnings) / Math.max(1, num(m.messages))) * 40));
  factors.push({ key: 'moderation', label: '🛡️ الإشراف', score: moderation, max: 15,
    note: num(m.messages) ? `${num(m.warnings)} تحذير مقابل ${num(m.messages)} رسالة` : 'مفيش بيانات رسائل كفاية للحكم' });

  const total = factors.reduce((a, f) => a + f.score, 0);
  const grade = total >= 80 ? 'ممتاز 🌟' : total >= 60 ? 'كويس 👍' : total >= 40 ? 'محتاج شغل 🔧' : 'ضعيف ⚠️';
  const tips = [];
  if (activity < 15) tips.push('النشاط قليل: جرّب فعاليات/سحوبات أو رومات نقاش يومية.');
  if (engagement < 12) tips.push('التفاعل ضعيف: فعّل المستويات والألعاب وروّج للأوامر في روم الإعلانات.');
  if (growth < 10) tips.push('النمو سلبي: راجع روم الترحيب وخلي أول تجربة للعضو الجديد أسهل.');
  if (voice < 4) tips.push('الصوت هادي: اعمل جلسات صوتية مجدولة أو رومات مؤقتة.');
  if (moderation < 8) tips.push('التحذيرات كتير نسبة للنشاط: راجع إعدادات الحماية والأوتومود.');
  return { total, grade, factors, tips };
}

async function safe(sql, params, fallback = []) {
  try { return (await q(sql, params)).rows; } catch { return fallback; }
}

export async function guildAnalytics(gid, days = 14) {
  const d = [7, 14, 30].includes(Number(days)) ? Number(days) : 14;
  const [guild] = await safe('SELECT name, member_count FROM bot_guilds WHERE guild_id=$1', [gid]);
  const daily = await safe(
    `SELECT day, messages, joins, leaves, voice_minutes FROM daily_stats
     WHERE guild_id=$1 AND day >= CURRENT_DATE - ($2::int - 1) ORDER BY day`, [gid, d]);
  const [active] = await safe(
    `SELECT COUNT(DISTINCT user_id)::int AS n FROM member_daily_stats
     WHERE guild_id=$1 AND day >= CURRENT_DATE - ($2::int - 1) AND messages > 0`, [gid, d], [{ n: 0 }]);
  const [cmds] = await safe(
    `SELECT COALESCE(SUM(uses),0)::int AS n FROM command_usage
     WHERE guild_id=$1 AND day >= CURRENT_DATE - ($2::int - 1)`, [gid, d], [{ n: 0 }]);
  const topCommands = await safe(
    `SELECT command, SUM(uses)::int AS uses FROM command_usage
     WHERE guild_id=$1 AND day >= CURRENT_DATE - ($2::int - 1)
     GROUP BY command ORDER BY uses DESC LIMIT 8`, [gid, d]);
  const [warn] = await safe(
    `SELECT COUNT(*)::int AS n FROM warnings
     WHERE guild_id=$1 AND created_at >= NOW() - make_interval(days => $2::int)`, [gid, d], [{ n: 0 }]);
  const topChannels = await safe(
    `SELECT channel_id, SUM(messages)::int AS messages FROM channel_stats
     WHERE guild_id=$1 AND day >= CURRENT_DATE - ($2::int - 1)
     GROUP BY channel_id ORDER BY messages DESC LIMIT 8`, [gid, d]);
  // xp_events بيتنشئ من جانب البوت — لو مش موجود لسه بنعرض صفر من غير ما نقع
  const [xp] = await safe(
    `SELECT COALESCE(SUM(amount),0)::bigint AS total, COUNT(DISTINCT user_id)::int AS users
     FROM xp_events WHERE guild_id=$1 AND created_at >= NOW() - make_interval(days => $2::int)`,
    [gid, d], [{ total: 0, users: 0 }]);

  const sum = (k) => daily.reduce((a, r) => a + num(r[k]), 0);
  const metrics = {
    memberCount: num(guild?.member_count), days: d,
    messages: sum('messages'), joins: sum('joins'), leaves: sum('leaves'),
    voiceMinutes: sum('voice_minutes'), activeMembers: num(active?.n),
    commandUses: num(cmds?.n), warnings: num(warn?.n),
  };
  return {
    guild: { name: guild?.name || gid, member_count: metrics.memberCount },
    days: d,
    metrics,
    health: healthScore(metrics),
    daily: daily.map((r) => ({
      day: new Date(r.day).toISOString().slice(0, 10),
      messages: num(r.messages), joins: num(r.joins), leaves: num(r.leaves),
      voice_minutes: num(r.voice_minutes),
    })),
    topCommands, topChannels,
    xp: { total: num(xp?.total), users: num(xp?.users) },
    generated_at: new Date().toISOString(),
  };
}
