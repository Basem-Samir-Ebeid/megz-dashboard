import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { botRaw, getGuildInfo, getRoles, getMember } from '@/lib/discord';
import { planOwnerRecovery, executeOwnerRecovery } from '@/lib/ownerRecovery';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400, code) => NextResponse.json({ error, code }, { status });

// استرداد صلاحيات صاحب السيرفر: POST فقط، بتأكيد صريح، ولصاحب السيرفر
// الفعلي كما يقرره Discord لحظيًا — لا يعتمد على لقطة الجلسة وحدها.
export async function POST(req, { params }) {
  params = await params;
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  if (!(req.headers.get('content-type') || '').includes('application/json')) return bad('bad request');

  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  const id = params.id;
  if (!/^\d{17,20}$/.test(String(id))) return bad('سيرفر غير صالح');
  if (!hasGuild(s, id)) return bad('مش مسموحلك تعدّل السيرفر ده', 403);

  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (body?.confirm !== true) return bad('لازم تأكيد صريح قبل الاسترداد.', 400, 'confirm_required');

  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) {
    return bad('البوت مش موجود في السيرفر ده', 404);
  }

  const [guildRes, roles, botRes] = await Promise.all([
    getGuildInfo(id), getRoles(id), getMember(id, '@me'),
  ]);
  const guild = guildRes?.ok ? guildRes.data : null;
  const ownerMemberRes = guild?.owner_id ? await getMember(id, guild.owner_id) : null;

  const plan = planOwnerRecovery({
    guild,
    roles,
    botMember: botRes?.ok ? botRes.data : null,
    ownerMember: ownerMemberRes?.ok ? ownerMemberRes.data : null,
    actorId: s.user?.id,
  });
  if (!plan.ok) {
    await q('INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
      ['owner_recovery_denied', s.user.id, s.user.name || null, `رفض استرداد صلاحيات في سيرفر ${id}: ${plan.code}`]).catch(() => {});
    return bad(plan.error, plan.code === 'not_owner' ? 403 : 422, plan.code);
  }

  const result = await executeOwnerRecovery(botRaw, id, plan);
  await q('INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
    [result.ok ? 'owner_recovery' : 'owner_recovery_failed', s.user.id, s.user.name || null,
     `استرداد صلاحيات صاحب سيرفر ${id}: ${result.ok ? (result.already ? 'موجود أصلًا' : 'تم') : result.code}`]).catch(() => {});

  if (!result.ok) return bad(result.error, 422, result.code);
  return NextResponse.json({ ok: true, already: !!result.already, roleId: result.roleId, message: result.message });
}
