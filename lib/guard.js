import { NextResponse } from 'next/server';
import { getSession } from './session';
import { q, ensure } from './db';

export const bad = (error, status = 400) => NextResponse.json({ error }, { status });

export async function guard(req, id) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  if (req.method === 'POST' && !(req.headers.get('content-type') || '').includes('application/json')) return { res: bad('bad request') };
  const session = await getSession();
  if (!session) return { res: bad('سجّل دخولك الأول', 401) };
  if (!session.guilds.some((g) => g.id === id)) return { res: bad('مش مسموحلك تعدّل السيرفر ده', 403) };
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) return { res: bad('البوت مش موجود في السيرفر ده', 404) };
  return { session };
}
