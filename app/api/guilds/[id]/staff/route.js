import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { STAFF_SECTIONS } from '@/lib/session';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// إدارة طاقم الداشبورد: للمديرين (Manage Server) بس، الطاقم نفسه مش مسموحله.
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const uid = String(b.user_id || '').trim();
  if (!/^\d{17,20}$/.test(uid)) return bad('ID المستخدم غلط');
  if (b.action === 'remove') {
    await q('DELETE FROM dashboard_staff WHERE guild_id=$1 AND user_id=$2', [params.id, uid]);
    await logActivity(params.id, g.session.user, 'staff', `إزالة عضو طاقم ${uid}`);
    return NextResponse.json({ ok: true });
  }
  const keys = STAFF_SECTIONS.map(([k]) => k);
  const sections = (Array.isArray(b.sections) ? b.sections : []).filter((x) => keys.includes(x));
  if (!sections.length) return bad('اختار قسم واحد على الأقل');
  if (uid === g.session.user.id) return bad('إنت مدير بالفعل');
  const { rows: [c] } = await q('SELECT COUNT(*)::int AS n FROM dashboard_staff WHERE guild_id=$1', [params.id]);
  const exists = (await q('SELECT 1 FROM dashboard_staff WHERE guild_id=$1 AND user_id=$2', [params.id, uid])).rowCount;
  if (!exists && c.n >= 25) return bad('وصلت الحد الأقصى (25 عضو).');
  await q(`INSERT INTO dashboard_staff(guild_id,user_id,sections,note,added_by) VALUES($1,$2,$3,$4,$5)
           ON CONFLICT (guild_id,user_id) DO UPDATE SET sections=EXCLUDED.sections, note=EXCLUDED.note`,
    [params.id, uid, sections, String(b.note || '').slice(0, 80), g.session.user.id]);
  await logActivity(params.id, g.session.user, 'staff', `صلاحيات طاقم لـ ${uid}: ${sections.join(',')}`);
  return NextResponse.json({ ok: true });
}
