import { NextResponse } from 'next/server';
import { getSession } from './session';
import { q, ensure } from './db';
import { getPlatform, getSub, allowed } from './platform';

export const bad = (error, status = 400) => NextResponse.json({ error }, { status });

export async function guard(req, id, service) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  if (req.method === 'POST' && !(req.headers.get('content-type') || '').includes('application/json')) return { res: bad('bad request') };
  const session = await getSession();
  if (!session) return { res: bad('سجّل دخولك الأول', 401) };
  if (!session.guilds.some((g) => g.id === id)) return { res: bad('مش مسموحلك تعدّل السيرفر ده', 403) };
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) return { res: bad('البوت مش موجود في السيرفر ده', 404) };
  if (service) {
    const [p, sub] = await Promise.all([getPlatform(), getSub(id)]);
    if (!allowed(p, sub, service)) return { res: bad('👑 الخدمة دي للمشتركين فقط.', 402) };
  }
  return { session };
}
