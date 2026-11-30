import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import AdminPanel from '@/components/AdminPanel';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner, getPlatform } from '@/lib/platform';
import { getRoles, getOwnerIds, getUsers, iconUrl } from '@/lib/discord';
import { SVC } from '@/lib/schema';
import { gateOk } from '@/lib/adminGate';
import AdminLogin from '@/components/AdminLogin';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!isOwner(s.user.id)) {
    return (
      <>
        <Topbar user={s.user} />
        <main className="container"><div className="card empty">🔒 الصفحة دي لمالك البوت بس.<br /><span className="muted" style={{ fontSize: '.85rem' }}>لو إنت المالك: ضيف الـ ID بتاعك في متغير OWNER_IDS على Vercel وأعد النشر.</span><div style={{ marginTop: 12 }}>الـ ID بتاع حسابك على ديسكورد:<br /><code style={{ fontSize: '1.1rem', userSelect: 'all' }}>{s.user.id}</code></div></div></main>
      </>
    );
  }
  if (!gateOk(s.id)) {
    return (
      <>
        <Topbar user={s.user} />
        <main className="container"><AdminLogin /></main>
      </>
    );
  }
  await ensure();
  const [plans, subs, codes, guilds, platform, pays, grants, roleGrants, monthly, coupons] = await Promise.all([
    q('SELECT * FROM plans ORDER BY sort, id'),
    q(`SELECT s.guild_id, s.expires_at, p.name AS plan_name, g.name AS guild_name FROM subscriptions s
       LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id WHERE s.expires_at > NOW() ORDER BY s.expires_at`),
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
  ]);
  const sg = String(platform?.support_guild_id || '').trim();
  const supportRoles = /^\d{17,20}$/.test(sg) ? ((await getRoles(sg)) || []).filter((r) => r.id !== sg && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name })) : [];
  const { rows: gl } = await q(`SELECT g.guild_id, g.name, g.icon, g.member_count, g.first_seen, g.updated_at, p.name AS plan_name, s.expires_at
    FROM bot_guilds g LEFT JOIN subscriptions s ON s.guild_id=g.guild_id AND s.expires_at > NOW() LEFT JOIN plans p ON p.id=s.plan_id ORDER BY g.first_seen DESC NULLS LAST LIMIT 300`);
  const owners = await getOwnerIds(gl.slice(0, 100).map((g) => g.guild_id)).catch(() => ({}));
  const ownerUsers = await getUsers(Object.values(owners).filter(Boolean)).catch(() => ({}));
  const botGuilds = gl.map((g) => ({ id: g.guild_id, name: g.name, icon: iconUrl(g.guild_id, g.icon, 64), members: g.member_count, first_seen: g.first_seen, updated_at: g.updated_at, plan: g.plan_name, expires_at: g.expires_at, owner_id: owners[g.guild_id] || null, owner_name: ownerUsers[owners[g.guild_id]]?.username || null }));
  const services = Object.entries(SVC).filter(([, v]) => !v.soon).map(([key, v]) => ({ key, icon: v.icon, title: v.title, cat: v.cat }));
  return (
    <>
      <Topbar user={s.user} />
      <main className="container">
        <h1>👑 لوحة المالك</h1>
        <p className="muted" style={{ margin: '4px 0 20px' }}>الخطط، والخدمات اللي بإشتراك، والاشتراكات والأكواد.</p>
        <AdminPanel plans={plans.rows} services={services} platform={platform} subs={subs.rows} codes={codes.rows} coupons={coupons.rows} guilds={guilds.rows} pays={pays.rows} grants={grants.rows} monthly={monthly.rows} roleGrants={roleGrants.rows} supportRoles={supportRoles} botGuilds={botGuilds} />
      </main>
    </>
  );
}
