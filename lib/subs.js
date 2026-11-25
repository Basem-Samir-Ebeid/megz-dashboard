import { q } from './db';

// تفعيل/تمديد اشتراك سيرفر (نفس منطق الأكواد)
export async function activate(gid, planId, days, by) {
  await q(
    `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by) VALUES($1,$2,NOW()+make_interval(days => $3),$4)
     ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, granted_by=EXCLUDED.granted_by,
       expires_at = CASE WHEN subscriptions.plan_id=EXCLUDED.plan_id AND subscriptions.expires_at > NOW()
                         THEN subscriptions.expires_at + make_interval(days => $3) ELSE NOW() + make_interval(days => $3) END`,
    [gid, planId, days, by]);
}

// رتبة «مشترك»: بتتدّي لصاحب الطلب/الكود في سيرفر الدعم، والبوت بيشيلها لما اشتراك السيرفر يخلص.
export async function queueSubRole(userId, subGuildId) {
  try {
    if (!userId || !subGuildId) return;
    const { rows } = await q("SELECT key, value FROM platform_settings WHERE key IN ('support_guild_id','subscriber_role_id')");
    const m = Object.fromEntries(rows.map((r) => [r.key, typeof r.value === 'string' ? r.value.trim() : '']));
    if (!/^\d{17,20}$/.test(m.support_guild_id || '') || !/^\d{17,20}$/.test(m.subscriber_role_id || '')) return;
    await q(
      `INSERT INTO member_sub_roles(user_id,sub_guild_id,role_guild_id,role_id,status) VALUES($1,$2,$3,$4,'pending')
       ON CONFLICT (user_id,sub_guild_id) DO UPDATE SET role_guild_id=EXCLUDED.role_guild_id, role_id=EXCLUDED.role_id,
         status=CASE WHEN member_sub_roles.status='active' AND member_sub_roles.role_id=EXCLUDED.role_id THEN 'active' ELSE 'pending' END,
         attempts=0, note='', updated_at=NOW()`,
      [userId, subGuildId, m.support_guild_id, m.subscriber_role_id]);
  } catch { /* الرتبة اختيارية، مفيش داعي توقف التفعيل */ }
}
