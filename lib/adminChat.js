import { q, ensure } from './db';

// شات «رسائل الإدارة»: محادثة واحدة لكل مستخدم مع إدارة المنصة.
// جدول واحد: كل رسالة صف، sender = 'user' (المستخدم) أو 'admin' (الإدارة).
// read_by_admin / read_by_user لعدّادات غير المقروء على الطرفين.
export const CHAT_MAX_LEN = 2000;

let ready = null;
export function ensureAdminChat() {
  ready ||= (async () => {
    await ensure();
    await q(`CREATE TABLE IF NOT EXISTS admin_chat_messages (
      id BIGSERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT,
      sender TEXT NOT NULL,
      author_id TEXT,
      author_name TEXT,
      body TEXT NOT NULL,
      read_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
      read_by_user BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await q('CREATE INDEX IF NOT EXISTS admin_chat_user_idx ON admin_chat_messages (user_id, id)');
    await q('CREATE INDEX IF NOT EXISTS admin_chat_unread_idx ON admin_chat_messages (read_by_admin, id) WHERE sender = \'user\'');
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// ردود جاهزة لشات الإدارة: قوالب نصية بيديرها المالك/المشرف من اللوحة.
export async function ensureCannedReplies() {
  await ensureAdminChat();
  await q(`CREATE TABLE IF NOT EXISTS admin_canned_replies (
    id BIGSERIAL PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL,
    created_by TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
}
export async function listCannedReplies() {
  try {
    await ensureCannedReplies();
    const { rows } = await q('SELECT id, title, body FROM admin_canned_replies ORDER BY id');
    return rows;
  } catch { return []; }
}

export const cleanBody = (v) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, CHAT_MAX_LEN);

export async function threadFor(userId, limit = 200) {
  const { rows } = await q(
    `SELECT id, sender, author_name, body, created_at FROM (
       SELECT * FROM admin_chat_messages WHERE user_id=$1 ORDER BY id DESC LIMIT $2
     ) t ORDER BY id ASC`, [String(userId), limit]);
  return rows;
}

export async function unreadForAdmin() {
  try {
    await ensureAdminChat();
    const { rows } = await q("SELECT COUNT(*)::int AS n FROM admin_chat_messages WHERE sender='user' AND read_by_admin=FALSE");
    return rows[0]?.n || 0;
  } catch { return 0; }
}
