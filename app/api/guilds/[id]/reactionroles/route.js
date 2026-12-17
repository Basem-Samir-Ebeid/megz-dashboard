import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getChannels, getRoles, isDangerousRole, dangerousPermsOf } from '@/lib/discord';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

const SNOW = /^\d{17,20}$/;

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'reactionroles');
  if (g.res) return g.res;
  const { rows: [cmd] } = await q("SELECT id, status, result FROM bot_commands WHERE guild_id=$1 AND kind='reactionrole_bind' ORDER BY id DESC LIMIT 1", [params.id]);
  return NextResponse.json({ ok: true, last: cmd || null });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'reactionroles');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (b.action === 'delete') {
    await q('DELETE FROM reaction_roles WHERE id=$1 AND guild_id=$2', [Number(b.id), params.id]);
    return NextResponse.json({ ok: true });
  }
  const channel = String(b.channel_id || ''), message = String(b.message_id || '').trim(), role = String(b.role_id || '');
  if (!SNOW.test(channel)) return bad('اختار الروم');
  if (!SNOW.test(message)) return bad('ID الرسالة غلط (كليك يمين على الرسالة > Copy Message ID)');
  if (!SNOW.test(role)) return bad('اختار الرتبة');
  const raw = String(b.emoji || '').trim().slice(0, 64);
  if (!raw) return bad('اكتب الإيموجي');
  const m = raw.match(/^<a?:(\w+):(\d{17,20})>$/);
  const key = m ? m[2] : raw;
  if (!m && raw.length > 16) return bad('الإيموجي غلط');
  const mode = b.mode === 'add_only' ? 'add_only' : 'toggle';
  const [chans, roles] = await Promise.all([getChannels(params.id), getRoles(params.id)]);
  if (chans && !chans.some((c) => c.id === channel && (c.type === 0 || c.type === 5))) return bad('الروم ده مش تابع للسيرفر');
  // حارس الرتب الخطيرة: الريأكشن رول بيمنح الرتبة لأي عضو يدوس — رتبة إدارية هنا = تصعيد صلاحيات.
  // لو مقدرناش نتحقق من رتب السيرفر بنرفض (fail-closed) بدل ما نعدّي الربط.
  if (!roles) return bad('مش قادر أتحقق من رتب السيرفر دلوقتي — حاول تاني بعد شوية');
  const targetRole = roles.find((r) => r.id === role);
  if (!targetRole || role === params.id || targetRole.managed) return bad('الرتبة دي مش متاحة');
  if (isDangerousRole(targetRole)) return bad(`مينفعش ريأكشن رول يمنح رتبة «${targetRole.name}» لأن فيها صلاحيات خطيرة (${dangerousPermsOf(targetRole).join('، ')}). اختار رتبة عادية من غير صلاحيات إدارية.`);
  const { rows: [c] } = await q('SELECT COUNT(*)::int AS n FROM reaction_roles WHERE guild_id=$1', [params.id]);
  if (c.n >= 100) return bad('وصلت الحد الأقصى (100 ربط).');
  if ((await q('SELECT 1 FROM reaction_roles WHERE guild_id=$1 AND message_id=$2 AND emoji=$3 AND role_id=$4', [params.id, message, key, role])).rowCount) return bad('الربط ده موجود بالفعل.');
  const payload = { channel_id: channel, message_id: message, emoji_raw: m ? `${m[1]}:${m[2]}` : raw, role_id: role };
  await q('INSERT INTO reaction_roles(guild_id,channel_id,message_id,emoji,emoji_raw,role_id,mode,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    [params.id, channel, message, key, payload.emoji_raw, role, mode, g.session.user.id]);
  await q("INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,'reactionrole_bind',$2,$3,$4)", [params.id, JSON.stringify(payload), g.session.user.id, g.session.user.name || null]);
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
  await logActivity(params.id, g.session.user, 'reactionroles', 'إضافة ريأكشن رول');
  return NextResponse.json({ ok: true });
}
