import { cookies } from 'next/headers';
import crypto from 'crypto';
import { cache } from 'react';
import { q, ensure } from './db';

export const COOKIE = 'megz_session';
export const TTL = 7 * 864e5;

export async function createSession(user, guilds) {
  await ensure();
  await q('DELETE FROM sessions WHERE expires_at < NOW()');
  const id = crypto.randomBytes(32).toString('hex');
  await q('INSERT INTO sessions(id,user_data,guilds,expires_at) VALUES($1,$2,$3,$4)',
    [id, JSON.stringify(user), JSON.stringify(guilds), new Date(Date.now() + TTL)]);
  try { if (/^\d{17,20}$/.test(String(user?.id))) await q('INSERT INTO dashboard_users(user_id,name,avatar) VALUES($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET name=EXCLUDED.name, avatar=EXCLUDED.avatar, last_seen=now()', [user.id, user.name || null, user.avatar || null]); } catch { /* ignore */ }
  return id;
}

export const getSession = cache(async function getSession() {
  const id = cookies().get(COOKIE)?.value;
  if (!id) return null;
  await ensure();
  const { rows } = await q('SELECT * FROM sessions WHERE id=$1 AND expires_at > NOW()', [id]);
  if (!rows[0]) return null;
  const guilds = [...rows[0].guilds];
  // طاقم الداشبورد: صلاحيات محدودة بتتحمّل لحظيًا (الإضافة والحذف بيسري فورًا من غير تسجيل دخول جديد)
  try {
    const { rows: st } = await q(
      `SELECT s.guild_id, s.sections, b.name, b.icon FROM dashboard_staff s JOIN bot_guilds b ON b.guild_id=s.guild_id WHERE s.user_id=$1`, [rows[0].user_data?.id]);
    for (const r of st) if (!guilds.some((g) => g.id === r.guild_id)) guilds.push({ id: r.guild_id, name: r.name, icon: r.icon, owner: false, staff: true, sections: r.sections || [] });
  } catch { /* ignore */ }
  return { id, user: rows[0].user_data, guilds };
});

export async function destroySession() {
  const id = cookies().get(COOKIE)?.value;
  if (id) await q('DELETE FROM sessions WHERE id=$1', [id]).catch(() => {});
}

export const STAFF_SECTIONS = [
  ['stats', '📈 الإحصائيات'], ['moderation', '🛡️ الإشراف والتذاكر'], ['logs', '🧾 سجل الأحداث'], ['activity', '📜 سجل نشاط اللوحة'],
  ['commands', '⌨️ الأوامر'], ['music', '🎛️ تحكم الموسيقى'], ['send', '📣 إرسال رسالة'], ['scheduled', '⏰ رسائل مجدولة'], ['giveaways', '🎁 السحوبات'], ['members', '👥 إدارة الأعضاء'], ['economy', '💰 إدارة الاقتصاد'], ['staffdm', '💬 رسائل الإدارة'],
];
// بدون section = للمديرين بس (Manage Server). الطاقم لازم يكون ممنوحله القسم ده.
export function hasGuild(s, id, section) {
  const g = s?.guilds?.find((x) => x.id === id);
  if (!g) return false;
  if (!g.staff) return true;
  return !!section && (g.sections || []).includes(section);
}
