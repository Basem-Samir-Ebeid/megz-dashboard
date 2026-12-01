import { SVC } from '@/lib/schema';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

const UNITS = { en: 'days', fr: 'jours', es: 'días', tr: 'gün', it: 'giorni' };
const DUR = { en: 'Duration: ', fr: 'Durée : ', es: 'Duración: ', tr: 'Süre: ', it: 'Durata: ' };
const FREE = { en: 'free services', fr: 'services gratuits', es: 'servicios gratis', tr: 'ücretsiz hizmet', it: 'servizi gratuiti' };

// خطط وأسعار على الصفحة الرئيسية (عرض بس، الاشتراك نفسه من لوحة التحكم)
export default function PricingSection({ plans, freeCount, signedIn }) {
  if (!plans.length) return null;
  const lang = getLang();
  const t = (x) => tr(lang, x);
  const titleOf = (k) => (k === '*' ? t('كل الخدمات المدفوعة') : `${SVC[k]?.icon || ''} ${t(SVC[k]?.title || k)}`);
  const days = (n) => {
    if (lang === 'ar') return n % 30 === 0 && n >= 30 ? `${n / 30} ${n / 30 === 1 ? 'شهر' : n / 30 === 2 ? 'شهرين' : 'شهور'}` : `${n} يوم`;
    return `${n} ${UNITS[lang] || UNITS.en}`;
  };
  const MAX = 8;
  return (
    <section className="pricing" id="pricing">
      <h2 className="sec">{t('الخطط والأسعار')}</h2>
      <div className="grid g3">
        {freeCount > 0 && (
          <div className="card plan">
            <h3>{t('مجاني')}</h3>
            <div className="price">0</div>
            <p className="muted">{t('الميزات الأساسية لأي سيرفر.')}</p>
            <ul className="plan-list"><li>{lang === 'ar' ? `${freeCount} خدمة مجانية` : `${freeCount} ${FREE[lang] || FREE.en}`}</li><li>{t('لوحة تحكم كاملة')}</li></ul>
          </div>
        )}
        {plans.map((pl) => {
          const f = pl.features || [];
          const shown = f.slice(0, MAX);
          return (
            <div key={pl.id} className="card plan">
              <h3>{pl.name}</h3>
              {pl.price && <div className="price">{pl.price}</div>}
              <div className="muted" style={{ fontSize: '.85rem' }}>{lang === 'ar' ? `المدة: ${days(pl.duration_days)}` : `${DUR[lang] || DUR.en}${days(pl.duration_days)}`}</div>
              {pl.description && <p className="muted" style={{ margin: '8px 0' }}>{pl.description}</p>}
              <div className="chips" style={{ marginTop: 10 }}>
                {shown.map((k) => <span key={k} className="chip">{titleOf(k)}</span>)}
                {f.length > MAX && <span className="chip">+{f.length - MAX}</span>}
              </div>
              <a href={signedIn ? '/dashboard' : '/api/auth/login'} className="btn primary sm" style={{ marginTop: 14 }}>{t('اشترك من لوحة التحكم')}</a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
