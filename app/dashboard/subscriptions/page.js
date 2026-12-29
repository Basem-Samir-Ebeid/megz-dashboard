import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import SubsTabs from '@/components/SubsTabs';
import SubsServicesNotice from '@/components/SubsServicesNotice';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { iconUrl } from '@/lib/discord';
import { isOwner } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// اشتراكاتي: إدارة الاشتراكات (تجديد/ترقية/دعوة العيلة) + سجل المدفوعات
export default async function MySubscriptions({ searchParams }) {
  searchParams = await searchParams;
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  await ensure();
  const mine = s.guilds.filter((g) => !g.staff);
  // رابط تاب خدمات الاشتراك القديم (?tab=services) بيتحول لمكانها الجديد في السايد بار
  if (searchParams?.tab === 'services') redirect(mine[0] ? `/dashboard/${mine[0].id}/subscription-services` : '/dashboard');
  const ids = mine.map((g) => g.id);
  const [{ rows: subs }, { rows: pend }, { rows: pays }] = await Promise.all([
    q(`SELECT s.guild_id, s.expires_at, s.plan_id, p.name, p.price, p.duration_days FROM subscriptions s LEFT JOIN plans p ON p.id=s.plan_id WHERE s.guild_id = ANY($1::text[]) ORDER BY s.expires_at`, [ids]),
    q("SELECT guild_id FROM payment_requests WHERE status='pending' AND guild_id = ANY($1::text[])", [ids]),
    q(`SELECT r.id, r.days, r.amount_text, r.status, r.note, r.created_at, p.name AS plan
       FROM payment_requests r LEFT JOIN plans p ON p.id=r.plan_id WHERE r.user_id=$1 ORDER BY r.id DESC LIMIT 50`, [s.user.id]),
  ]);
  const pending = new Set(pend.map((r) => r.guild_id));
  const byId = new Map(mine.map((g) => [g.id, g]));
  const now = Date.now();
  const rows = subs.map((r) => {
    const g = byId.get(r.guild_id);
    if (!g) return null;
    const left = Math.ceil((new Date(r.expires_at) - now) / 864e5);
    const total = r.duration_days || 30;
    const state = left <= 0 ? 'expired' : left <= 7 ? 'soon' : 'active';
    return {
      guild_id: r.guild_id, gname: g.name, icon: iconUrl(g.id, g.icon, 96), name: r.name, price: r.price,
      left, state, pct: left <= 0 ? 0 : Math.min(100, Math.round((left / total) * 100)),
      expires: new Date(r.expires_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }),
      pending: pending.has(r.guild_id),
      renewHref: `/dashboard/${r.guild_id}/subscription?renew=${r.plan_id || ''}#pay`,
      upgradeHref: `/dashboard/${r.guild_id}/subscription`,
      inviteHref: `/invite?guild_id=${r.guild_id}`,
    };
  }).filter(Boolean);
  const payments = pays.map((x) => ({
    id: x.id, plan: x.plan || '—', amount: x.amount_text || '—', days: x.days || 30, status: x.status, note: x.note || '',
    date: new Date(x.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }),
  }));

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <h1>👑 إدارة الاشتراكات</h1>
        <p className="muted" style={{ margin: '4px 0 22px' }}>إدارة اشتراكات سيرفراتك وسجل كل طلبات الدفع بتاعتك.</p>
        <SubsServicesNotice guildId={mine[0]?.id} />
        <SubsTabs rows={rows} payments={payments} />
      </main>
    </>
  );
}
