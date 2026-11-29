import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { buy } from '@/lib/coins';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  let b; try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const gid = String(b?.guildId || '');
  const g = s.guilds.find((x) => x.id === gid);
  if (!g || g.staff || !hasGuild(s, gid)) return bad('مش مسموحلك تشتري لسيرفر ده', 403);
  const r = await buy(s.user.id, gid, b.template);
  if (!r.ok) return bad(r.error, 400);
  await logActivity(gid, s.user, 'templates', `فتح قالب #${Number(b.template) + 1} بـ ${r.price} عملة`);
  return NextResponse.json({ ok: true, balance: r.balance });
}
