import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import RedeemForm from '@/components/RedeemForm';
import PaymentForm from '@/components/PaymentForm';
import PlanCards from '@/components/PlanCards';
import TrialCard from '@/components/TrialCard';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getPlatform, getSub, isPremium } from '@/lib/platform';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export default async function Subscription({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const [p, sub, { rows: plans }, { rows: [pending] }, { rows: [lastReq] }, { rows: [trial] }] = await Promise.all([getPlatform(), getSub(params.id), q('SELECT * FROM plans WHERE active ORDER BY sort, id'), q("SELECT id FROM payment_requests WHERE guild_id=$1 AND status='pending' LIMIT 1", [params.id]), q('SELECT id, status, note FROM payment_requests WHERE guild_id=$1 ORDER BY id DESC LIMIT 1', [params.id]), q("SELECT 1 AS used FROM codes WHERE kind='trial' AND used_by_guild=$1 LIMIT 1", [params.id])]);
  const isOwner = !!s.guilds.find((x) => x.id === params.id)?.owner;
  const premium = Object.entries(SVC).filter(([k, v]) => !v.soon && isPremium(p, k));
  const days = sub ? Math.ceil((new Date(sub.expires_at) - Date.now()) / 864e5) : 0;
  const titleOf = (k) => (k === '*' ? 'كل الخدمات المدفوعة' : `${SVC[k]?.icon || ''} ${SVC[k]?.title || k}`);
  const freeCount = Object.values(SVC).filter((v) => !v.soon).length - premium.length;
  const icons = ['⭐', '👑', '💎'];
  const toCard = (pl, i, isYearly) => {
    const num = pl.price_num != null && Number.isFinite(Number(pl.price_num)) && Number(pl.price_num) > 0 ? Number(pl.price_num) : null;
    return { id: pl.id, icon: icons[i % icons.length], name: pl.name, desc: pl.description || '',
      perMonth: num != null ? (isYearly ? Math.round(num / 12) : num) : (pl.price || '—'), unit: num != null ? 'جنيه / شهر' : '',
      total: isYearly && num != null ? num : null, price_num: num, items: (pl.features || []).map(titleOf),
      hero: !!pl.highlighted, current: sub?.plan_id === pl.id };
  };
  const monthly = plans.filter((pl) => pl.period !== 'year').map((pl, i) => toCard(pl, i, false));
  const yearly = plans.filter((pl) => pl.period === 'year').map((pl, i) => toCard(pl, i, true));
  const freeCard = { icon: '🆓', name: 'مجاني', perMonth: 0, unit: 'جنيه / شهر', items: [`${freeCount} خدمة مجانية`, 'لوحة تحكم كاملة'], free: true, current: !sub };

  return (
    <div>
      <h1>👑 إدارة الاشتراك</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>اشترك لفتح الخدمات المميزة في سيرفرك.</p>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>حالة الاشتراك</h2>
        {sub ? (
          <p><span className="badge green">فعّال</span> خطة <b>{sub.name}</b> — بتنتهي بعد <b>{days}</b> يوم ({new Date(sub.expires_at).toLocaleDateString('ar-EG')})</p>
        ) : <p><span className="badge">مفيش اشتراك</span> <span className="muted">السيرفر على النسخة المجانية.</span></p>}
        <p style={{ marginTop: 10 }}><a href="/dashboard/subscriptions" className="linkbtn">كل اشتراكاتي ←</a></p>
        <div style={{ marginTop: 14 }}><RedeemForm guildId={params.id} /></div>
      </AxCard>

      <TrialCard guildId={params.id} isOwner={isOwner} trialUsed={!!trial} hasSub={!!sub} />

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>الخدمات اللي بإشتراك</h2>
        {p.all_premium ? <p>كل الخدمات حاليًا للمشتركين فقط.</p> : !premium.length ? <p className="muted">كل الخدمات مجانية حاليًا 🎉</p> : (
          <div className="chips">{premium.map(([k, v]) => <span key={k} className="chip on">{v.icon} {v.title} 👑</span>)}</div>
        )}
      </AxCard>

      <h3 className="sec">الخطط المتاحة</h3>
      <PlanCards guildId={params.id} free={freeCard} monthly={monthly} yearly={yearly} />
      <AxCard className="card" id="pay" style={{ marginTop: 16, scrollMarginTop: 80 }}>
        <h2>💳 الدفع عن طريق InstaPay</h2>
        <PaymentForm guildId={params.id} initialPlan={searchParams?.plan || searchParams?.renew} plans={plans.map((x) => ({ id: x.id, name: x.name, price: x.price, duration_days: x.duration_days }))} instapay={{ number: p.instapay_number, name: p.instapay_name, note: p.instapay_note }} pending={pending || null} rejected={lastReq?.status === 'rejected' ? { id: lastReq.id, note: lastReq.note || '' } : null} />
      </AxCard>
      {p.contact_link && (
        <AxCard className="card" style={{ marginTop: 16, textAlign: 'center' }}>
          <a className="btn primary" href={p.contact_link} target="_blank" rel="noreferrer">اشترك الآن</a>
          {p.contact_text && <p className="muted" style={{ marginTop: 8 }}>{p.contact_text}</p>}
        </AxCard>
      )}
    </div>
  );
}
