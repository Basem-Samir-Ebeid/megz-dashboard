import { redirect } from 'next/navigation';
import AdminPanel from '@/components/AdminPanel';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getPlatform } from '@/lib/platform';
import { getRoles, getOwnerIds, getUsers, iconUrl } from '@/lib/discord';
import { SVC } from '@/lib/schema';
import { gateOk, gateConfigured } from '@/lib/adminGate';
import { getAdminRole } from '@/lib/adminRoles';
import { unreadForAdmin } from '@/lib/adminChat';
import { ensureAdminExtra, suspiciousFlags, trialFunnel, winbackList } from '@/lib/adminExtra';
import AdminLogin from '@/components/AdminLogin';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const role = await getAdminRole(s.user.id);
  if (!role) {
    return (
      <main className="container"><div className="card empty">🔒 الصفحة دي لمالك البوت بس.<br /><span className="muted" style={{ fontSize: '.85rem' }}>لو إنت المالك: ضيف الـ ID بتاعك في متغير OWNER_IDS على Vercel وأعد النشر.</span><div style={{ marginTop: 12 }}>الـ ID بتاع حسابك على ديسكورد:<br /><code style={{ fontSize: '1.1rem', userSelect: 'all' }}>{s.user.id}</code></div></div></main>
    );
  }
  // بوابة كلمة السر للمالك بس زي ما هي؛ المشرف/المشاهد دورهم في admin_roles هو التصريح
  if (role === 'owner' && !(await gateOk(s.id))) {
    return (
      <main className="container"><AdminLogin /></main>
    );
  }
  const isOwn = role === 'owner';
  await ensure();
  const [plans, subs, codes, guilds, platform, pays, grants, roleGrants, monthly, coupons, auditLog, announcements] = await Promise.all([
    q('SELECT * FROM plans ORDER BY sort, id'),
    q(`SELECT s.guild_id, s.expires_at, s.suspended_at, s.suspended_remaining_s, p.name AS plan_name, g.name AS guild_name FROM subscriptions s
       LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id WHERE s.expires_at > NOW() OR s.suspended_at IS NOT NULL ORDER BY s.expires_at`),
    q('SELECT c.code, c.days, c.used_by_guild, c.kind, c.note, c.expires_at, p.name AS plan_name FROM codes c LEFT JOIN plans p ON p.id=c.plan_id ORDER BY c.created_at DESC LIMIT 60'),
    q('SELECT guild_id, name FROM bot_guilds ORDER BY name'),
    getPlatform(),
    q(`SELECT r.id, r.guild_id, r.user_id, r.user_name, r.plan_id, r.days, r.amount_text, r.amount_num, r.reference, r.status, r.note, r.created_at, r.decided_at, r.coupon_code, r.discount_pct, (r.receipt IS NOT NULL) AS has_receipt, p.name AS plan_name, g.name AS guild_name
       FROM payment_requests r LEFT JOIN plans p ON p.id=r.plan_id LEFT JOIN bot_guilds g ON g.guild_id=r.guild_id ORDER BY (r.status='pending') DESC, r.id DESC LIMIT 500`),
    q('SELECT user_id, mode, services, expires_at, note FROM user_grants ORDER BY created_at DESC'),
    q(`SELECT user_id, sub_guild_id, role_id, status, note, updated_at FROM member_sub_roles ORDER BY updated_at DESC LIMIT 20`),
    q(`SELECT to_char(decided_at AT TIME ZONE 'Africa/Cairo','YYYY-MM') AS month, COUNT(*)::int AS n, COALESCE(SUM(amount_num),0)::float AS total
       FROM payment_requests WHERE status='approved' AND decided_at IS NOT NULL GROUP BY 1 ORDER BY 1 DESC LIMIT 12`),
    q('SELECT c.code, c.percent, c.plan_id, c.max_uses, c.used_count, c.expires_at, c.active, c.note, p.name AS plan_name FROM coupons c LEFT JOIN plans p ON p.id=c.plan_id ORDER BY c.created_at DESC LIMIT 100'),
    q('SELECT id, op, actor_id, actor_name, summary, created_at FROM admin_audit ORDER BY id DESC LIMIT 100'),
    q('SELECT id, title, body, status, sent_count, created_at, sent_at, send_at FROM platform_announcements ORDER BY id DESC LIMIT 50'),
  ]);
  // رادار الاقتصاد + النمو + السيرفرات اللي سابت البوت
  const [radarTotals, topRichRows, coinSnaps, growthRes, churnRes] = await Promise.all([
    q('SELECT (SELECT COALESCE(SUM(balance),0) FROM coin_wallets) AS platform_total, (SELECT COUNT(*) FROM coin_wallets) AS platform_wallets, (SELECT COALESCE(SUM(balance),0) FROM users) AS guild_total'),
    q('SELECT u.guild_id, u.user_id, u.balance, g.name AS guild_name FROM users u LEFT JOIN bot_guilds g ON g.guild_id=u.guild_id ORDER BY u.balance DESC LIMIT 20'),
    q('SELECT day, total FROM coin_snapshots ORDER BY day ASC'),
    q('SELECT day, guilds, members FROM (SELECT day, guilds, members FROM guild_snapshots ORDER BY day DESC LIMIT 90) s ORDER BY day ASC'),
    q('SELECT id, guild_id, name, member_count, left_at FROM guild_churn ORDER BY id DESC LIMIT 20'),
  ]).catch(() => [null, null, null, null, null]);
  let radar = { platformTotal: 0, platformWallets: 0, guildTotal: 0, topRich: [], coinDelta: null };
  if (radarTotals?.rows?.[0]) {
    const t = radarTotals.rows[0];
    const topRows = topRichRows?.rows || [];
    const topUsers = await getUsers([...new Set(topRows.map((r) => r.user_id))]).catch(() => ({}));
    let coinDelta = null;
    const snaps = coinSnaps?.rows || [];
    if (snaps.length >= 2) {
      const latest = snaps[snaps.length - 1];
      const spanDays = Math.round((new Date(latest.day).getTime() - new Date(snaps[0].day).getTime()) / 864e5);
      if (spanDays >= 7) {
        const target = new Date(latest.day).getTime() - 30 * 864e5;
        let base = snaps[0];
        for (const sn of snaps) { if (new Date(sn.day).getTime() <= target) base = sn; else break; }
        const days = Math.max(1, Math.round((new Date(latest.day).getTime() - new Date(base.day).getTime()) / 864e5));
        const baseTotal = Number(base.total) || 0;
        const pct = baseTotal > 0 ? ((Number(latest.total) - baseTotal) / baseTotal) * 100 : (Number(latest.total) > 0 ? 100 : 0);
        coinDelta = { pct: Math.round(pct * 10) / 10, days };
      }
    }
    radar = {
      platformTotal: Number(t.platform_total) || 0,
      platformWallets: Number(t.platform_wallets) || 0,
      guildTotal: Number(t.guild_total) || 0,
      topRich: topRows.map((r) => ({ guild_id: r.guild_id, user_id: r.user_id, balance: Number(r.balance) || 0, guild_name: r.guild_name || null, user_name: topUsers[r.user_id]?.username || null })),
      coinDelta,
    };
  }
  const growth = (growthRes?.rows || []).map((r) => ({ day: r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10), guilds: Number(r.guilds) || 0, members: Number(r.members) || 0 }));
  const churn = churnRes?.rows || [];
  // حالة البوت (النبض) لقسم «تشغيل البوت» + النسخ المخزنة + سجل محاولات دخول اللوحة
  const { rows: [botStatusRow] } = await q('SELECT * FROM bot_status WHERE id=1').catch(() => ({ rows: [] }));
  // تنبيهات موحدة + حالة قاعدة البيانات + أدوار الأدمن
  const errorsRes = await q('SELECT id, source, where_at, message, created_at FROM error_log ORDER BY id DESC LIMIT 20').catch(() => ({ rows: [] }));
  let dbHealth = { ok: false, ms: null };
  try { const t0 = Date.now(); await q('SELECT 1'); dbHealth = { ok: true, ms: Date.now() - t0 }; } catch { /* dbHealth يفضل ok:false */ }
  const adminRolesRes = isOwn ? await q('SELECT user_id, role, note, added_by, created_at FROM admin_roles ORDER BY created_at').catch(() => ({ rows: [] })) : { rows: [] };
  const roleUsers = isOwn && adminRolesRes.rows.length ? await getUsers(adminRolesRes.rows.map((r) => r.user_id)).catch(() => ({})) : {};
  const adminRoles = adminRolesRes.rows.map((r) => ({ ...r, name: roleUsers[r.user_id]?.username || null }));
  const backupsRes = await q('SELECT id, created_at, size_bytes FROM backup_exports ORDER BY id DESC LIMIT 30').catch(() => ({ rows: [] }));
  await q(`CREATE TABLE IF NOT EXISTS admin_login_log (
    id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), ip TEXT, ok BOOLEAN NOT NULL, username TEXT)`).catch(() => {});
  const loginLogRes = await q('SELECT id, at, ip, ok, username FROM admin_login_log ORDER BY id DESC LIMIT 50').catch(() => ({ rows: [] }));
  const sg = String(platform?.support_guild_id || '').trim();
  const supportRoles = /^\d{17,20}$/.test(sg) ? ((await getRoles(sg)) || []).filter((r) => r.id !== sg && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name })) : [];
  const { rows: gl } = await q(`SELECT g.guild_id, g.name, g.icon, g.member_count, g.first_seen, g.updated_at, p.name AS plan_name, s.expires_at
    FROM bot_guilds g LEFT JOIN subscriptions s ON s.guild_id=g.guild_id AND s.expires_at > NOW() LEFT JOIN plans p ON p.id=s.plan_id ORDER BY g.first_seen DESC NULLS LAST LIMIT 300`);
  const owners = await getOwnerIds(gl.slice(0, 100).map((g) => g.guild_id)).catch(() => ({}));
  const ownerUsers = await getUsers(Object.values(owners).filter(Boolean)).catch(() => ({}));
  const botGuilds = gl.map((g) => ({ id: g.guild_id, name: g.name, icon: iconUrl(g.guild_id, g.icon, 64), members: g.member_count, first_seen: g.first_seen, updated_at: g.updated_at, plan: g.plan_name, expires_at: g.expires_at, owner_id: owners[g.guild_id] || null, owner_name: ownerUsers[owners[g.guild_id]]?.username || null }));
  const services = Object.entries(SVC).filter(([, v]) => !v.soon).map(([key, v]) => ({ key, icon: v.icon, title: v.title, cat: v.cat }));
  const panelGateOff = isOwn && !gateConfigured();
  const chatUnread = await unreadForAdmin();
  // إحصائيات الأوامر من command_usage (البوت بيسجل يوميًا لكل سيرفر وأمر)
  const [cmdTop, cmdGuilds, cmdDaily] = await Promise.all([
    q(`SELECT command, SUM(uses)::int AS uses FROM command_usage
       WHERE day >= CURRENT_DATE - INTERVAL '30 days' GROUP BY command ORDER BY uses DESC LIMIT 20`),
    q(`SELECT c.guild_id, g.name AS guild_name, SUM(c.uses)::int AS uses FROM command_usage c
       LEFT JOIN bot_guilds g ON g.guild_id=c.guild_id
       WHERE c.day >= CURRENT_DATE - INTERVAL '30 days' GROUP BY c.guild_id, g.name ORDER BY uses DESC LIMIT 20`),
    q(`SELECT day, SUM(uses)::int AS uses FROM command_usage
       WHERE day >= CURRENT_DATE - INTERVAL '13 days' GROUP BY day ORDER BY day ASC`),
  ]).catch(() => [null, null, null]);
  const cmdStats = {
    top: cmdTop?.rows || [],
    guilds: cmdGuilds?.rows || [],
    daily: (cmdDaily?.rows || []).map((r) => ({ day: r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10), uses: Number(r.uses) || 0 })),
  };
  // إضافات 2026-12-13: دفع مشبوه + قمع تجريبي + استرجاع + تجديدات/هدف + ملاحظات/مهام/استردادات
  await ensureAdminExtra().catch(() => {});
  const payFlags = await suspiciousFlags(pays.rows.filter((r) => r.status === 'pending').map((r) => r.id));
  for (const r of pays.rows) if (payFlags[r.id]) r.flags = payFlags[r.id];
  let extra = null;
  if (role !== 'viewer') {
    const [funnel, winback, notesRes, tasksRes, refundsRes, renewRes] = await Promise.all([
      isOwn ? trialFunnel() : Promise.resolve(null),
      winbackList(),
      q('SELECT id, target_type, target_id, body, author_name, created_at FROM admin_notes ORDER BY id DESC LIMIT 100').catch(() => ({ rows: [] })),
      q('SELECT id, title, due_at, done, created_at FROM admin_tasks ORDER BY done ASC, due_at ASC NULLS LAST, id DESC LIMIT 100').catch(() => ({ rows: [] })),
      isOwn ? q('SELECT id, guild_id, guild_name, plan_name, remaining_days, amount, reason, actor_name, created_at FROM payment_refunds ORDER BY id DESC LIMIT 50').catch(() => ({ rows: [] })) : Promise.resolve({ rows: [] }),
      q(`SELECT s.guild_id, g.name AS guild_name, p.name AS plan_name, s.expires_at
         FROM subscriptions s LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id
         WHERE s.suspended_at IS NULL AND s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '31 days'
         ORDER BY s.expires_at LIMIT 200`).catch(() => ({ rows: [] })),
    ]);
    const goal = Number(platform?.revenue_goal) || 0;
    extra = {
      funnel, winback,
      notes: notesRes.rows, tasks: tasksRes.rows,
      refunds: refundsRes.rows.map((r) => ({ ...r, amount: Number(r.amount) || 0 })),
      renewals: renewRes.rows,
      revenueGoal: isOwn ? goal : 0,
      suspiciousCount: Object.keys(payFlags).length,
    };
  }
  return (
    <main className="container">
      {panelGateOff && (
        <div className="card" role="alert" style={{ borderColor: 'var(--red)', marginBottom: 16 }}>
          ⚠️ <b>تحذير أمني:</b> طبقة كلمة سر لوحة المالك مش مضبوطة — متغيرات <code>OWNER_PANEL_USER</code> و<code>OWNER_PANEL_PASS</code> مش موجودة، فالدخول للوحة دي معتمد على فحص <code>OWNER_IDS</code> بس. اضبط المتغيرين على Vercel وأعد النشر عشان طبقة الحماية التانية تشتغل.
        </div>
      )}
      {isOwn && (
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <a href="/admin/business" className="btn sm">📊 الأعمال — الاشتراكات والإيرادات</a>
        <a href="/admin/testimonials" className="btn sm">⭐ مراجعة آراء المستخدمين</a>
        <a href="/admin/templates" className="btn sm">🧩 قوالب السيرفرات — إضافة بالكود</a>
      </div>
      )}
      <AdminPanel role={role} plans={isOwn ? plans.rows : plans.rows.map((x) => ({ id: x.id, name: x.name }))} services={isOwn ? services : []} platform={isOwn ? platform : {}} subs={subs.rows} codes={isOwn ? codes.rows : []} coupons={isOwn ? coupons.rows : []} guilds={guilds.rows} pays={pays.rows} grants={isOwn ? grants.rows : []} monthly={isOwn ? monthly.rows : []} roleGrants={isOwn ? roleGrants.rows : []} supportRoles={isOwn ? supportRoles : []} botGuilds={botGuilds} auditLog={isOwn ? auditLog.rows : []} announcements={isOwn ? announcements.rows : []} radar={isOwn ? radar : null} growth={isOwn ? growth : []} churn={isOwn ? churn : []} botStatus={botStatusRow || null} backups={isOwn ? backupsRes.rows : []} loginLog={isOwn ? loginLogRes.rows : []} recentErrors={errorsRes.rows} dbHealth={dbHealth} adminRoles={adminRoles} chatUnread={chatUnread} cmdStats={cmdStats} extra={extra} />
    </main>
  );
}
