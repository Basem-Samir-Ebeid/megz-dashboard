import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { avatarOf, searchMembers, getMember } from '@/lib/discord';
import { getStaffCfg, sendStaffDm } from '@/lib/staffdm';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;

export async function GET(req, { params }) {
  const g = await guard(req, params.id, null, 'staffdm');
  if (g.res) return g.res;
  const sp = new URL(req.url).searchParams;
  const search = (sp.get('q') || '').trim().slice(0, 40);
  if (sp.has('q')) {
    if (search.length < 2 && !ID.test(search)) return NextResponse.json({ members: [] });
    const r = ID.test(search) ? await getMember(params.id, search) : await searchMembers(params.id, search);
    if (!r.ok) return bad(r.status === 404 ? 'مفيش عضو بالـ ID ده في السيرفر.' : 'البحث فشل. تأكد إن البوت معاه Server Members Intent.', r.status === 404 ? 404 : 502);
    const list = ID.test(search) ? [r.data] : r.data || [];
    return NextResponse.json({ members: list.filter((m) => m?.user && !m.user.bot).map((m) => ({ id: m.user.id, name: m.nick || m.user.global_name || m.user.username, username: m.user.username, avatar: avatarOf(m.user) })) });
  }
  const tid = Number(sp.get('thread'));
  if (tid) {
    const { rows: [t] } = await q('SELECT id FROM staffdm_threads WHERE id=$1 AND guild_id=$2', [tid, params.id]);
    if (!t) return bad('مش موجود', 404);
    const { rows } = await q('SELECT dir, author_name, content, at FROM staffdm_msgs WHERE thread_id=$1 ORDER BY id LIMIT 200', [tid]);
    return NextResponse.json({ ok: true, messages: rows });
  }
  const { rows } = await q(`SELECT id, user_id, user_name, staff_name, subject, status, created_at, expires_at, last_reply_at, source,
    CASE WHEN status IN ('waiting','replied') AND expires_at < now() THEN 'expired' ELSE status END AS shown
    FROM staffdm_threads WHERE guild_id=$1 ORDER BY id DESC LIMIT 40`, [params.id]);
  const cfg = await getStaffCfg(params.id);
  return NextResponse.json({ ok: true, threads: rows, enabled: cfg.enabled === true && /^\d{17,20}$/.test(cfg.staff_channel || ''), default_hours: cfg.default_hours || 48, display_name: cfg.display_name || 'فريق الإدارة' });
}

export async function POST(req, { params }) {
  const g = await guard(req, params.id, null, 'staffdm');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const cfg = await getStaffCfg(params.id);
  if (cfg.enabled !== true || !ID.test(cfg.staff_channel || '')) return bad('فعّل خدمة «رسائل الإدارة» وحدد روم الإدارة الأول من صفحة الخدمة.');
  const uid = String(b.user_id || '');
  if (!ID.test(uid)) return bad('اختار العضو');
  const message = String(b.message || '').trim().slice(0, 1800);
  if (!message) return bad('اكتب الرسالة');
  const me = g.session.user;
  const { rows: [lim] } = await q("SELECT COUNT(*)::int AS c FROM staffdm_threads WHERE guild_id=$1 AND staff_id=$2 AND created_at > now() - interval '1 hour'", [params.id, me.id]);
  if (lim.c >= 30) return bad('وصلت للحد (30 رسالة في الساعة). استنى شوية.', 429);
  const m = await getMember(params.id, uid);
  if (!m.ok || !m.data?.user) return bad('العضو مش موجود في السيرفر.', 404);
  if (m.data.user.bot) return bad('مينفعش تبعت لبوت.');
  const { rows: [guild] } = await q('SELECT guild_id, name, icon FROM bot_guilds WHERE guild_id=$1', [params.id]);
  const r = await sendStaffDm({ guild, cfg, user: m.data.user, staff: { id: me.id, name: me.name }, subject: b.subject, message, hours: b.hours, display: b.display });
  if (!r.ok) return bad(r.error, 502);
  await logActivity(params.id, g.session.user, 'staffdm', `رسالة رسمية S-${r.id} لـ ${m.data.user.username}`);
  return NextResponse.json({ ok: true, id: r.id });
}
