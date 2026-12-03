import { NextResponse } from 'next/server';
import { getSession, hasGuild } from './session';
import { q, ensure } from './db';
import { getPlatform, getSub, allowed, isDisabled } from './platform';

export const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// حد بسيط لعدد الطلبات: 120 طلب في الدقيقة لكل مستخدم (في ذاكرة السيرفر) — بقى احتياطي بس
const hits = (globalThis.__megzHits ||= new Map());
function limited(key, max = 120, windowMs = 60000) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return arr.length > max;
}

// الحد الأساسي بقى في قاعدة البيانات عشان يشتغل صح على Vercel (كل instance serverless بعدّاد ذاكرة
// مستقل كان بيخلي الحماية رمزية). الجدول بيتنشئ تلقائيًا مرة واحدة لكل instance، والعدّ ذرّي
// بـINSERT ... ON CONFLICT. نوافذ ثابتة مدتها دقيقة. لو الكتابة فشلت لأي سبب بنرجع لعدّاد الذاكرة —
// ممنوع طلب يقع عشان الـlimiter نفسه وقع.
let rlReady = null;
function ensureRateTable() {
  rlReady ||= (async () => {
    await q(`CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT NOT NULL, window_start TIMESTAMPTZ NOT NULL, count INT NOT NULL DEFAULT 0,
      PRIMARY KEY (key, window_start))`);
    // تنضيف خفيف للنوافذ القديمة مرة عند إقلاع الـinstance
    await q(`DELETE FROM rate_limits WHERE window_start < NOW() - INTERVAL '1 day'`).catch(() => {});
  })().catch((e) => { rlReady = null; throw e; });
  return rlReady;
}
async function limitedDb(key, max = 120) {
  await ensureRateTable();
  const { rows } = await q(
    `INSERT INTO rate_limits(key, window_start, count) VALUES($1, date_trunc('minute', NOW()), 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`, [key]);
  return (rows[0]?.count || 0) > max;
}
async function isLimited(key) {
  try { return await limitedDb(key); }
  catch (e) {
    console.warn('[guard] فشل عدّاد الحد في قاعدة البيانات، رجوع لعدّاد الذاكرة:', e?.message || e);
    return limited(key);
  }
}

export async function guard(req, id, service, section) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  if (req.method === 'POST' && !(req.headers.get('content-type') || '').includes('application/json')) return { res: bad('bad request') };
  const session = await getSession();
  if (!session) return { res: bad('سجّل دخولك الأول', 401) };
  if (await isLimited(session.user?.id || session.id)) return { res: bad('طلبات كتير، استنى شوية وجرّب تاني.', 429) };
  if (!hasGuild(session, id, section)) return { res: bad('مش مسموحلك تعدّل السيرفر ده', 403) };
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) return { res: bad('البوت مش موجود في السيرفر ده', 404) };
  if (service) {
    const [p, sub] = await Promise.all([getPlatform(), getSub(id)]);
    // زر القتل العام مطبّق على كتابات الـAPI كمان (نفس رسالة ⛔ اللي الواجهة بتعرضها)، مش على الصفحات بس.
    // القراءات (GET) متسابة شغالة عشان الإعدادات/البيانات الحالية تفضل قابلة للعرض والاسترجاع.
    if (req.method !== 'GET' && isDisabled(p, service)) return { res: bad('⛔ الخدمة دي معطّلة مؤقتاً من إدارة المنصة. هترجع قريب، وإعداداتك محفوظة زي ما هي.', 403) };
    if (!allowed(p, sub, service)) return { res: bad('👑 الخدمة دي للمشتركين فقط.', 402) };
  }
  return { session };
}
