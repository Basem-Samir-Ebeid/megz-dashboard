import { redirect } from 'next/navigation';
import RedeemForm from '@/components/RedeemForm';
import PaymentForm from '@/components/PaymentForm';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getPlatform, getSub, isPremium } from '@/lib/platform';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export default async function Subscription({ params, searchParams }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const [p, sub, { rows: plans }, { rows: [pending] }, { rows: [lastReq] }] = await Promise.all([getPlatform(), getSub(params.id), q('SELECT * FROM plans WHERE active ORDER BY sort, id'), q("SELECT id FROM payment_requests WHERE guild_id=$1 AND status='pending' LIMIT 1", [params.id]), q('SELECT id, status, note FROM payment_requests WHERE guild_id=$1 ORDER BY id DESC LIMIT 1', [params.id])]);
  const premium = Object.entries(SVC).filter(([k, v]) => !v.soon && isPremium(p, k));
  const days = sub ? Math.ceil((new Date(sub.expires_at) - Date.now()) / 864e5) : 0;
  const titleOf = (k) => (k === '*' ? 'كل الخدمات المدفوعة' : `${SVC[k]?.icon || ''} ${SVC[k]?.title || k}`);

  return (
    <div>
      <h1>👑 إدارة الاشتراك</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>اشترك لفتح الخدمات المميزة في سيرفرك.</p>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2>حالة الاشتراك</h2>
        {sub ? (
          <p><span className="badge green">فعّال</span> خطة <b>{sub.name}</b> — بتنتهي بعد <b>{days}</b> يوم ({new Date(sub.expires_at).toLocaleDateString('ar-EG')})</p>
        ) : <p><span className="badge">مفيش اشتراك</span> <span className="muted">السيرفر على النسخة المجانية.</span></p>}
        <p style={{ marginTop: 10 }}><a href="/dashboard/subscriptions" className="linkbtn">كل اشتراكاتي ←</a></p>
        <div style={{ marginTop: 14 }}><RedeemForm guildId={params.id} /></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2>الخدمات اللي بإشتراك</h2>
        {p.all_premium ? <p>كل الخدمات حاليًا للمشتركين فقط.</p> : !premium.length ? <p className="muted">كل الخدمات مجانية حاليًا 🎉</p> : (
          <div className="chips">{premium.map(([k, v]) => <span key={k} className="chip on">{v.icon} {v.title} 👑</span>)}</div>
        )}
      </div>

      <h3 className="sec">الخطط المتاحة</h3>
      <div className="grid g2">
        {plans.map((pl) => (
          <div key={pl.id} className={`card plan ${sub?.plan_id === pl.id ? 'current' : ''}`}>
            <h2>{pl.name} {sub?.plan_id === pl.id && <span className="badge green">خطتك</span>}</h2>
            {pl.price && <div className="price">{pl.price}</div>}
            {pl.description && <p className="muted" style={{ marginBottom: 10 }}>{pl.description}</p>}
            <div className="chips">{(pl.features || []).map((f) => <span key={f} className="chip">{titleOf(f)}</span>)}</div>
            <p className="muted" style={{ fontSize: '.85rem', marginTop: 10 }}>مدة الخطة: {pl.duration_days} يوم</p>
          </div>
        ))}
      </div>
      <div className="card" id="pay" style={{ marginTop: 16, scrollMarginTop: 80 }}>
        <h2>💳 الدفع عن طريق InstaPay</h2>
        <PaymentForm guildId={params.id} initialPlan={searchParams?.renew} plans={plans.map((x) => ({ id: x.id, name: x.name, price: x.price, duration_days: x.duration_days }))} instapay={{ number: p.instapay_number, name: p.instapay_name, note: p.instapay_note }} pending={pending || null} rejected={lastReq?.status === 'rejected' ? { id: lastReq.id, note: lastReq.note || '' } : null} />
      </div>
      {p.contact_link && (
        <div className="card" style={{ marginTop: 16, textAlign: 'center' }}>
          <a className="btn primary" href={p.contact_link} target="_blank" rel="noreferrer">اشترك الآن</a>
          {p.contact_text && <p className="muted" style={{ marginTop: 8 }}>{p.contact_text}</p>}
        </div>
      )}
    </div>
  );
}
