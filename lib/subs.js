import { q } from './db';
import { botRaw } from './discord';

// تفعيل/تمديد اشتراك سيرفر (نفس منطق الأكواد)
export async function activate(gid, planId, days, by) {
  await q(
    `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by) VALUES($1,$2,NOW()+make_interval(days => $3),$4)
     ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, granted_by=EXCLUDED.granted_by,
       expires_at = CASE WHEN subscriptions.expires_at > NOW()
                         THEN subscriptions.expires_at + make_interval(days => $3) ELSE NOW() + make_interval(days => $3) END`,
    [gid, planId, days, by]);
}

// رتبة «مشترك»: بتتدّي لصاحب الطلب/الكود في سيرفر الدعم (رتبة الخطة لو متحددة، وإلا رتبة المشترك العامة)،
// والبوت بيشيلها لما اشتراك السيرفر يخلص، وبيبدّلها لو العضو غيّر الخطة (عادي <-> VIP).
export async function queueSubRole(userId, subGuildId, planId) {
  try {
    if (!userId || !subGuildId) return;
    const { rows } = await q("SELECT key, value FROM platform_settings WHERE key IN ('support_guild_id','subscriber_role_id')");
    const m = Object.fromEntries(rows.map((r) => [r.key, typeof r.value === 'string' ? r.value.trim() : '']));
    let roleId = m.subscriber_role_id || '';
    if (planId) {
      const { rows: [pl] } = await q('SELECT role_id FROM plans WHERE id=$1', [Number(planId)]);
      if (/^\d{17,20}$/.test(pl?.role_id || '')) roleId = pl.role_id;
    }
    if (!/^\d{17,20}$/.test(m.support_guild_id || '') || !/^\d{17,20}$/.test(roleId)) return;
    await q(
      `INSERT INTO member_sub_roles(user_id,sub_guild_id,role_guild_id,role_id,status) VALUES($1,$2,$3,$4,'pending')
       ON CONFLICT (user_id,sub_guild_id) DO UPDATE SET role_guild_id=EXCLUDED.role_guild_id, role_id=EXCLUDED.role_id,
         prev_role_id=CASE WHEN member_sub_roles.role_id IS DISTINCT FROM EXCLUDED.role_id AND member_sub_roles.status IN ('active','pending') AND COALESCE(member_sub_roles.role_id,'')<>'' THEN member_sub_roles.role_id ELSE member_sub_roles.prev_role_id END,
         status=CASE WHEN member_sub_roles.status='active' AND member_sub_roles.role_id=EXCLUDED.role_id THEN 'active' ELSE 'pending' END,
         attempts=0, note='', updated_at=NOW()`,
      [userId, subGuildId, m.support_guild_id, roleId]);
  } catch { /* الرتبة اختيارية، مفيش داعي توقف التفعيل */ }
}

// رسالة خاصة للعميل من البوت (لو الخاص مقفول بنتجاهل بهدوء). بترجع true لو اتبعتت.
export async function dmCustomer(userId, content) {
  try {
    if (!/^\d{17,20}$/.test(String(userId || ''))) return false;
    const dm = await botRaw('POST', '/users/@me/channels', { recipient_id: String(userId) });
    if (!dm.ok || !dm.data?.id) return false;
    return (await botRaw('POST', `/channels/${dm.data.id}/messages`, { content })).ok;
  } catch { return false; }
}
