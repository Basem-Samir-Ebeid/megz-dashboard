import { SVC } from '@/lib/schema';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import PlanFeatures from '@/components/PlanFeatures';

const UNITS = { en: 'days', fr: 'jours', es: 'días', tr: 'gün', it: 'giorni' };
const DUR = { en: 'Duration: ', fr: 'Durée : ', es: 'Duración: ', tr: 'Süre: ', it: 'Durata: ' };
const FREE = { en: 'free services', fr: 'services gratuits', es: 'servicios gratis', tr: 'ücretsiz hizmet', it: 'servizi gratuiti' };

// خطط وأسعار على الصفحة الرئيسية (عرض بس، الاشتراك نفسه من لوحة التحكم)
export default async function PricingSection({ plans, freeCount, signedIn }) {
  if (!plans.length) return null;
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const titleOf = (k) => (k === '*' ? t('كل الخدمات المدفوعة') : `${SVC[k]?.icon || ''} ${t(SVC[k]?.title || k)}`);
  const days = (n) => {
    if (lang === 'ar') return n % 30 === 0 && n >= 30 ? `${n / 30} ${n / 30 === 1 ? 'شهر' : n / 30 === 2 ? 'شهرين' : 'شهور'}` : `${n} يوم`;
    return `${n} ${UNITS[lang] || UNITS.en}`;
  };
  // خطة فيها '*' يعني كل الخدمات المدفوعة: نجمع مفاتيح خدمات الخطط المدفوعة التانية عشان نعرضها كلها بدل شارة واحدة
  const paidKeys = [...new Set(plans.flatMap((p) => (p.features || []).filter((k) => k !== '*')))];
  return (
    <section className="pricing" id="pricing">
      <h2 className="sec">{t('الخطط والأسعار')}</h2>
      <p className="muted" style={{ textAlign: 'center', maxWidth: 720, margin: '0 auto 18px' }}>{t('الاشتراك واحد للعيلة كلها: الرئيسي وPop وRock وJazz وQuran وVoice، وكل بوت بخدماته من نفس لوحة التحكم.')}</p>
      <div className="grid g3">
        {freeCount > 0 && (
          <div className="card plan">
            <h3>{t('مجاني')}</h3>
            <div className="price">0</div>
            <p className="muted">{t('الميزات الأساسية لأي سيرفر.')}</p>
            <ul className="plan-list"><li>{lang === 'ar' ? `${freeCount} خدمة مجانية من أصل ${Object.keys(SVC).length}` : `${freeCount} ${FREE[lang] || FREE.en}`}</li><li>{t('لوحة تحكم كاملة')}</li></ul>
            <a href={signedIn ? '/dashboard' : '/api/auth/login'} className="btn primary sm" style={{ marginTop: 14 }}>{t('ابدأ مجانًا')}</a>
          </div>
        )}
        {plans.map((pl) => {
          const raw = pl.features || [];
          let f = raw;
          if (raw.includes('*')) {
            // خطة الكل (*): رتّب الخدمات بحيث تتصدّر الخدمات غير الموجودة في أكبر خطة تانية، ثم الزائدة عن أصغر خطة — عشان معاينة أول 8 شرائح متبقاش نسخة من خطة أرخص (مراجعة التصميم 2026-12-10)
            const others = plans.filter((x) => !(x.features || []).includes('*')).map((x) => x.features || []);
            const biggest = others.reduce((a, b) => (b.length > a.length ? b : a), []);
            const smallest = others.reduce((a, b) => (b.length < a.length ? b : a), others[0] || []);
            const all = paidKeys.length ? paidKeys : raw;
            f = [...all.filter((k) => !biggest.includes(k)), ...all.filter((k) => biggest.includes(k) && !smallest.includes(k)), ...all.filter((k) => smallest.includes(k))];
          }
          const shown = f;
          return (
            <div key={pl.id} className={`card plan${pl.highlighted ? ' featured' : ''}`}>
              {pl.highlighted && <span className="plan-badge">⭐ {t('الأفضل قيمة')}</span>}
              <h3>{pl.name}</h3>
              {pl.price && <div className="price">{pl.price}</div>}
              <div className="muted" style={{ fontSize: '.85rem' }}>{lang === 'ar' ? `المدة: ${days(pl.duration_days)}` : `${DUR[lang] || DUR.en}${days(pl.duration_days)}`}</div>
              {pl.description && <p className="muted" style={{ margin: '8px 0' }}>{pl.description}</p>}
              <PlanFeatures items={shown.map(titleOf)} moreLabel={t('خدمة أخرى')} showAllLabel={t('عرض الكل')} showLessLabel={t('عرض أقل')} />
              <a href={signedIn ? '/dashboard' : '/api/auth/login'} className="btn primary sm" style={{ marginTop: 14 }}>{t('اشترك من لوحة التحكم')}</a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
