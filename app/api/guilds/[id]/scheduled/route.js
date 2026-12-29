import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getChannels } from '@/lib/discord';
import { logActivity } from '@/lib/platform';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, undefined, 'scheduled');
  if (g.res) return g.res;
  const { rows } = await q("SELECT id, channel_id, content, embed, run_at, repeat, status, result, last_run FROM scheduled_messages WHERE guild_id=$1 AND status <> 'deleted' ORDER BY (status='active') DESC, run_at DESC LIMIT 60", [params.id]);
  return NextResponse.json({ ok: true, items: rows });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, undefined, 'scheduled');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (b.action === 'cancel') {
    await q("UPDATE scheduled_messages SET status='deleted' WHERE id=$1 AND guild_id=$2", [Number(b.id), params.id]);
    await notifyConfig(params.id, 'scheduled');
    return NextResponse.json({ ok: true });
  }
  const channel = String(b.channel_id || '');
  if (!/^\d{17,20}$/.test(channel)) return bad('اختار روم');
  const content = String(b.content || '').trim().slice(0, 1900);
  const title = String(b.title || '').trim().slice(0, 250);
  const description = String(b.description || '').trim().slice(0, 3500);
  const color = /^#?[0-9a-fA-F]{6}$/.test(String(b.color || '')) ? String(b.color).replace('#', '') : '6c63ff';
  if (!content && !title && !description) return bad('اكتب الرسالة');
  const when = new Date(b.run_at);
  if (isNaN(when) || when.getTime() < Date.now() - 60000) return bad('اختار ميعاد في المستقبل');
  if (when.getTime() > Date.now() + 366 * 864e5) return bad('الميعاد بعيد قوي (أقصى حاجة سنة)');
  const repeat = ['none', 'daily', 'weekly'].includes(b.repeat) ? b.repeat : 'none';
  const chans = await getChannels(params.id);
  if (chans && !chans.some((c) => c.id === channel && (c.type === 0 || c.type === 5))) return bad('الروم ده مش تابع للسيرفر');
  const { rows: [c] } = await q("SELECT COUNT(*)::int AS n FROM scheduled_messages WHERE guild_id=$1 AND status='active'", [params.id]);
  if (c.n >= 25) return bad('وصلت الحد الأقصى (25 رسالة مجدولة).');
  await q('INSERT INTO scheduled_messages(guild_id,channel_id,content,embed,run_at,repeat,created_by) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [params.id, channel, content, title || description ? JSON.stringify({ title, description, color }) : null, when, repeat, g.session.user.id]);
  await notifyConfig(params.id, 'scheduled');
  await logActivity(params.id, g.session.user, 'bridge', 'جدولة رسالة');
  return NextResponse.json({ ok: true });
}
