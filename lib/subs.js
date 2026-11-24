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
