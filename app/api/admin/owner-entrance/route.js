import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';

// دخلة المالك العالمية: مقطع واحد للمالك نفسه، بيشتغل لما يدخل أي روم صوتي في أي سيرفر
// البوت موجود فيه — بغض النظر عن إعدادات خدمة صوت الدخول في السيرفر ده.
// التخزين: جدول owner_entrance — صف id=1 هو المقطع الحي، وصف id=2 مرحلة رفع مؤقتة
// (الملفات الكبيرة بتترفع على أجزاء لأن حد Vercel للطلب الواحد 4.5 ميجا — نفس نمط مقاطع الدخول).
const MAX_BYTES = 12 * 1024 * 1024, MAX_SECONDS = 180, CHUNK_MAX = 2 * 1024 * 1024;
const OK_MIME = /^audio\/(mpeg|mp3|ogg|wav|x-wav|wave|webm|mp4|x-m4a|aac)$/;
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

async function auth(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return { res: bad('للمالك فقط', 403) };
  if (!(await gateOk(s.id))) return { res: bad('سجّل دخول Admin الأول', 401) };
  return { session: s };
}

const audit = (s, summary) => q('INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
  ['owner_entrance', s.user.id, s.user.name || null, summary]).catch(() => {});

export async function GET(req) {
  const a = await auth(req);
  if (a.res) return a.res;
  await ensure();
  const sp = new URL(req.url).searchParams;
  if (sp.has('audio')) {
    const { rows: [t] } = await q('SELECT data, mime FROM owner_entrance WHERE id=1 AND done IS NOT FALSE AND data IS NOT NULL');
    if (!t) return bad('مفيش مقطع', 404);
    return new NextResponse(t.data, { headers: { 'Content-Type': t.mime || 'audio/mpeg', 'Cache-Control': 'private, max-age=300' } });
  }
  const { rows: [t] } = await q('SELECT enabled, name, mime, size, seconds, updated_at, (data IS NOT NULL) AS has_clip FROM owner_entrance WHERE id=1 AND done IS NOT FALSE');
  return NextResponse.json({
    ok: true,
    enabled: !!(t && t.enabled && t.has_clip),
    has_clip: !!(t && t.has_clip),
    name: t?.name || null,
    mime: t?.mime || null,
    size: t ? Number(t.size) || 0 : 0,
    seconds: t?.seconds != null ? Number(t.seconds) : null,
    updated_at: t?.updated_at || null,
  });
}

export async function POST(req) {
  const a = await auth(req);
  if (a.res) return a.res;
  const s = a.session;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensure();
  const op = b.op;

  if (op === 'start') {
    const name = String(b.name || '').trim().slice(0, 60) || 'دخلة المالك';
    const mime = String(b.mime || '').toLowerCase();
    if (!OK_MIME.test(mime)) return bad('نوع الملف مش مدعوم. استخدم mp3 أو ogg أو wav أو m4a.');
    const size = Number(b.size), seconds = Number(b.seconds);
    if (!Number.isFinite(size) || size <= 0) return bad('الملف فاضي');
    if (size > MAX_BYTES) return bad(`الملف أكبر من ${MAX_BYTES / 1048576} ميجا (أقصى حد).`);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS + 0.5) return bad(`المقطع لازم يكون ${MAX_SECONDS / 60} دقايق أو أقل.`);
    await q(`INSERT INTO owner_entrance(id,enabled,name,mime,size,seconds,data,done,created_by,updated_at)
             VALUES(2,false,$1,$2,0,$3,''::bytea,false,$4,now())
             ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, mime=EXCLUDED.mime, size=0, seconds=EXCLUDED.seconds, data=''::bytea, done=false, created_by=EXCLUDED.created_by, updated_at=now()`,
      [name, mime, seconds, s.user.id]);
    return NextResponse.json({ ok: true, chunk: 1.5 * 1024 * 1024 });
  }
  if (op === 'chunk') {
    let buf;
    try { buf = Buffer.from(String(b.data || ''), 'base64'); } catch { return bad('جزء تالف'); }
    if (!buf.length || buf.length > CHUNK_MAX) return bad('حجم الجزء غلط');
    const off = Number(b.offset);
    const { rowCount } = await q('UPDATE owner_entrance SET data = data || $1, size = size + $2 WHERE id=2 AND done=false AND created_by=$3 AND size=$4 AND size + $2 <= $5',
      [buf, buf.length, s.user.id, off, MAX_BYTES]);
    if (!rowCount) return bad('الرفع اتلخبط، جرّب تاني.');
    return NextResponse.json({ ok: true });
  }
  if (op === 'finish') {
    const { rows: [t] } = await q('SELECT id, name, size FROM owner_entrance WHERE id=2 AND done=false AND created_by=$1', [s.user.id]);
    if (!t || t.size !== Number(b.size)) { if (t) await q('DELETE FROM owner_entrance WHERE id=2'); return bad('الملف مكملش رفع صح، جرّب تاني.'); }
    await q(`INSERT INTO owner_entrance(id,enabled,name,mime,size,seconds,data,done,created_by,updated_at)
             SELECT 1, COALESCE((SELECT enabled FROM owner_entrance WHERE id=1), false), name, mime, size, seconds, data, true, created_by, now() FROM owner_entrance WHERE id=2
             ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, mime=EXCLUDED.mime, size=EXCLUDED.size, seconds=EXCLUDED.seconds, data=EXCLUDED.data, done=true, created_by=EXCLUDED.created_by, updated_at=now()`);
    await q('DELETE FROM owner_entrance WHERE id=2');
    await audit(s, `رفع/استبدال مقطع دخلة المالك العالمية: ${t.name}`);
    return NextResponse.json({ ok: true });
  }
  if (op === 'set_enabled') {
    const on = !!b.enabled;
    if (on) {
      const { rows: [t] } = await q('SELECT (data IS NOT NULL) AS has_clip FROM owner_entrance WHERE id=1 AND done IS NOT FALSE');
      if (!t || !t.has_clip) return bad('ارفع مقطع الأول وبعدين فعّل الدخلة.');
    }
    await q(`INSERT INTO owner_entrance(id,enabled,done,updated_at) VALUES(1,$1,true,now())
             ON CONFLICT (id) DO UPDATE SET enabled=EXCLUDED.enabled, updated_at=now()`, [on]);
    await audit(s, `${on ? 'تفعيل' : 'إيقاف'} دخلة المالك العالمية`);
    return NextResponse.json({ ok: true });
  }
  if (op === 'delete') {
    const { rows: [t] } = await q('SELECT name FROM owner_entrance WHERE id=1');
    await q('DELETE FROM owner_entrance WHERE id IN (1,2)');
    await audit(s, `حذف مقطع دخلة المالك العالمية${t?.name ? `: ${t.name}` : ''}`);
    return NextResponse.json({ ok: true });
  }
  return bad('عملية غير معروفة');
}
