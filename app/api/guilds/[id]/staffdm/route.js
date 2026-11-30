import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { avatarOf, searchMembers, getMember, listMembers } from '@/lib/discord';
import { getStaffCfg, sendStaffDm } from '@/lib/staffdm';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;
const MAXPICK = 25, MAXLIST = 5000;
const cache = new Map();
const view = (m) => ({ id: m.user.id, name: m.nick || m.user.global_name || m.user.username, username: m.user.username, avatar: avatarOf(m.user) });
async function allMembers(gid) {
  const c = cache.get(gid);
  if (c && Date.now() - c.t < 60000) return c;
  let out = [], after = '', truncated = false;
  for (let i = 0; i < MAXLIST / 1000; i++) {
    const r = await listMembers(gid, after);
    if (!r.ok) { if (!out.length) return { error: true }; break; }
    const page = r.data || [];
    out = out.concat(page.filter((m) => m?.user && !m.user.bot));
    if (page.length < 1000) break;
    after = page[page.length - 1].user.id;
    if (i === MAXLIST / 1000 - 1) truncated = true;
  }
  const v = { t: Date.now(), members: out.map(view).sort((a, b) => a.name.localeCompare(b.name)), truncated };
  cache.set(gid, v);
  return v;
}

export async function GET(req, { params }) {
  const g = await guard(req, params.id, null, 'staffdm');
  if (g.res) return g.res;
  const sp = new URL(req.url).searchParams;
  if (sp.has('list')) {
    const a = await allMembers(params.id);
    if (a.error) return bad('تعذّر تحميل الأعضاء. تأكد إن البوت معاه Server Members Intent.', 502);
    return NextResponse.json({ members: a.members, truncated: a.truncated });
  }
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
  const ids = [...new Set((Array.isArray(b.user_ids) ? b.user_ids : [b.user_id]).map(String))].filter((x) => ID.test(x));
  if (!ids.length) return bad('اختار عضو واحد على الأقل');
  if (ids.length > MAXPICK) return bad(`الحد الأقصى ${MAXPICK} عضو في المرة.`);
  const message = String(b.message || '').trim().slice(0, 1800);
  if (!message) return bad('اكتب الرسالة');
  const me = g.session.user;
  const { rows: [lim] } = await q("SELECT COUNT(*)::int AS c FROM staffdm_threads WHERE guild_id=$1 AND staff_id=$2 AND created_at > now() - interval '1 hour'", [params.id, me.id]);
  if (lim.c + ids.length > 60) return bad(`وصلت للحد (60 رسالة في الساعة، باقي ${Math.max(0, 60 - lim.c)}). استنى شوية.`, 429);
  const { rows: [guild] } = await q('SELECT guild_id, name, icon FROM bot_guilds WHERE guild_id=$1', [params.id]);
  const results = [];
  for (let k = 0; k < ids.length; k++) {
    const uid = ids[k];
    if (k) await new Promise((r) => setTimeout(r, 400));
    try {
      const m = await getMember(params.id, uid);
      if (!m.ok || !m.data?.user) { results.push({ id: uid, name: uid, ok: false, error: 'العضو مش موجود في السيرفر.' }); continue; }
      const nm = m.data.nick || m.data.user.global_name || m.data.user.username;
      if (m.data.user.bot) { results.push({ id: uid, name: nm, ok: false, error: 'ده بوت.' }); continue; }
      const r = await sendStaffDm({ guild, cfg, user: m.data.user, staff: { id: me.id, name: me.name }, subject: b.subject, message, hours: b.hours, display: b.display });
      if (!r.ok) { results.push({ id: uid, name: nm, ok: false, error: r.error }); continue; }
      await logActivity(params.id, g.session.user, 'staffdm', `رسالة رسمية S-${r.id} لـ ${m.data.user.username}`);
      results.push({ id: uid, name: nm, ok: true, tid: r.id });
    } catch (e) { results.push({ id: uid, name: uid, ok: false, error: String(e.message || e).slice(0, 120) }); }
  }
  const okc = results.filter((x) => x.ok).length;
  if (ids.length === 1 && !okc) return bad(results[0].error || 'فشل', results[0].error === 'العضو مش موجود في السيرفر.' ? 404 : 502);
  return NextResponse.json({ ok: okc > 0, sent: okc, failed: results.length - okc, results, id: results.find((x) => x.ok)?.tid });
}
