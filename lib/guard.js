import { NextResponse } from 'next/server';
import { getSession, hasGuild } from './session';
import { q, ensure } from './db';
import { getPlatform, getSub, allowed } from './platform';

export const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// حد بسيط لعدد الطلبات: 120 طلب في الدقيقة لكل مستخدم (في ذاكرة السيرفر)
const hits = (globalThis.__megzHits ||= new Map());
function limited(key, max = 120, windowMs = 60000) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return arr.length > max;
}

export async function guard(req, id, service, section) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  if (req.method === 'POST' && !(req.headers.get('content-type') || '').includes('application/json')) return { res: bad('bad request') };
  const session = await getSession();
  if (!session) return { res: bad('سجّل دخولك الأول', 401) };
  if (limited(session.user?.id || session.id)) return { res: bad('طلبات كتير، استنى شوية وجرّب تاني.', 429) };
  if (!hasGuild(session, id, section)) return { res: bad('مش مسموحلك تعدّل السيرفر ده', 403) };
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) return { res: bad('البوت مش موجود في السيرفر ده', 404) };
  if (service) {
    const [p, sub] = await Promise.all([getPlatform(), getSub(id)]);
    if (!allowed(p, sub, service)) return { res: bad('👑 الخدمة دي للمشتركين فقط.', 402) };
  }
  return { session };
}
