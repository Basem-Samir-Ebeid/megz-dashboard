import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const str = (v, max) => String(v ?? '').trim().slice(0, max);

async function guard(req, params) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s) return { res: bad('سجّل دخولك الأول', 401) };
  if (!hasGuild(s, params.id)) return { res: bad('مش مسموحلك تعدّل السيرفر ده', 403) };
  await ensure();
  const inGuild = await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [params.id]);
  if (!inGuild.rowCount) return { res: bad('البوت مش موجود في السيرفر ده', 404) };
  return { s };
}

// قائمة الويبهوكات (السر بيظهر مخفي: أول 4 حروف بس)
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  const { rows } = await q(
    'SELECT id, url, events, active, created_at, LEFT(secret, 4) AS secret_hint FROM webhooks WHERE guild_id=$1 ORDER BY id DESC', [params.id]);
  return NextResponse.json({ ok: true, webhooks: rows });
}

// إنشاء ويبهوك: events = قائمة مفصولة بفواصل (أو * للكل). السر بيتولّد هنا وبيظهر مرة واحدة.
export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const url = str(b.url, 500);
  let parsed;
  try { parsed = new URL(url); } catch { return bad('رابط غير صالح'); }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return bad('الرابط لازم http/https');
  const events = str(b.events, 300) || '*';
  const secret = crypto.randomBytes(24).toString('hex');
  const { rows: [row] } = await q(
    'INSERT INTO webhooks(guild_id,url,events,secret) VALUES($1,$2,$3,$4) RETURNING id, url, events, active, created_at',
    [params.id, url, events, secret]);
  return NextResponse.json({ ok: true, secret, ...row });
}

// تفعيل/تعطيل ويبهوك {id, active}
export async function PATCH(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const id = Number(b.id);
  if (!Number.isFinite(id) || id <= 0) return bad('id غير صالح');
  const r = await q('UPDATE webhooks SET active=$3 WHERE id=$1 AND guild_id=$2', [id, params.id, !!b.active]);
  if (!r.rowCount) return bad('الويبهوك مش موجود', 404);
  return NextResponse.json({ ok: true });
}

// حذف ويبهوك (?id= أو {id} في الجسم)
export async function DELETE(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  let id = new URL(req.url).searchParams.get('id');
  if (!id) { try { id = (await req.json())?.id; } catch { /* ignore */ } }
  id = Number(id);
  if (!Number.isFinite(id) || id <= 0) return bad('id غير صالح');
  const r = await q('DELETE FROM webhooks WHERE id=$1 AND guild_id=$2', [id, params.id]);
  if (!r.rowCount) return bad('الويبهوك مش موجود', 404);
  return NextResponse.json({ ok: true });
}
