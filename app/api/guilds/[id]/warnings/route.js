import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;

// سجل التحذيرات: إضافة تحذير / حذف تحذير / مسح تحذيرات عضو (نفس جدول أوامر البوت /warn)
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'moderation');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const gid = params.id;
  const me = g.session.user?.id;
  if (b.op === 'add') {
    const uid = String(b.user_id || '').trim();
    if (!ID.test(uid)) return bad('ID العضو غلط');
    const reason = String(b.reason || '').trim().slice(0, 200);
    if (!reason) return bad('اكتب سبب التحذير');
    await q('INSERT INTO warnings(guild_id,user_id,mod_id,reason) VALUES($1,$2,$3,$4)', [gid, uid, me, reason]);
    await logActivity(gid, g.session.user, 'moderation', `تحذير ${uid}: ${reason}`);
  } else if (b.op === 'delete') {
    const r = await q('DELETE FROM warnings WHERE id=$1 AND guild_id=$2', [Number(b.id), gid]);
    if (!r.rowCount) return bad('التحذير مش موجود');
    await logActivity(gid, g.session.user, 'moderation', `حذف تحذير #${Number(b.id)}`);
  } else if (b.op === 'clear') {
    const uid = String(b.user_id || '').trim();
    if (!ID.test(uid)) return bad('ID العضو غلط');
    const r = await q('DELETE FROM warnings WHERE guild_id=$1 AND user_id=$2', [gid, uid]);
    await logActivity(gid, g.session.user, 'moderation', `مسح ${r.rowCount} تحذير للعضو ${uid}`);
  } else return bad('إجراء غير معروف');
  return NextResponse.json({ ok: true });
}
