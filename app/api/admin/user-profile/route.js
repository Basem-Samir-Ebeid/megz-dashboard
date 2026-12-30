import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { adminRoleForSession } from '@/lib/adminRoles';
import { ensureAdminChat } from '@/lib/adminChat';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// ملف مستخدم موحد للأدمن: صلاحيته الخاصة + طلبات دفعه + اشتراكات سيرفراته
// (السيرفرات اللي دفع لها) + آخر رسائل الإدارة. المالك والمشرف بس —
// المشاهد ما يشوفش بيانات دفع/رسائل عملاء (نفس قاعدة البيانات الحساسة).
export async function GET(req) {
  const s = await getSession();
  const role = await adminRoleForSession(s);
  if (!role) return bad('للمالك فقط', 403);
  if (role === 'viewer') return bad('صلاحيتك (مشاهد) ما تشملش ملفات المستخدمين.', 403);
  const uid = new URL(req.url).searchParams.get('user_id') || '';
  if (!/^\d{17,20}$/.test(uid)) return bad('مستخدم غير صالح');
  await ensure();
  await ensureAdminChat().catch(() => {});
  const [user, grant, pays, subs, msgs] = await Promise.all([
    q('SELECT user_id, name, first_seen, last_seen FROM dashboard_users WHERE user_id=$1', [uid]).catch(() => ({ rows: [] })),
    q('SELECT mode, services, expires_at, note FROM user_grants WHERE user_id=$1', [uid]).catch(() => ({ rows: [] })),
    q(`SELECT r.id, r.guild_id, r.days, r.amount_text, r.amount_num, r.reference, r.status, r.created_at, r.decided_at,
              p.name AS plan_name, g.name AS guild_name
       FROM payment_requests r LEFT JOIN plans p ON p.id=r.plan_id LEFT JOIN bot_guilds g ON g.guild_id=r.guild_id
       WHERE r.user_id=$1 ORDER BY r.id DESC LIMIT 30`, [uid]).catch(() => ({ rows: [] })),
    q(`SELECT DISTINCT s.guild_id, s.expires_at, s.suspended_at, p.name AS plan_name, g.name AS guild_name
       FROM subscriptions s
       JOIN payment_requests r ON r.guild_id=s.guild_id AND r.user_id=$1
       LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id
       ORDER BY s.expires_at DESC`, [uid]).catch(() => ({ rows: [] })),
    q(`SELECT sender, author_name, body, created_at FROM admin_chat_messages
       WHERE user_id=$1 ORDER BY id DESC LIMIT 10`, [uid]).catch(() => ({ rows: [] })),
  ]);
  return NextResponse.json({
    user: user.rows[0] || { user_id: uid, name: null },
    grant: grant.rows[0] || null,
    payments: pays.rows,
    subscriptions: subs.rows,
    messages: msgs.rows.reverse(),
  });
}
