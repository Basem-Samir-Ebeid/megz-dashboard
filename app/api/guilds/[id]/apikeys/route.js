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

// قائمة المفاتيح (من غير الهاشات ولا النص الأصلي أبدًا)
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  const { rows } = await q(
    'SELECT id, name, scopes, created_by, created_at, last_used_at FROM api_keys WHERE guild_id=$1 ORDER BY id DESC', [params.id]);
  return NextResponse.json({ ok: true, keys: rows });
}

// إنشاء مفتاح: النص الأصلي بيظهر مرة واحدة بس في الرد ده، وبيتخزن هاشه بس
export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const name = str(b.name, 60) || 'مفتاح';
  const scopes = str(b.scopes, 60) || 'read';
  const plain = `megz_${crypto.randomBytes(32).toString('hex')}`;
  const hash = crypto.createHash('sha256').update(plain).digest('hex');
  const { rows: [row] } = await q(
    'INSERT INTO api_keys(guild_id,name,key_hash,scopes,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id, name, scopes, created_at',
    [params.id, name, hash, scopes, g.s.user.id]);
  return NextResponse.json({ ok: true, key: plain, ...row });
}

// إلغاء مفتاح (?id= أو {id} في الجسم)
export async function DELETE(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  let id = new URL(req.url).searchParams.get('id');
  if (!id) { try { id = (await req.json())?.id; } catch { /* ignore */ } }
  id = Number(id);
  if (!Number.isFinite(id) || id <= 0) return bad('id غير صالح');
  const r = await q('DELETE FROM api_keys WHERE id=$1 AND guild_id=$2', [id, params.id]);
  if (!r.rowCount) return bad('المفتاح مش موجود', 404);
  return NextResponse.json({ ok: true });
}
