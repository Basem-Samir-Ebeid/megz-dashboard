import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { getSession, hasGuild } from '@/lib/session';

export const dynamic = 'force-dynamic';
const MAX_FILES = 10, MAX_BYTES = 12 * 1024 * 1024, MAX_TOTAL = 40 * 1024 * 1024, MAX_SECONDS = 300, CHUNK_MAX = 2 * 1024 * 1024;
// نفس نظام صوت الدخول: الملفات الكبيرة بتتبعت على أجزاء (حد Vercel للطلب الواحد 4.5 ميجا)
const OK_MIME = /^audio\/(mpeg|mp3|ogg|wav|x-wav|wave|webm|mp4|x-m4a|aac)$/;

async function ensure() {
  await q(`CREATE TABLE IF NOT EXISTS adhan_audio (id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, name TEXT NOT NULL, mime TEXT, size INTEGER, seconds NUMERIC, data BYTEA NOT NULL, created_by TEXT, created_at TIMESTAMPTZ DEFAULT now(), done BOOLEAN DEFAULT true)`);
  await q("DELETE FROM adhan_audio WHERE done=false AND created_at < now() - interval '1 hour'");
}

// تنظيف الملفات المكتملة القديمة اللي مش مربوطة بأي موعد أذان (أقدم من يوم)
async function sweep(gid) {
  const { rows: cfg } = await q('SELECT config::text AS t FROM service_config WHERE guild_id=$1', [gid]);
  const used = cfg.map((r) => r.t || '').join(' ');
  const { rows: old } = await q("SELECT id FROM adhan_audio WHERE guild_id=$1 AND done IS NOT FALSE AND created_at < NOW() - INTERVAL '1 day'", [gid]);
  const dead = old.map((r) => r.id).filter((id) => !used.includes(`"adhan_audio":"${id}"`) && !used.includes(`"adhan_audio":${id}`));
  if (dead.length) await q('DELETE FROM adhan_audio WHERE guild_id=$1 AND id = ANY($2::int[])', [gid, dead]);
}

// GET ?audio=ID: تحميل الملف للمعاينة في المتصفح. من غيره: قايمة الملفات
export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const sp = new URL(req.url).searchParams;
  if (sp.has('audio')) {
    const s = await getSession();
    if (!s || !hasGuild(s, params.id)) return bad('مش مسموح', 403);
    const { rows: [t] } = await q('SELECT data, mime FROM adhan_audio WHERE id=$1 AND guild_id=$2 AND done IS NOT FALSE', [Number(sp.get('audio')) || 0, params.id]);
    if (!t) return bad('مش موجود', 404);
    return new NextResponse(t.data, { headers: { 'Content-Type': t.mime || 'audio/mpeg', 'Cache-Control': 'private, max-age=300' } });
  }
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await ensure();
  const { rows: files } = await q('SELECT id, name, mime, size, seconds FROM adhan_audio WHERE guild_id=$1 AND done IS NOT FALSE ORDER BY id', [params.id]);
  return NextResponse.json({ ok: true, files });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await ensure();
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const op = b.op;

  if (op === 'start_track') {
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) return bad('اكتب اسم للملف');
    const mime = String(b.mime || '').toLowerCase();
    if (!OK_MIME.test(mime)) return bad('نوع الملف مش مدعوم. استخدم mp3 أو ogg أو wav أو m4a.');
    const size = Number(b.size), seconds = Number(b.seconds);
    if (!Number.isFinite(size) || size <= 0) return bad('الملف فاضي');
    if (size > MAX_BYTES) return bad(`الملف أكبر من ${MAX_BYTES / 1048576} ميجا (أقصى حد).`);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS + 0.5) return bad('الأذان لازم يكون 5 دقايق أو أقل.');
    await sweep(params.id);
    const { rows: [c] } = await q('SELECT COUNT(*)::int AS c, COALESCE(SUM(size),0)::bigint AS total FROM adhan_audio WHERE guild_id=$1 AND done IS NOT FALSE', [params.id]);
    if (c.c >= MAX_FILES) return bad(`الحد الأقصى ${MAX_FILES} ملف أذان.`);
    if (Number(c.total) + size > MAX_TOTAL) return bad(`مساحة الملفات الكلية وصلت ${MAX_TOTAL / 1048576} ميجا. احذف ملف قديم.`);
    const { rows: [t] } = await q("INSERT INTO adhan_audio(guild_id,name,mime,size,seconds,data,created_by,done) VALUES($1,$2,$3,0,$4,''::bytea,$5,false) RETURNING id", [params.id, name, mime, seconds, g.session.user.id]);
    return NextResponse.json({ ok: true, id: t.id, chunk: 1.5 * 1024 * 1024 });
  }
  if (op === 'track_chunk') {
    let buf;
    try { buf = Buffer.from(String(b.data || ''), 'base64'); } catch { return bad('جزء تالف'); }
    if (!buf.length || buf.length > CHUNK_MAX) return bad('حجم الجزء غلط');
    const off = Number(b.offset);
    const { rowCount } = await q('UPDATE adhan_audio SET data = data || $3, size = size + $4 WHERE id=$1 AND guild_id=$2 AND done=false AND created_by=$5 AND size=$6 AND size + $4 <= $7', [Number(b.track_id) || 0, params.id, buf, buf.length, g.session.user.id, off, MAX_BYTES]);
    if (!rowCount) return bad('الرفع اتلخبط، جرّب تاني.');
    return NextResponse.json({ ok: true });
  }
  if (op === 'finish_track') {
    const tid = Number(b.track_id) || 0;
    const { rows: [t] } = await q('SELECT id, name, size FROM adhan_audio WHERE id=$1 AND guild_id=$2 AND done=false AND created_by=$3', [tid, params.id, g.session.user.id]);
    if (!t || t.size !== Number(b.size)) { if (t) await q('DELETE FROM adhan_audio WHERE id=$1', [t.id]); return bad('الملف مكملش رفع صح، جرّب تاني.'); }
    await q('UPDATE adhan_audio SET done=true WHERE id=$1', [t.id]);
    await logActivity(params.id, g.session.user, 'prayer', `رفع أذان مخصوص: ${t.name}`);
    return NextResponse.json({ ok: true, id: t.id });
  }
  if (op === 'delete') {
    const tid = Number(b.track_id) || 0;
    const { rows: [t] } = await q('SELECT id, name FROM adhan_audio WHERE id=$1 AND guild_id=$2', [tid, params.id]);
    if (!t) return bad('الملف مش موجود', 404);
    await q('DELETE FROM adhan_audio WHERE id=$1 AND guild_id=$2', [t.id, params.id]);
    await logActivity(params.id, g.session.user, 'prayer', `حذف أذان مخصوص: ${t.name}`);
    return NextResponse.json({ ok: true });
  }
  return bad('عملية غير معروفة');
}
