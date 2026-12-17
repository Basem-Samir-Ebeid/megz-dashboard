import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getChannels } from '@/lib/discord';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// جسر الداشبورد ← البوت: بنسجل أمر في bot_commands والبوت بينفّذه (خلال ثواني).
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, undefined, 'send');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const channel = String(b.channel_id || '');
  if (!/^\d{17,20}$/.test(channel)) return bad('اختار روم');
  const content = String(b.content || '').trim().slice(0, 1900);
  const e = b.embed && typeof b.embed === 'object' ? b.embed : null;
  const title = String(e?.title || '').trim().slice(0, 250);
  const description = String(e?.description || '').trim().slice(0, 3500);
  const footer = String(e?.footer || '').trim().slice(0, 200);
  const color = /^#?[0-9a-fA-F]{6}$/.test(String(e?.color || '')) ? String(e.color).replace('#', '') : '6c63ff';
  const pin = b.pin === true;
  if (!content && !title && !description) return bad('اكتب رسالة الأول');
  const chans = await getChannels(params.id);
  // الرومات الصوتية (2) ليها شات نصي فالبوت يقدر ينشر فيها كمان (صفحة فحص الرومات بتستخدمها)
  if (chans && !chans.some((c) => c.id === channel && (c.type === 0 || c.type === 5 || c.type === 2))) return bad('الروم ده مش تابع للسيرفر أو مش روم كتابة');
  const { rowCount } = await q("SELECT 1 FROM bot_commands WHERE guild_id=$1 AND status IN ('pending','running') HAVING COUNT(*) >= 5", [params.id]);
  if (rowCount) return bad('فيه أوامر كتير بانتظار التنفيذ، استنى شوية.');
  const payload = { channel_id: channel, content, embed: title || description ? { title, description, color, ...(footer ? { footer } : {}) } : null, ...(pin ? { pin: true } : {}) };
  const { rows: [r] } = await q(
    "INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,'send_message',$2,$3,$4) RETURNING id",
    [params.id, JSON.stringify(payload), g.session.user.id, g.session.user.name || null]);
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
  await logActivity(params.id, g.session.user, 'bridge', 'إرسال رسالة عن طريق البوت');
  return NextResponse.json({ ok: true, id: r.id });
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, undefined, 'send');
  if (g.res) return g.res;
  const { rows } = await q('SELECT id, kind, status, result, created_at, done_at FROM bot_commands WHERE guild_id=$1 ORDER BY id DESC LIMIT 15', [params.id]);
  return NextResponse.json({ ok: true, commands: rows });
}
