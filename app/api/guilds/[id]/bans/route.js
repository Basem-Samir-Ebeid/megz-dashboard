import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { avatarOf, listBans, unbanMember } from '@/lib/discord';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'members');
  if (g.res) return g.res;
  let out = [], after = '', truncated = false;
  for (let i = 0; i < 10; i++) {
    const r = await listBans(params.id, after);
    if (!r.ok) {
      if (!out.length) return bad(r.status === 403 ? 'البوت محتاج صلاحية Ban Members عشان يشوف المحظورين.' : `تعذّر تحميل المحظورين (${r.error}).`, r.status === 403 ? 403 : 502);
      break;
    }
    const page = r.data || [];
    out = out.concat(page);
    if (page.length < 1000) break;
    after = page[page.length - 1].user.id;
    if (i === 9) truncated = true;
  }
  let tmp = {};
  try { tmp = Object.fromEntries((await q('SELECT user_id, expires_at FROM tempbans WHERE guild_id=$1', [params.id])).rows.map((r) => [r.user_id, r.expires_at])); } catch { /* */ }
  const bans = out.filter((b) => b?.user).map((b) => ({
    id: b.user.id, name: b.user.global_name || b.user.username, username: b.user.username, avatar: avatarOf(b.user), bot: !!b.user.bot,
    reason: b.reason || '', until: tmp[b.user.id] || null,
  }));
  return NextResponse.json({ bans, truncated });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'members');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const uid = String(b.user_id || '');
  if (!ID.test(uid)) return bad('ID العضو غلط');
  const r = await unbanMember(params.id, uid, `فك حظر من الداشبورد (by ${g.session.user?.name || g.session.user?.id})`);
  if (!r.ok && r.status !== 404) return bad(r.status === 403 ? 'البوت مش معاه صلاحية فك الحظر.' : `ديسكورد رفض: ${r.error}`, r.status === 403 ? 403 : 502);
  try { await q('DELETE FROM tempbans WHERE guild_id=$1 AND user_id=$2', [params.id, uid]); } catch { /* */ }
  await logActivity(params.id, g.session.user, 'members', `فك حظر: ${String(b.name || uid).slice(0, 60)} (${uid})`);
  return NextResponse.json({ ok: true });
}
