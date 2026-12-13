import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q } from '@/lib/db';
import { ensureAdminChat, cleanBody, threadFor } from '@/lib/adminChat';
import { dmCustomer } from '@/lib/subs';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// شات المستخدم مع الإدارة: كل مستخدم بيشوف محادثته هو بس (user_id من الجلسة، مش من الطلب).
export async function GET() {
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  await ensureAdminChat();
  const messages = await threadFor(s.user.id);
  await q("UPDATE admin_chat_messages SET read_by_user=TRUE WHERE user_id=$1 AND sender='admin' AND read_by_user=FALSE", [String(s.user.id)]).catch(() => {});
  return NextResponse.json({ messages });
}

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  if (!(req.headers.get('content-type') || '').includes('application/json')) return bad('bad request');
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const body = cleanBody(b.body);
  if (!body) return bad('اكتب رسالة الأول');
  await ensureAdminChat();
  // حد معدل بسيط: 10 رسائل في الدقيقة و100 في اليوم لكل مستخدم
  const { rows: [lim] } = await q(
    `SELECT COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 minute')::int AS m,
            COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 day')::int AS d
     FROM admin_chat_messages WHERE user_id=$1 AND sender='user'`, [String(s.user.id)]);
  if ((lim?.m || 0) >= 10) return bad('رسائل كتير بسرعة، استنى دقيقة وجرّب تاني.', 429);
  if ((lim?.d || 0) >= 100) return bad('وصلت لحد رسائل النهاردة، جرّب بكرة.', 429);
  const { rows: [row] } = await q(
    `INSERT INTO admin_chat_messages(user_id,user_name,sender,author_id,author_name,body,read_by_user)
     VALUES($1,$2,'user',$1,$2,$3,TRUE) RETURNING id, sender, author_name, body, created_at`,
    [String(s.user.id), s.user.name || null, body]);
  // تنبيه المالك على الخاص من البوت (best-effort، فشله ما يوقفش الإرسال)
  const owners = (process.env.OWNER_IDS || '').split(/[\s,]+/).filter((x) => /^\d{17,20}$/.test(x));
  const preview = body.length > 300 ? `${body.slice(0, 300)}…` : body;
  for (const oid of owners) {
    if (oid !== String(s.user.id)) dmCustomer(oid, `💬 رسالة جديدة للإدارة من **${s.user.name || s.user.id}**:\n${preview}\n\nالرد من لوحة الأدمن ← تبويب «رسائل الإدارة».`).catch(() => {});
  }
  return NextResponse.json({ message: row });
}
