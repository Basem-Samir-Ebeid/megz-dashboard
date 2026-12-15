import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { configByOverlayToken, overlayRateLimited } from '@/lib/stream';

export const dynamic = 'force-dynamic';

// أوفرلاي OBS: من غير تسجيل دخول — التوكن اللي في الرابط هو السر.
// بولينج كل 3 ثواني = ~20 طلب/دقيقة، فالحد 90/دقيقة لكل IP بيكفي
// وبيوقف أي محاولة تخمين/إغراق. الرد على توكن غلط دايمًا 404 بنفس الشكل.

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const notFound = () => NextResponse.json({ error: 'not found' }, { status: 404, headers: HEADERS });

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const token = String(params.token || '');
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (overlayRateLimited(ip)) {
    return NextResponse.json({ error: 'too many requests' }, { status: 429, headers: HEADERS });
  }
  let cfg;
  try { cfg = await configByOverlayToken(token); }
  catch { // عطل DB مؤقت مش توكن غلط: 503 عشان الأوفرلاي يكمل بولينج وميقفش نهائيًا
    return NextResponse.json({ error: 'temporarily unavailable' }, { status: 503, headers: HEADERS });
  }
  if (!cfg) return notFound();

  const afterRaw = new URL(req.url).searchParams.get('after');
  // أول طلب من غير after: بنرجّع المؤشر الحالي بس، عشان التنبيهات القديمة
  // متتعرضش كلها مرة واحدة أول ما الأوفرلاي يفتح في OBS.
  if (afterRaw === null) {
    const { rows: [r] } = await q(
      'SELECT COALESCE(MAX(id),0)::bigint AS cursor FROM stream_events WHERE guild_id=$1', [cfg.guild_id],
    );
    return NextResponse.json(
      { ok: true, enabled: !!cfg.enabled, tts_enabled: !!cfg.tts_enabled, events: [], cursor: String(r.cursor) },
      { headers: HEADERS },
    );
  }
  if (!/^\d{1,19}$/.test(afterRaw)) return notFound();
  const { rows } = await q(
    `SELECT id, type, username, message, created_at FROM stream_events
     WHERE guild_id=$1 AND id > $2 ORDER BY id ASC LIMIT 50`,
    [cfg.guild_id, afterRaw],
  );
  const cursor = rows.length ? String(rows[rows.length - 1].id) : afterRaw;
  return NextResponse.json(
    {
      ok: true,
      enabled: !!cfg.enabled,
      tts_enabled: !!cfg.tts_enabled,
      events: rows.map((e) => ({ ...e, id: String(e.id) })),
      cursor,
    },
    { headers: HEADERS },
  );
}
