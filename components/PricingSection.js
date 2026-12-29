import { SVC } from '@/lib/schema';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import PlanFeatures from '@/components/PlanFeatures';
import { SERVICE_TOTAL, FREE_BASIC_SERVICES, PRIME_VS_MEGZ, FREE_BASIC_LINE } from '@/lib/catalog';

const UNITS = { en: 'days', fr: 'jours', es: 'días', tr: 'gün', it: 'giorni' };
const DUR = { en: 'Duration: ', fr: 'Durée : ', es: 'Duración: ', tr: 'Süre: ', it: 'Durata: ' };
const FREE = { en: 'free services', fr: 'services gratuits', es: 'servicios gratis', tr: 'ücretsiz hizmet', it: 'servizi gratuiti' };

// خطط وأسعار على الصفحة الرئيسية (عرض بس، الاشتراك نفسه من لوحة التحكم)
export default async function PricingSection({ plans, freeCount, signedIn }) {
  if (!plans.length) return null;
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const titleOf = (k) => (k === '*' ? t('كل الخدمات المدفوعة') : t(SVC[k]?.title || k));
  // فرق واحد واضح لكل خطة يتشاف من أول نظرة (تدقيق تصميم 2026-12-29)
  const PLAN_DIFF = { Go: 'الأساسيات المدفوعة بسعر أقل', Prime: 'كل الخدمات المدفوعة + أولوية دعم', 'MêGz': 'كل حاجة + أولوية دعم قصوى ومميزات إضافية' };
  const days = (n) => {
    if (lang === 'ar') return n % 30 === 0 && n >= 30 ? `${n / 30} ${n / 30 === 1 ? 'شهر' : n / 30 === 2 ? 'شهرين' : 'شهور'}` : `${n} يوم`;
    return `${n} ${UNITS[lang] || UNITS.en}`;
  };
  // خطة فيها '*' يعني كل الخدمات المدفوعة: نجمع مفاتيح خدمات الخطط المدفوعة التانية عشان نعرضها كلها بدل شارة واحدة
  const paidKeys = [...new Set(plans.flatMap((p) => (p.features || []).filter((k) => k !== '*' && !FREE_BASIC_SERVICES.includes(k))))];
  return (
    <section className="pricing" id="pricing">
      <h2 className="sec">{t('الخطط والأسعار')}</h2>
      <p className="muted" style={{ textAlign: 'center', maxWidth: 720, margin: '0 auto 18px' }}>{t('الاشتراك واحد للعيلة كلها: الرئيسي وPop وRock وJazz وMeGz Islamic وVoice، وكل بوت بخدماته من نفس لوحة التحكم.')}</p>
      <div className="grid g3">
        {freeCount > 0 && (
          <div className="card plan">
            <h3>{t('مجاني')}</h3>
            <div className="price">0</div>
            <p className="muted">{t('الميزات الأساسية لأي سيرفر.')}</p>
            <ul className="plan-list"><li>{lang === 'ar' ? `${freeCount} خدمة مجانية من أصل ${SERVICE_TOTAL}` : `${freeCount} ${FREE[lang] || FREE.en}`}</li><li>{t('لوحة تذاكر واحدة + حماية أساسية')}</li><li>{t('لوحة تحكم كاملة')}</li></ul>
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
              {pl.highlighted && <span className="plan-badge">{t('الأفضل قيمة')}</span>}
              <h3>{pl.name}</h3>
              {pl.price && <div className="price">{pl.price}</div>}
              <div className="muted" style={{ fontSize: '.85rem' }}>{lang === 'ar' ? `المدة: ${days(pl.duration_days)}` : `${DUR[lang] || DUR.en}${days(pl.duration_days)}`}</div>
              {PLAN_DIFF[pl.name] && <p style={{ margin: '8px 0', fontWeight: 800, color: '#f5c542' }}>{t(PLAN_DIFF[pl.name])}</p>}
              {pl.description && pl.description !== PLAN_DIFF[pl.name] && <p className="muted" style={{ margin: '8px 0' }}>{pl.description}</p>}
              <PlanFeatures items={shown.map(titleOf)} moreLabel={t('خدمة أخرى')} showAllLabel={t('عرض الكل')} showLessLabel={t('عرض أقل')} />
              <a href={signedIn ? '/dashboard' : '/api/auth/login'} className="btn primary sm" style={{ marginTop: 14 }}>{t('اشترك من لوحة التحكم')}</a>
            </div>
          );
        })}
      </div>
      <h3 style={{ textAlign: 'center', margin: '34px 0 14px' }}>{t('مقارنة سريعة بين الخطط')}</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560, textAlign: 'center' }}>
          <thead>
            <tr>
              <th style={{ padding: 10, borderBottom: '2px solid rgba(245,197,66,.5)' }}>{t('الميزة')}</th>
              {freeCount > 0 && <th style={{ padding: 10, borderBottom: '2px solid rgba(245,197,66,.5)' }}>{t('مجاني')}</th>}
              {plans.map((pl) => <th key={pl.id} style={{ padding: 10, borderBottom: '2px solid rgba(245,197,66,.5)', color: pl.highlighted ? '#f5c542' : undefined }}>{pl.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {[
              [t('السعر'), '0', (pl) => pl.price || '—'],
              [t('المدة'), t('دائمًا'), (pl) => days(pl.duration_days)],
              [t('الخدمات المجانية'), freeCount > 0 ? freeCount : '✓', () => '✓'],
              [t('الخدمات المدفوعة'), '—', (pl) => (pl.features || []).includes('*') ? t('كلها') : (pl.features || []).length],
              [t('MeGz Pop (موسيقى مجانية)'), '✓', () => '✓'],
              [t('Rock وJazz (موسيقى إضافية)'), '—', () => '✓'],
              [t('MeGz Islamic وحارس الصوت'), t('حسب بوابة الخدمة'), () => '✓'],
              [t('لوحة تحكم كاملة'), '✓', () => '✓'],
              [t('تجربة مجانية 7 أيام'), '✓', () => '—'],
            ].map(([label, free, fn]) => (
              <tr key={label}>
                <td style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,.08)', textAlign: 'start', fontWeight: 700 }}>{label}</td>
                {freeCount > 0 && <td style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,.08)' }}>{free}</td>}
                {plans.map((pl) => <td key={pl.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,.08)' }}>{fn(pl)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ textAlign: 'center', marginTop: 16 }}>
        {t('خدمات الاشتراك:')} {paidKeys.map((k) => titleOf(k)).join(' · ') || t('كل الخدمات المقفولة بالتاج في لوحة التحكم')}
      </p>
      <p className="muted" style={{ textAlign: 'center', maxWidth: 760, margin: '10px auto 0' }}>{PRIME_VS_MEGZ}</p>
      <p className="muted" style={{ textAlign: 'center', maxWidth: 760, margin: '6px auto 0' }}>{FREE_BASIC_LINE}</p>
      <p className="muted" style={{ textAlign: 'center' }}>{t('الاشتراك واحد للعيلة كلها، والدفع يدوي بـInstaPay من صفحة «إدارة الاشتراكات» في لوحة تحكم سيرفرك.')}</p>
    </section>
  );
}
