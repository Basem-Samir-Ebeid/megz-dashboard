import Link from 'next/link';
import { FEATURE_LIST } from '@/lib/features';
import { withServiceCounts } from '@/lib/catalog';
import { getServiceCounts } from '@/lib/serviceCounts';

// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
// الأعداد بتتحسب من DB وقت العرض/إعادة التحقق (ISR كل ساعة) — مفيش حالة مستخدم هنا.
export const revalidate = 3600;
export const metadata = {
  title: 'خدمات M̷e̷G̷z̷ — إذاعة قرآن، حماية، تذاكر، مستويات',
  description: 'أبرز خدمات بوت M̷e̷G̷z̷ العربي: إذاعة القرآن الكريم، الإشراف بالذكاء الاصطناعي، الحماية من النيوك، التذاكر، والمستويات.',
  alternates: { canonical: '/features' },
  openGraph: {
    title: 'خدمات M̷e̷G̷z̷', url: '/features', type: 'website', locale: 'ar_EG',
    description: 'إذاعة قرآن، إشراف ذكي، حماية من النيوك، تذاكر، مستويات — في بوت عربي واحد.',
    images: [{ url: '/logo.png', width: 512, height: 512, alt: 'M̷e̷G̷z̷' }],
  },
};

export default async function Page() {
  const counts = await getServiceCounts();
  const list = withServiceCounts(FEATURE_LIST, counts);
  return (
    <main lang="ar" dir="rtl" style={{ maxWidth: 920, margin: '0 auto', padding: '48px 20px 72px', lineHeight: 1.9 }}>
      <h1 style={{ fontSize: 'clamp(28px,5vw,42px)', lineHeight: 1.35, margin: '0 0 8px' }}>خدمات M̷e̷G̷z̷</h1>
      <p style={{ opacity: 0.85 }}>{counts.total} خدمة في بوت عربي واحد، {counts.free} منها مجانية. دي أبرزها:</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16, marginTop: 22 }}>
        {list.map((f) => (
          <Link key={f.slug} href={`/features/${f.slug}`} style={{ border: '1px solid rgba(128,128,128,.3)', borderRadius: 16, padding: '18px 20px', textDecoration: 'none', color: 'inherit' }}>
            <strong style={{ fontSize: 19 }}>{f.name}</strong>
            <p style={{ opacity: 0.8, margin: '8px 0 0' }}>{f.intro}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
