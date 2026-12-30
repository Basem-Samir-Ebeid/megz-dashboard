import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { enqueueBotCommand } from '@/lib/botCommands';
import { ensureExtras, primePlus, cleanProfile } from '@/lib/guildExtras';

export const dynamic = 'force-dynamic';

// بروفايل البوت داخل سيرفر واحد (اسم/صورة/غلاف/بايو) — ميزة Prime فأعلى.
// ملحوظة: خدمة «مظهر البوت» الحالية (appearance) بتغطي الاسم/الصورة/الغلاف بالرفع،
// لكن من غير بايو ولا روابط ولا بوابة Prime صريحة ولا حفظ للقيم — دي البطاقة الكاملة.
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await ensureExtras();
  const [gate, { rows }] = await Promise.all([
    primePlus(params.id),
    q('SELECT nick, avatar_url, banner_url, bio, updated_at FROM guild_bot_profile WHERE guild_id=$1', [params.id]),
  ]);
  return NextResponse.json({
    ok: true, prime_plus: gate.ok, plan: gate.plan,
    profile: rows[0] || { nick: '', avatar_url: '', banner_url: '', bio: '' },
  });
}

// POST {nick?, avatar_url?, banner_url?, bio?} — حقل فاضي = مسح ورجوع للافتراضي.
// التطبيق عند البوت (PATCH guilds/{id}/members/@me) بعد التحقق إنه أدمن/مالك.
export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await ensureExtras();
  const gate = await primePlus(params.id);
  if (!gate.ok) {
    return bad('👑 بروفايل البوت المخصص متاح لخطة Prime فأعلى (200 جنيه/شهر).', 402);
  }
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const { value, error } = cleanProfile(body || {});
  if (error) return bad(error);
  const gid = params.id;
  const user = g.session.user;
  // نحفظ القيم المرسلة بس (باقي الحقول زي ما هي) عشان البطاقة تعرض الحالي دايمًا
  const { rows: [cur] } = await q('SELECT * FROM guild_bot_profile WHERE guild_id=$1', [gid]);
  const next = {
    nick: cur?.nick || '', avatar_url: cur?.avatar_url || '',
    banner_url: cur?.banner_url || '', bio: cur?.bio || '', ...value,
  };
  await q(
    `INSERT INTO guild_bot_profile(guild_id, nick, avatar_url, banner_url, bio, updated_by, updated_at)
     VALUES($1,$2,$3,$4,$5,$6,NOW())
     ON CONFLICT (guild_id) DO UPDATE SET nick=EXCLUDED.nick, avatar_url=EXCLUDED.avatar_url,
       banner_url=EXCLUDED.banner_url, bio=EXCLUDED.bio, updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
    [gid, next.nick, next.avatar_url, next.banner_url, next.bio, user.id]);
  const cmdId = await enqueueBotCommand(gid, 'bot_profile_apply', value, user.id, user.name || null);
  await logActivity(gid, user, 'bot_profile',
    `تحديث بروفايل البوت في السيرفر (${Object.keys(value).join('، ')})`);
  return NextResponse.json({ ok: true, command_id: cmdId, profile: next });
}
