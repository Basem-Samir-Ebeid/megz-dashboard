// منطق نقي لرسوم النشاط التاريخية — من غير أي imports عشان يبقى قابل للاختبار لوحده.
// مصادر البيانات (من موديول activity في البوت، wave-1):
// - voice_activity_hourly(guild_id,user_id,channel_id,hour_bucket,seconds) → صوت/ساعة + أعضاء نشطين/ساعة
// - message_activity_daily(guild_id,user_id,channel_id,day,messages) → رسائل/يوم (مفيش تجميع رسائل بالساعة في المخطط)
// - daily_stats(guild_id,day,messages,joins,leaves,voice_minutes) → دخول/خروج يومي (stats.js)

export const RANGES = [7, 30, 90];
export const clampRange = (v) => (RANGES.includes(Number(v)) ? Number(v) : 30);

const HOUR = 3600000;

// بيملا سلسلة الساعات: آخر days*24 ساعة بترتيب زمني، والساعات الناقصة بصفر.
// rows: [{hourMs, voiceSeconds, activeMembers}]
export function fillHourly(rows, days, nowMs = Date.now()) {
  const total = clampRange(days) * 24;
  const start = Math.floor((nowMs - (total - 1) * HOUR) / HOUR) * HOUR;
  const map = new Map((rows || []).map((r) => [Number(r.hourMs), r]));
  const out = [];
  for (let n = 0; n < total; n++) {
    const h = start + n * HOUR;
    const r = map.get(h);
    out.push({
      hour: new Date(h).toISOString(),
      voiceMinutes: Math.round((Number(r?.voiceSeconds) || 0) / 60),
      activeMembers: Number(r?.activeMembers) || 0,
    });
  }
  return out;
}

// بيملا سلسلة الأيام: آخر days يوم (UTC زي بقية صفحة الإحصائيات)، الناقص بصفر.
// rows: [{day:'YYYY-MM-DD', messages, joins, leaves, voiceMinutes, activeMembers}]
export function fillDaily(rows, days, nowMs = Date.now()) {
  const D = clampRange(days);
  const map = new Map((rows || []).map((r) => [String(r.day), r]));
  const out = [];
  for (let n = D - 1; n >= 0; n--) {
    const day = new Date(nowMs - n * 86400000).toISOString().slice(0, 10);
    const r = map.get(day) || {};
    out.push({
      day,
      messages: Number(r.messages) || 0,
      joins: Number(r.joins) || 0,
      leaves: Number(r.leaves) || 0,
      net: (Number(r.joins) || 0) - (Number(r.leaves) || 0),
      voiceMinutes: Number(r.voiceMinutes) || 0,
      activeMembers: Number(r.activeMembers) || 0,
    });
  }
  return out;
}

// بيحوّل سلسلة يومية لشكل مكوّن Bars الموجود ({label, value})
export const toBars = (series, key) => (series || []).map((r) => ({ label: r.day || r.hour, value: Number(r[key]) || 0 }));

// نقاط Sparkline SVG (viewBox 0 0 100 32) من قيم رقمية
export function sparkPoints(values, w = 100, h = 32, pad = 2) {
  const v = (values || []).map(Number).filter((x) => Number.isFinite(x));
  if (!v.length) return '';
  const max = Math.max(1, ...v);
  const step = v.length > 1 ? (w - pad * 2) / (v.length - 1) : 0;
  return v.map((x, idx) => `${(pad + idx * step).toFixed(1)},${(h - pad - (x / max) * (h - pad * 2)).toFixed(1)}`).join(' ');
}
