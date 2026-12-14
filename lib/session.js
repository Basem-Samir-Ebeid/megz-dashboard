import { cookies } from 'next/headers';
import crypto from 'crypto';
import { cache } from 'react';
import { q, ensure } from './db';
import { canManage } from './discord';

export const COOKIE = 'megz_session';
// عمر الجلسة 48 ساعة بس (كانت 7 أيام): لقطة سيرفرات/صلاحيات تسجيل الدخول بتقدم بسرعة،
// فبنقصّر العمر وبنجدّد بنشاط (sliding) للمستخدم النشط بدل ما نطوّل العمر الساكن.
export const TTL = 48 * 3600e3;
// التجديد المنزلق: لو الجلسة فاضلها أقل من كده على الانتهاء (يعني عمرها عدى ~12 ساعة من آخر تجديد)
// بنمدّها TTL كاملة من دلوقتي — من غير ما نكتب في DB في كل طلب.
const RENEW_WITHIN = TTL - 12 * 3600e3;

export async function createSession(user, guilds, tokens = {}) {
  await ensure();
  await q('DELETE FROM sessions WHERE expires_at < NOW()');
  const id = crypto.randomBytes(32).toString('hex');
  await q('INSERT INTO sessions(id,user_data,guilds,expires_at,access_token,refresh_token,token_expires_at,guilds_refreshed_at) VALUES($1,$2,$3,$4,$5,$6,$7,NOW())',
    [id, JSON.stringify(user), JSON.stringify(guilds), new Date(Date.now() + TTL),
     tokens.access_token || null, tokens.refresh_token || null,
     tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null]);
  try { if (/^\d{17,20}$/.test(String(user?.id))) await q('INSERT INTO dashboard_users(user_id,name,avatar) VALUES($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET name=EXCLUDED.name, avatar=EXCLUDED.avatar, last_seen=now()', [user.id, user.name || null, user.avatar || null]); } catch { /* ignore */ }
  return id;
}

export const getSession = cache(async function getSession() {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id) return null;
  await ensure();
  const { rows } = await q('SELECT * FROM sessions WHERE id=$1 AND expires_at > NOW()', [id]);
  if (!rows[0]) return null;
  // تجديد منزلق: الجلسة المستخدمة فعلًا بتتمدّد قبل ما تخلص (فشل التمديد ميوقعش الطلب).
  // ملحوظة: كوكي المتصفح نفسه ليه maxAge ثابت من وقت تسجيل الدخول (بيتضبط في auth/callback من TTL)،
  // فالتجديد هنا بيطوّل عمر الصف في DB؛ تطويل عمر الكوكي نفسه محتاج إعادة ضبطه في رد — مش متاح هنا.
  // ملحوظة تانية: الجلسة مش بتخزّن Discord access token أصلًا، فمفيش إعادة تحقق دورية من صلاحيات
  // Discord الفعلية — تقصير العمر لـ48 ساعة + التجديد المنزلق هو آلية الحد من قدم اللقطة المتاحة حاليًا.
  try {
    const left = new Date(rows[0].expires_at).getTime() - Date.now();
    if (left < RENEW_WITHIN) await q('UPDATE sessions SET expires_at=$2 WHERE id=$1', [id, new Date(Date.now() + TTL)]);
  } catch { /* ignore */ }
  const guilds = [...rows[0].guilds];
  // طاقم الداشبورد: صلاحيات محدودة بتتحمّل لحظيًا (الإضافة والحذف بيسري فورًا من غير تسجيل دخول جديد)
  try {
    const { rows: st } = await q(
      `SELECT s.guild_id, s.sections, b.name, b.icon FROM dashboard_staff s JOIN bot_guilds b ON b.guild_id=s.guild_id WHERE s.user_id=$1`, [rows[0].user_data?.id]);
    for (const r of st) if (!guilds.some((g) => g.id === r.guild_id)) guilds.push({ id: r.guild_id, name: r.name, icon: r.icon, owner: false, staff: true, sections: r.sections || [] });
  } catch { /* ignore */ }
  return { id, user: rows[0].user_data, guilds };
});


// تحديث قائمة سيرفرات المستخدم من Discord عند فتح «سيرفراتك» عشان السيرفرات
// الجديدة تظهر من غير تسجيل خروج ودخول. كاش 5 دقائق ضد حدود المعدل،
// وأي فشل (شبكة/429/توكن ميت) بيرجع للقطة المخزنة من غير ما يوقع الصفحة.
const GUILDS_REFRESH_MS = 5 * 60e3;
export async function refreshGuilds(session) {
  try {
    if (!session?.id) return session;
    await ensure();
    const { rows } = await q('SELECT access_token, refresh_token, token_expires_at, guilds_refreshed_at FROM sessions WHERE id=$1', [session.id]);
    const row = rows[0];
    if (!row?.access_token && !row?.refresh_token) return session; // جلسة قديمة قبل حفظ التوكن
    if (row.guilds_refreshed_at && Date.now() - new Date(row.guilds_refreshed_at).getTime() < GUILDS_REFRESH_MS) return session;
    let access = row.access_token;
    const expired = row.token_expires_at && new Date(row.token_expires_at).getTime() < Date.now() + 60e3;
    if ((!access || expired) && row.refresh_token) {
      const tr = await fetch('https://discord.com/api/v10/oauth2/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: row.refresh_token }),
        cache: 'no-store',
      });
      if (!tr.ok) return session;
      const tok = await tr.json();
      access = tok.access_token;
      await q('UPDATE sessions SET access_token=$2, refresh_token=COALESCE($3,refresh_token), token_expires_at=$4 WHERE id=$1',
        [session.id, access, tok.refresh_token || null, tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000) : null]);
    }
    if (!access) return session;
    const r = await fetch('https://discord.com/api/v10/users/@me/guilds', { headers: { Authorization: `Bearer ${access}` }, cache: 'no-store' });
    if (!r.ok) return session;
    const guilds = await r.json();
    if (!Array.isArray(guilds)) return session;
    const manageable = guilds.filter((g) => canManage(g.permissions)).map((g) => ({ id: g.id, name: g.name, icon: g.icon, owner: !!g.owner }));
    await q('UPDATE sessions SET guilds=$2, guilds_refreshed_at=NOW() WHERE id=$1', [session.id, JSON.stringify(manageable)]);
    const staff = session.guilds.filter((g) => g.staff && !manageable.some((m) => m.id === g.id));
    return { ...session, guilds: [...manageable, ...staff] };
  } catch { return session; }
}

export async function destroySession() {
  const id = (await cookies()).get(COOKIE)?.value;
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
