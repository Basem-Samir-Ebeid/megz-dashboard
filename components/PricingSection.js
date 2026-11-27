import { SVC } from '@/lib/schema';

const titleOf = (k, en) => (k === '*' ? (en ? 'All paid services' : 'كل الخدمات المدفوعة') : `${SVC[k]?.icon || ''} ${SVC[k]?.title || k}`);
const days = (n, en) => (en ? `${n} days` : n % 30 === 0 && n >= 30 ? `${n / 30} ${n / 30 === 1 ? 'شهر' : n / 30 === 2 ? 'شهرين' : 'شهور'}` : `${n} يوم`);

// خطط وأسعار على الصفحة الرئيسية (عرض بس، الاشتراك نفسه من لوحة التحكم)
export default function PricingSection({ plans, freeCount, en, signedIn }) {
  if (!plans.length) return null;
  const MAX = 8;
  return (
    <section className="pricing" id="pricing">
      <h2 className="sec">{en ? 'Plans and pricing' : 'الخطط والأسعار'}</h2>
      <div className="grid g3">
        {freeCount > 0 && (
          <div className="card plan">
            <h3>{en ? 'Free' : 'مجاني'}</h3>
            <div className="price">0</div>
            <p className="muted">{en ? 'Core features for any server.' : 'الميزات الأساسية لأي سيرفر.'}</p>
            <ul className="plan-list"><li>{en ? `${freeCount} free services` : `${freeCount} خدمة مجانية`}</li><li>{en ? 'Web dashboard' : 'لوحة تحكم كاملة'}</li></ul>
          </div>
        )}
        {plans.map((pl) => {
          const f = pl.features || [];
          const shown = f.slice(0, MAX);
          return (
            <div key={pl.id} className="card plan">
              <h3>{pl.name}</h3>
              {pl.price && <div className="price">{pl.price}</div>}
              <div className="muted" style={{ fontSize: '.85rem' }}>{en ? `Duration: ${days(pl.duration_days, true)}` : `المدة: ${days(pl.duration_days, false)}`}</div>
              {pl.description && <p className="muted" style={{ margin: '8px 0' }}>{pl.description}</p>}
              <div className="chips" style={{ marginTop: 10 }}>
                {shown.map((k) => <span key={k} className="chip">{titleOf(k, en)}</span>)}
                {f.length > MAX && <span className="chip">+{f.length - MAX}</span>}
              </div>
              <a href={signedIn ? '/dashboard' : '/api/auth/login'} className="btn primary sm" style={{ marginTop: 14 }}>{en ? 'Subscribe from the dashboard' : 'اشترك من لوحة التحكم'}</a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
