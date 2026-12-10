import { listPublished } from '@/lib/reviews';

// قسم شهادات الصفحة الرئيسية: بيعرض بس الآراء المنشورة من لوحة المراجعة
// (موافقة صريحة من صاحب السيرفر + اعتماد مالك المنصة). صفر آراء = القسم مش بيظهر خالص.
export default async function TestimonialsSection({ t }) {
  const rows = await listPublished(6);
  if (!rows.length) return null;
  return (
    <section className="home-testimonials">
      <h2 className="sec">{t('آراء أصحاب السيرفرات')}</h2>
      <div className="grid g3">
        {rows.map((r) => (
          <div key={r.id} className="card testi-card">
            <div className="testi-stars" aria-label={`${r.stars}/5`}>{'⭐'.repeat(r.stars)}</div>
            {r.text ? <p className="testi-text">«{r.text}»</p> : null}
            <div className="testi-guild">🛡️ {r.guild_name || 'سيرفر على ديسكورد'}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
