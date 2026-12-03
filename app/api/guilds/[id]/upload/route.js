import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getOrigin } from '@/lib/origin';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_PER_GUILD = 50;

function sniff(b) {
  if (b.length > 12 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 6 && /^GIF8[79]a$/.test(b.toString('latin1', 0, 6))) return 'image/gif';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const m = /^data:image\/(?:png|jpe?g|gif|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body?.dataUrl || '');
  if (!m) return bad('الصورة لازم تكون PNG أو JPG أو GIF أو WEBP.');
  const buf = Buffer.from(m[1], 'base64');
  if (!buf.length || buf.length > MAX_BYTES) return bad('الصورة أكبر من 2MB.');
  const mime = sniff(buf);
  if (!mime) return bad('ملف الصورة غير صالح.');

  // تنظيف الصور القديمة اللي مش مستخدمة في أي إعداد (أقدم من يوم)
  const gid = params.id;
  const { rows: cfg } = await q('SELECT config::text AS t FROM service_config WHERE guild_id=$1', [gid]);
  const used = cfg.map((r) => r.t).join(' ');
  const { rows: old } = await q("SELECT id FROM images WHERE guild_id=$1 AND created_at < NOW() - INTERVAL '1 day'", [gid]);
  const dead = old.map((r) => r.id).filter((id) => !used.includes(id));
  if (dead.length) await q('DELETE FROM images WHERE guild_id=$1 AND id = ANY($2::text[])', [gid, dead]);
  const { rows: [{ n }] } = await q('SELECT COUNT(*)::int AS n FROM images WHERE guild_id=$1', [gid]);
  if (n >= MAX_PER_GUILD) return bad(`وصلت للحد الأقصى (${MAX_PER_GUILD} صورة). امسح استخدام صور قديمة من الإعدادات وجرّب تاني.`);

  const id = crypto.randomBytes(16).toString('hex');
  await q('INSERT INTO images(id,guild_id,mime,size,data) VALUES($1,$2,$3,$4,$5)', [id, gid, mime, buf.length, buf]);
  await logActivity(gid, g.session.user, null, 'رفع صورة');
  return NextResponse.json({ ok: true, url: `${getOrigin(req)}/api/img/${id}` });
}
