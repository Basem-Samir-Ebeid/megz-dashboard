import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import AdminPanel from '@/components/AdminPanel';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner, getPlatform } from '@/lib/platform';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!isOwner(s.user.id)) {
    return (
      <>
        <Topbar user={s.user} />
        <main className="container"><div className="card empty">🔒 الصفحة دي لمالك البوت بس.<br /><span className="muted" style={{ fontSize: '.85rem' }}>ضيف ID حسابك في متغير OWNER_IDS على Vercel وأعد النشر.</span></div></main>
      </>
    );
  }
  await ensure();
  const [plans, subs, codes, guilds, platform] = await Promise.all([
    q('SELECT * FROM plans ORDER BY sort, id'),
    q(`SELECT s.guild_id, s.expires_at, p.name AS plan_name, g.name AS guild_name FROM subscriptions s
       LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id WHERE s.expires_at > NOW() ORDER BY s.expires_at`),
    q('SELECT c.code, c.days, c.used_by_guild, p.name AS plan_name FROM codes c LEFT JOIN plans p ON p.id=c.plan_id ORDER BY c.created_at DESC LIMIT 60'),
    q('SELECT guild_id, name FROM bot_guilds ORDER BY name'),
    getPlatform(),
  ]);
  const services = Object.entries(SVC).filter(([, v]) => !v.soon).map(([key, v]) => ({ key, icon: v.icon, title: v.title }));
  return (
    <>
      <Topbar user={s.user} />
      <main className="container">
        <h1>👑 لوحة المالك</h1>
        <p className="muted" style={{ margin: '4px 0 20px' }}>الخطط، والخدمات اللي بإشتراك، والاشتراكات والأكواد.</p>
        <AdminPanel plans={plans.rows} services={services} platform={platform} subs={subs.rows} codes={codes.rows} guilds={guilds.rows} />
      </main>
    </>
  );
}
