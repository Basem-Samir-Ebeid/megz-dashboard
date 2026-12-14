// مصدر قائمة الأوامر العامة: البوت بينشر قائمته الحقيقية في جدول bot_meta
// (المفتاح 'commands'، قيمة JSONB) عند كل إقلاع — فالموقع بيقرأها من هناك
// عشان ما يحصلش انحراف بين أوامر البوت الفعلية وصفحة الأوامر.
// لو الصف مش موجود أو القراءة فشلت لأي سبب، بنرجع للنسخة الثابتة
// lib/commands.json (اللي بيولّدها scripts/gen-commands.mjs يدويًا).
import { unstable_cache } from 'next/cache';
import { q } from './db';
import fallback from './commands.json';

function normalize(v) {
  let data = v;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (Array.isArray(data)) return data.length ? data : null;
  if (data && Array.isArray(data.commands)) return data.commands.length ? data.commands : null;
  return null;
}

async function loadCommands() {
  try {
    const { rows } = await q("SELECT value FROM bot_meta WHERE key = 'commands'");
    const live = normalize(rows?.[0]?.value);
    if (live) return live;
  } catch { /* جدول/صف مش جاهز — نكمّل بالنسخة الثابتة */ }
  return fallback;
}

// بيانات عامة واحدة لكل الزوار (مفيش أي حالة مستخدم) — كاش بيانات 10 دقايق
// بدل استعلام DB في كل فتح لصفحة /commands، والصفحة نفسها تفضل ديناميكية للجلسة.
export const getCommands = unstable_cache(loadCommands, ['public-commands'], { revalidate: 600 });
