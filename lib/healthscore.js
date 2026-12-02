import { q } from './db';

// درجة صحة السيرفر (0..100) من إحصائيات آخر أسابيع. كل مكوّن 0..1 وله وزن:
//   النشاط 35 · النمو 25 · الصوت 15 · الاتساع 15 · الإشراف 10
// الدرجة = round(35*activity + 25*growth + 15*voice + 15*breadth + 10*moderation)
// - activity:  نصفه اتجاه (رسائل آخر ٧ أيام ÷ اللي قبلهم، مضغوط لـ 0..1.5) ونصفه حجم (رسائل/عضو/أسبوع، 20 = كامل).
// - growth:    60% احتفاظ (1 − خروج/دخول آخر ٢٨ يوم) + 40% صافي نمو نسبة لعدد الأعضاء.
// - voice:     دقايق صوت آخر ٧ أيام لكل عضو، 60 دقيقة/عضو/أسبوع = كامل.
// - breadth:   متوسط إشارتين: رومات نشطة (8 = كامل) ونسبة الأعضاء النشطين (30% = كامل) — أو المتاحة منهم.
// - moderation: تحذيرات آخر ٢٨ يوم لكل 100 عضو؛ ≤2 = كامل، وبتقل تدريجيًا لحد 22.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export async function computeHealth(gid) {
  const [{ rows: [bg] }, { rows: [uc] }] = await Promise.all([
    q('SELECT member_count FROM bot_guilds WHERE guild_id=$1', [gid]),
    q('SELECT COUNT(*)::int AS c FROM users WHERE guild_id=$1', [gid]),
  ]);
  const members = Math.max(1, Number(bg?.member_count) || Number(uc?.c) || 1);

  const [{ rows: [d] }, { rows: [jl] }, { rows: [ch] }, { rows: [wa] }] = await Promise.all([
    q(`SELECT
        COALESCE(SUM(messages) FILTER (WHERE day >= CURRENT_DATE - 7 AND day < CURRENT_DATE),0)::int AS m7,
        COALESCE(SUM(messages) FILTER (WHERE day >= CURRENT_DATE - 14 AND day < CURRENT_DATE - 7),0)::int AS mprev,
        COALESCE(SUM(voice_minutes) FILTER (WHERE day >= CURRENT_DATE - 7 AND day < CURRENT_DATE),0)::int AS v7,
        COUNT(DISTINCT day)::int AS days
      FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 14 AND day < CURRENT_DATE`, [gid]),
    q(`SELECT COALESCE(SUM(joins),0)::int AS j, COALESCE(SUM(leaves),0)::int AS l FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 28 AND day < CURRENT_DATE`, [gid]),
    q(`SELECT COUNT(DISTINCT channel_id)::int AS c FROM channel_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 7 AND day < CURRENT_DATE AND messages > 0`, [gid]),
    q(`SELECT COUNT(*)::int AS c FROM warnings WHERE guild_id=$1 AND created_at >= NOW() - interval '28 days'`, [gid]),
  ]);

  // النشاط
  const trend = d.mprev > 0 ? clamp(d.m7 / d.mprev, 0, 1.5) / 1.5 : (d.m7 > 0 ? 0.6 : 0);
  const volume = Math.min(1, (d.m7 / members) / 20);
  const activity = 0.5 * trend + 0.5 * volume;

  // النمو
  const J = jl.j, L = jl.l;
  const retention = J > 0 ? clamp(1 - L / J, 0, 1) : (L === 0 ? 0.5 : 0);
  const growth = 0.6 * retention + 0.4 * clamp(((J - L) / members) * 10 + 0.5, 0, 1);

  // الصوت
  const voice = Math.min(1, (d.v7 / members) / 60);

  // الاتساع: إشارة الرومات دايمًا متاحة؛ إشارة الأعضاء النشطين من member_daily_stats لو فيها بيانات
  const signals = [Math.min(1, ch.c / 8)];
  try {
    const { rows: [am] } = await q(`SELECT COUNT(DISTINCT user_id)::int AS c FROM member_daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 7 AND day < CURRENT_DATE`, [gid]);
    if (am.c > 0) signals.push(Math.min(1, (am.c / members) / 0.3));
  } catch { /* الجدول لسه مش موجود */ }
  const breadth = signals.reduce((a, b) => a + b, 0) / signals.length;

  // الإشراف
  const w = (wa.c / members) * 100;
  const moderation = clamp(1 - Math.max(0, w - 2) / 20, 0, 1);

  const parts = { activity, growth, voice, breadth, moderation };
  const score = Math.round(35 * activity + 25 * growth + 15 * voice + 15 * breadth + 10 * moderation);

  const TIP = {
    activity: 'النشاط منخفض: فعّل المسابقات والأذكار اليومية وجدول فعاليات أسبوعية عشان ترفع نشاط الشات.',
    growth: 'النمو ضعيف: راجع رسالة الترحيب وفعّل الرتب التلقائية وقناة تعريف بالسيرفر عشان الجداد يفضلوا.',
    voice: 'النشاط الصوتي قليل: افتح رومات صوتية ثابتة وفعّل الرومات المؤقتة عشان الأعضاء يتجمعوا صوتيًا.',
    breadth: 'النشاط متركّز في رومات قليلة: ركّز النشاط في رومات أقل أو فعّل مواضيع يومية في أكتر من روم.',
    moderation: 'عدد التحذيرات عالي: راجع إعدادات الرقابة التلقائية (الروابط/السبام) ووضّح قوانين السيرفر.',
  };
  const tips = Object.entries(parts).filter(([, v]) => v < 0.5).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([k]) => TIP[k]);

  return { score, parts, tips, days: d.days };
}
