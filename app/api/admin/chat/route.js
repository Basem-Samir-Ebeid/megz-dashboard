import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q } from '@/lib/db';
import { adminRoleForSession } from '@/lib/adminRoles';
import { ensureAdminChat, cleanBody, threadFor } from '@/lib/adminChat';
import { dmCustomer } from '@/lib/subs';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// إدارة شات «رسائل الإدارة»: المالك والمشرف والمشاهد يشوفوا، والرد للمالك والمشرف بس.
export async function GET(req) {
  const s = await getSession();
  const role = await adminRoleForSession(s);
  if (!role) return bad('للمالك فقط', 403);
  await ensureAdminChat();
  const uid = new URL(req.url).searchParams.get('user_id');
  if (uid) {
    if (!/^\d{17,20}$/.test(uid)) return bad('مستخدم غير صالح');
    const messages = await threadFor(uid);
    if (role !== 'viewer') {
      await q("UPDATE admin_chat_messages SET read_by_admin=TRUE WHERE user_id=$1 AND sender='user' AND read_by_admin=FALSE", [uid]).catch(() => {});
    }
    return NextResponse.json({ messages, role });
  }
  const { rows } = await q(
    `SELECT user_id,
            MAX(user_name) AS user_name,
            COUNT(*) FILTER (WHERE sender='user' AND read_by_admin=FALSE)::int AS unread,
            MAX(created_at) AS last_at,
            (ARRAY_AGG(body ORDER BY id DESC))[1] AS last_body,
            (ARRAY_AGG(sender ORDER BY id DESC))[1] AS last_sender
     FROM admin_chat_messages GROUP BY user_id
     ORDER BY unread DESC, last_at DESC LIMIT 100`);
  return NextResponse.json({ conversations: rows, role });
}

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  if (!(req.headers.get('content-type') || '').includes('application/json')) return bad('bad request');
  const s = await getSession();
  const role = await adminRoleForSession(s);
  if (!role) return bad('للمالك فقط', 403);
  if (role === 'viewer') return bad('صلاحيتك (مشاهد) للعرض بس، الرد للمالك والمشرف.', 403);
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const uid = String(b.user_id || '');
  if (!/^\d{17,20}$/.test(uid)) return bad('مستخدم غير صالح');
  const body = cleanBody(b.body);
  if (!body) return bad('اكتب الرد الأول');
  await ensureAdminChat();
  const { rows: [row] } = await q(
    `INSERT INTO admin_chat_messages(user_id,sender,author_id,author_name,body,read_by_admin)
     VALUES($1,'admin',$2,$3,$4,TRUE) RETURNING id, sender, author_name, body, created_at`,
    [uid, String(s.user.id), s.user.name || null, body]);
  await q("UPDATE admin_chat_messages SET read_by_admin=TRUE WHERE user_id=$1 AND sender='user' AND read_by_admin=FALSE", [uid]).catch(() => {});
  await q('INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
    ['admin_chat_reply', s.user.id, s.user.name || null, `رد على رسائل الإدارة للمستخدم ${uid}`]).catch(() => {});
  // تنبيه المستخدم إن الإدارة ردت (best-effort)
  dmCustomer(uid, '💬 إدارة M̷e̷G̷z̷ ردت على رسالتك في الداشبورد — افتح «رسائل الإدارة» عشان تشوف الرد.').catch(() => {});
  return NextResponse.json({ message: row });
}
