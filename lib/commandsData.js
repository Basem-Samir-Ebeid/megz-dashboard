// مصدر قائمة الأوامر العامة: البوت بينشر قائمته الحقيقية في جدول bot_meta
// (المفتاح 'commands'، قيمة JSONB) عند كل إقلاع — فالموقع بيقرأها من هناك
// عشان ما يحصلش انحراف بين أوامر البوت الفعلية وصفحة الأوامر.
// لو الصف مش موجود أو القراءة فشلت لأي سبب، بنرجع للنسخة الثابتة
// lib/commands.json (اللي بيولّدها scripts/gen-commands.mjs يدويًا).
import { unstable_cache } from 'next/cache';
import { q } from './db';
import fallback from './commands.json';
import { normalizeCommands } from './commandsSearch';

function normalize(v) {
  let data = v;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch { return null; }
  }
  const list = Array.isArray(data) ? data : data && Array.isArray(data.commands) ? data.commands : null;
  const clean = list ? normalizeCommands(list) : [];
  return clean.length ? clean : null;
  return null;
}

async function loadLiveCommands() {
  const { rows } = await q("SELECT value FROM bot_meta WHERE key = 'commands'");
  const live = normalize(rows?.[0]?.value);
  if (!live) throw new Error('commands not published yet');
  return live;
}

// بيانات عامة واحدة لكل الزوار (مفيش أي حالة مستخدم) — كاش بيانات 10 دقايق
// بدل استعلام DB في كل فتح لصفحة /commands، والصفحة نفسها تفضل ديناميكية للجلسة.
// الفشل بيترمي بره الكاش: النسخة الثابتة fallback مش بتتكاش ومش بتحل محل قائمة حية.
const cachedLiveCommands = unstable_cache(loadLiveCommands, ['public-commands'], { revalidate: 600 });
export async function getCommands() {
  try { return await cachedLiveCommands(); } catch { return normalizeCommands(fallback); }
}
