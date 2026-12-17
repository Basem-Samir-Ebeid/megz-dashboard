import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { searchMembers, getMember, avatarOf, iconUrl } from '@/lib/discord';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;

// تشغيل دخلة يدويًا في أي سيرفر البوت فيه: الصفحة دي جوه خدمة «صوت الدخول» لسيرفر
// المالك مدير فيه (guard على سيرفر الصفحة)، والسيرفر الهدف أي سيرفر في bot_guilds.
// التنفيذ بيتم عن طريق جسر bot_commands (نفس نمط تحكم الموسيقى): entrance_voice
// بيجيب اللي في الرومات الصوتية دلوقتي، و entrance_play بيشغّل المقطع مرة واحدة.

async function botGuild(t) {
  if (!ID.test(String(t || ''))) return null;
  const { rows: [g] } = await q('SELECT guild_id, name FROM bot_guilds WHERE guild_id=$1', [String(t)]);
  return g || null;
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'entrance');
  if (g.res) return g.res;
  const sp = new URL(req.url).searchParams;

  // متابعة نتيجة أمر جسر اتبعت من نفس المستخدم
  if (sp.has('cmd')) {
    const cid = Number(sp.get('cmd')) || 0;
    const { rows: [c] } = await q("SELECT id, kind, status, result FROM bot_commands WHERE id=$1 AND kind LIKE 'entrance_%' AND created_by=$2", [cid, g.session.user.id]);
    if (!c) return bad('الأمر مش موجود', 404);
    return NextResponse.json({ ok: true, command: c });
  }

  const t = sp.get('guild');
  if (t) {
    const bg = await botGuild(t);
    if (!bg) return bad('البوت مش موجود في السيرفر ده', 404);
    // بحث أعضاء في السيرفر الهدف (بتوكن البوت)
    if (sp.has('q')) {
      const s = (sp.get('q') || '').trim().slice(0, 40);
      if (s.length < 2 && !ID.test(s)) return NextResponse.json({ members: [] });
      const r = ID.test(s) ? await getMember(t, s) : await searchMembers(t, s);
      if (!r.ok) return bad(r.status === 404 ? 'مفيش عضو بالـ ID ده في السيرفر.' : 'البحث فشل. تأكد إن البوت معاه Server Members Intent.', r.status === 404 ? 404 : 502);
      const list = ID.test(s) ? [r.data] : r.data || [];
      return NextResponse.json({ members: list.filter((m) => m?.user && !m.user.bot).map((m) => ({ id: m.user.id, name: m.nick || m.user.global_name || m.user.username, username: m.user.username, avatar: avatarOf(m.user) })) });
    }
    // مقاطع السيرفر الهدف (المقاطع متخزنة لكل سيرفر لوحده)
    const { rows: tracks } = await q('SELECT id, name, seconds FROM entrance_tracks WHERE guild_id=$1 AND done IS NOT FALSE ORDER BY id', [t]);
    return NextResponse.json({ ok: true, tracks });
  }

  // قايمة كل السيرفرات اللي البوت فيها
  const [{ rows: guilds }, { rows: [bot] }] = await Promise.all([
    q('SELECT guild_id, name, icon, member_count FROM bot_guilds ORDER BY name'),
    q("SELECT (last_heartbeat > NOW() - interval '90 seconds') AS online FROM bot_status WHERE id=1"),
  ]);
  return NextResponse.json({
    ok: true,
    online: !!bot?.online,
    guilds: guilds.map((x) => ({ id: x.guild_id, name: x.name, members: x.member_count, icon: x.icon ? iconUrl(x.guild_id, x.icon) : null })),
  });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'entrance');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const bg = await botGuild(b.guild_id);
  if (!bg) return bad('اختار سيرفر البوت موجود فيه', 404);

  const { rows: [c] } = await q("SELECT COUNT(*)::int AS n FROM bot_commands WHERE guild_id=$1 AND status IN ('pending','running')", [bg.guild_id]);
  if (c.n >= 10) return bad('فيه أوامر كتير بانتظار التنفيذ، استنى شوية.');

  if (b.op === 'voice') {
    const { rows: [r] } = await q(
      "INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,'entrance_voice','{}',$2,$3) RETURNING id",
      [bg.guild_id, g.session.user.id, g.session.user.name || null]);
    try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
    return NextResponse.json({ ok: true, id: r.id });
  }

  if (b.op === 'play') {
    const uid = String(b.user_id || '');
    if (!ID.test(uid)) return bad('اختار عضو الأول');
    const tid = Number(b.track_id) || 0;
    const { rows: [t] } = await q('SELECT id, name FROM entrance_tracks WHERE id=$1 AND guild_id=$2 AND done IS NOT FALSE', [tid, bg.guild_id]);
    if (!t) return bad('المقطع مش موجود في السيرفر ده', 404);
    const { rows: [r] } = await q(
      "INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,'entrance_play',$2,$3,$4) RETURNING id",
      [bg.guild_id, JSON.stringify({ user_id: uid, track_id: tid }), g.session.user.id, g.session.user.name || null]);
    try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
    await logActivity(bg.guild_id, g.session.user, 'entrance', `تشغيل دخلة يدويًا من اللوحة: «${t.name}»`);
    return NextResponse.json({ ok: true, id: r.id });
  }

  return bad('عملية غير معروفة');
}
