import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { getMember, avatarOf } from '@/lib/discord';
import { getSession, hasGuild } from '@/lib/session';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;
const MAX_TRACKS = 20, MAX_BYTES = 12 * 1024 * 1024, MAX_TOTAL = 80 * 1024 * 1024, MAX_SECONDS = 180, MAX_USERS = 25, CHUNK_MAX = 2 * 1024 * 1024;
// الملفات الكبيرة بتتبعت على أجزاء (حد Vercel للطلب الواحد 4.5 ميجا): start_track ← track_chunk × N ← finish_track
const OK_MIME = /^audio\/(mpeg|mp3|ogg|wav|x-wav|wave|webm|mp4|x-m4a|aac)$/;

// تحميل الملف للمعاينة في المتصفح (GET ?audio=ID) أو قايمة المقاطع والأشخاص
export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const sp = new URL(req.url).searchParams;
  if (sp.has('audio')) {
    const s = await getSession();
    if (!s || !hasGuild(s, params.id)) return bad('مش مسموح', 403);
    const { rows: [t] } = await q('SELECT data, mime FROM entrance_tracks WHERE id=$1 AND guild_id=$2', [Number(sp.get('audio')) || 0, params.id]);
    if (!t) return bad('مش موجود', 404);
    return new NextResponse(t.data, { headers: { 'Content-Type': t.mime || 'audio/mpeg', 'Cache-Control': 'private, max-age=300' } });
  }
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await q("DELETE FROM entrance_tracks WHERE guild_id=$1 AND done=false AND created_at < now() - interval '1 hour'", [params.id]);
  const { rows: tracks } = await q('SELECT id, name, mime, size, seconds FROM entrance_tracks WHERE guild_id=$1 AND done IS NOT FALSE ORDER BY id', [params.id]);
  const { rows: users } = await q('SELECT user_id, user_name, track_id FROM entrance_users WHERE guild_id=$1 ORDER BY user_name', [params.id]);
  return NextResponse.json({ ok: true, tracks, users });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const op = b.op;
  if (op === 'start_track') {
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) return bad('اكتب اسم للمقطع');
    const mime = String(b.mime || '').toLowerCase();
    if (!OK_MIME.test(mime)) return bad('نوع الملف مش مدعوم. استخدم mp3 أو ogg أو wav أو m4a.');
    const size = Number(b.size), seconds = Number(b.seconds);
    if (!Number.isFinite(size) || size <= 0) return bad('الملف فاضي');
    if (size > MAX_BYTES) return bad(`الملف أكبر من ${MAX_BYTES / 1048576} ميجا (أقصى حد).`);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS + 0.5) return bad(`المقطع لازم يكون ${MAX_SECONDS / 60} دقايق أو أقل.`);
    const { rows: [c] } = await q('SELECT COUNT(*)::int AS c, COALESCE(SUM(size),0)::bigint AS total FROM entrance_tracks WHERE guild_id=$1 AND done IS NOT FALSE', [params.id]);
    if (c.c >= MAX_TRACKS) return bad(`الحد الأقصى ${MAX_TRACKS} مقطع.`);
    if (Number(c.total) + size > MAX_TOTAL) return bad(`مساحة المقاطع الكلية وصلت ${MAX_TOTAL / 1048576} ميجا. احذف مقطع قديم.`);
    const { rows: [t] } = await q("INSERT INTO entrance_tracks(guild_id,name,mime,size,seconds,data,created_by,done) VALUES($1,$2,$3,0,$4,''::bytea,$5,false) RETURNING id", [params.id, name, mime, seconds, g.session.user.id]);
    return NextResponse.json({ ok: true, id: t.id, chunk: 1.5 * 1024 * 1024 });
  }
  if (op === 'track_chunk') {
    let buf;
    try { buf = Buffer.from(String(b.data || ''), 'base64'); } catch { return bad('جزء تالف'); }
    if (!buf.length || buf.length > CHUNK_MAX) return bad('حجم الجزء غلط');
    const off = Number(b.offset);
    const { rowCount } = await q('UPDATE entrance_tracks SET data = data || $3, size = size + $4 WHERE id=$1 AND guild_id=$2 AND done=false AND created_by=$5 AND size=$6 AND size + $4 <= $7', [Number(b.track_id) || 0, params.id, buf, buf.length, g.session.user.id, off, MAX_BYTES]);
    if (!rowCount) return bad('الرفع اتلخبط، جرّب تاني.');
    return NextResponse.json({ ok: true });
  }
  if (op === 'finish_track') {
    const tid2 = Number(b.track_id) || 0;
    const { rows: [t] } = await q('SELECT id, name, size FROM entrance_tracks WHERE id=$1 AND guild_id=$2 AND done=false AND created_by=$3', [tid2, params.id, g.session.user.id]);
    if (!t || t.size !== Number(b.size)) { if (t) await q('DELETE FROM entrance_tracks WHERE id=$1', [t.id]); return bad('الملف مكملش رفع صح، جرّب تاني.'); }
    await q('UPDATE entrance_tracks SET done=true WHERE id=$1', [t.id]);
    await logActivity(params.id, g.session.user, 'entrance', `إضافة مقطع صوت دخول: ${t.name}`);
    return NextResponse.json({ ok: true, id: t.id });
  }
  if (op === 'add_track') {
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) return bad('اكتب اسم للمقطع');
    const mime = String(b.mime || '').toLowerCase();
    if (!OK_MIME.test(mime)) return bad('نوع الملف مش مدعوم. استخدم mp3 أو ogg أو wav أو m4a.');
    let buf;
    try { buf = Buffer.from(String(b.data || ''), 'base64'); } catch { return bad('الملف تالف'); }
    if (!buf.length) return bad('الملف فاضي');
    if (buf.length > CHUNK_MAX) return bad('الملف كبير للرفع المباشر، استخدم الرفع على أجزاء.');
    const seconds = Number(b.seconds);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS + 0.5) return bad(`المقطع لازم يكون ${MAX_SECONDS} ثانية أو أقل.`);
    const { rows: [c] } = await q('SELECT COUNT(*)::int AS c FROM entrance_tracks WHERE guild_id=$1', [params.id]);
    if (c.c >= MAX_TRACKS) return bad(`الحد الأقصى ${MAX_TRACKS} مقطع.`);
    const { rows: [t] } = await q('INSERT INTO entrance_tracks(guild_id,name,mime,size,seconds,data,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id', [params.id, name, mime, buf.length, seconds, buf, g.session.user.id]);
    await logActivity(params.id, g.session.user, 'entrance', `إضافة مقطع صوت دخول: ${name}`);
    return NextResponse.json({ ok: true, id: t.id });
  }
  const tid = Number(b.track_id);
  const { rows: [t] } = tid ? await q('SELECT id, name FROM entrance_tracks WHERE id=$1 AND guild_id=$2', [tid, params.id]) : { rows: [] };
  if (op === 'delete_track') {
    if (!t) return bad('المقطع مش موجود', 404);
    await q('DELETE FROM entrance_users WHERE guild_id=$1 AND track_id=$2', [params.id, t.id]);
    await q('DELETE FROM entrance_tracks WHERE id=$1 AND guild_id=$2', [t.id, params.id]);
    await logActivity(params.id, g.session.user, 'entrance', `حذف مقطع صوت دخول: ${t.name}`);
    return NextResponse.json({ ok: true });
  }
  if (op === 'set_users') {
    if (!t) return bad('المقطع مش موجود', 404);
    const ids = [...new Set((Array.isArray(b.user_ids) ? b.user_ids : []).map(String))].filter((x) => ID.test(x)).slice(0, MAX_USERS);
    if (!ids.length) return bad('اختار شخص واحد على الأقل');
    let n = 0;
    for (const uid of ids) {
      const m = await getMember(params.id, uid);
      if (!m.ok || !m.data?.user || m.data.user.bot) continue;
      const nm = m.data.nick || m.data.user.global_name || m.data.user.username;
      await q('INSERT INTO entrance_users(guild_id,user_id,user_name,track_id) VALUES($1,$2,$3,$4) ON CONFLICT (guild_id,user_id) DO UPDATE SET track_id=EXCLUDED.track_id, user_name=EXCLUDED.user_name', [params.id, uid, nm, t.id]);
      n++;
    }
    if (!n) return bad('مفيش عضو صالح في الاختيار (لازم يكون في السيرفر وغير بوت).');
    await logActivity(params.id, g.session.user, 'entrance', `ربط ${n} شخص بمقطع: ${t.name}`);
    return NextResponse.json({ ok: true, added: n });
  }
  if (op === 'remove_user') {
    const uid = String(b.user_id || '');
    if (!ID.test(uid)) return bad('ID غلط');
    await q('DELETE FROM entrance_users WHERE guild_id=$1 AND user_id=$2', [params.id, uid]);
    await logActivity(params.id, g.session.user, 'entrance', `إزالة شخص من صوت الدخول (${uid})`);
    return NextResponse.json({ ok: true });
  }
  return bad('عملية غير معروفة');
}
