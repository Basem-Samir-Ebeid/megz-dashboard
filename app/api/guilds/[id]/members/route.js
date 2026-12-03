import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { allMembers } from '@/lib/memberlist';
import { logActivity } from '@/lib/platform';
import { avatarOf, searchMembers, getMember, getGuildInfo, banMember, kickMember, timeoutMember } from '@/lib/discord';

export const dynamic = 'force-dynamic';

const ID = /^\d{17,20}$/;
const view = (m) => ({
  id: m.user.id, name: m.nick || m.user.global_name || m.user.username, username: m.user.username, avatar: avatarOf(m.user), bot: !!m.user.bot,
  joined_at: m.joined_at, timeout_until: m.communication_disabled_until || null,
});
const MAP_ERR = { 403: 'البوت مش قادر يعمل كده (رتبته لازم تكون أعلى من العضو، ومعاه الصلاحية).', 404: 'العضو مش موجود.' };

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'members');
  if (g.res) return g.res;
  const qy = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 40);
  if (qy.length < 2 && !ID.test(qy)) return NextResponse.json({ members: [] });
  let r = ID.test(qy) ? await getMember(params.id, qy) : await searchMembers(params.id, qy);
  if (!r.ok && ID.test(qy)) { // احتياطي: لو ديسكورد رجّع 404 للعضو بالـ ID، دوّر في قايمة أعضاء السيرفر
    const a = await allMembers(params.id).catch(() => null);
    const f = a?.members?.find((x) => x.id === qy);
    if (f) return NextResponse.json({ members: [{ id: f.id, name: f.name, username: f.username, avatar: f.avatar, bot: false, joined_at: f.joined_at, timeout_until: f.timeout_until }] });
  }
  if (!r.ok) console.error('members lookup', params.id, qy, r.status, r.error);
  if (!r.ok) return bad(r.status === 404 ? `مفيش عضو بالـ ID ده في السيرفر. [${qy} / ${r.error}]` : 'البحث فشل. تأكد إن البوت معاه Server Members Intent.', r.status === 404 ? 404 : 502);
  const list = ID.test(qy) ? [r.data] : r.data || [];
  return NextResponse.json({ members: list.filter((m) => m?.user).map(view) });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'members');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const uid = String(b.user_id || '');
  if (!ID.test(uid)) return bad('ID العضو غلط');
  const reason = `${String(b.reason || '').trim().slice(0, 200) || 'من الداشبورد'} (by ${g.session.user?.name || g.session.user?.id})`;
  if (uid === g.session.user?.id) return bad('مينفعش تنفّذ على نفسك.');
  const info = await getGuildInfo(params.id);
  if (info.ok && info.data?.owner_id === uid) return bad('مينفعش تنفّذ على مالك السيرفر.');
  const m = await getMember(params.id, uid);
  if (m.ok && m.data?.user?.bot && b.action !== 'kick') return bad('ده بوت، الأفضل تطرده بس.');
  const who = m.ok ? `${m.data.user.username} (${uid})` : uid;
  let r, label;
  switch (b.action) {
    case 'ban': r = await banMember(params.id, uid, reason, b.delete_days ? Math.min(7, Math.max(0, Number(b.delete_days) || 0)) * 86400 : 0); label = 'حظر'; break;
    case 'tempban': {
      const hours = Number(b.hours);
      if (!(hours >= 1 / 60 && hours <= 365 * 24)) return bad('حدد مدة الحظر المؤقت (من دقيقة لسنة).');
      const ms = Math.round(hours * 3600000);
      r = await banMember(params.id, uid, `${reason} | tempban`, 0); label = `حظر مؤقت ${hours} ساعة`;
      if (r.ok) {
        await q(`INSERT INTO tempbans(guild_id,user_id,expires_at) VALUES($1,$2,NOW() + ($3 || ' milliseconds')::interval) ON CONFLICT (guild_id,user_id) DO UPDATE SET expires_at=EXCLUDED.expires_at`, [params.id, uid, String(ms)]);
      }
      break;
    }
    case 'kick': r = await kickMember(params.id, uid, reason); label = 'طرد'; break;
    case 'timeout': {
      const mins = Math.min(40320, Math.max(1, Math.round(Number(b.minutes) || 0)));
      if (!b.minutes) return bad('حدد المدة بالدقايق');
      r = await timeoutMember(params.id, uid, new Date(Date.now() + mins * 60000).toISOString(), reason); label = `تايم آوت ${mins} دقيقة`; break;
    }
    case 'untimeout': r = await timeoutMember(params.id, uid, null, reason); label = 'فك التايم آوت'; break;
    default: return bad('إجراء غير معروف');
  }
  if (!r.ok) return bad(MAP_ERR[r.status] || `ديسكورد رفض: ${r.error}`, r.status === 403 ? 403 : 502);
  await logActivity(params.id, g.session.user, 'members', `${label}: ${who}`);
  return NextResponse.json({ ok: true });
}
