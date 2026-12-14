import Link from 'next/link';
import { COMPARE_LIST, VERIFIED_AT } from '@/lib/compare';

export const metadata = {
  title: 'مقارنات M̷e̷G̷z̷ مع بوتات ديسكورد الأخرى',
  description:
    'مقارنات صادقة وموثقة بالتاريخ بين M̷e̷G̷z̷ وVetox وMEE6 وProBot وDyno وSaqrBot وCarl-bot: الخدمات المجانية، الأسعار بالجنيه، إذاعة القرآن، والذكاء الاصطناعي.',
  alternates: { canonical: '/compare' },
  openGraph: {
    title: 'مقارنات M̷e̷G̷z̷ مع بوتات ديسكورد الأخرى',
    description: 'M̷e̷G̷z̷ ضد Vetox وMEE6 وProBot وDyno وSaqrBot وCarl-bot — خلاصة أولًا، ونقاط قوة المنافس مذكورة بصراحة.',
    url: '/compare',
    type: 'website',
    locale: 'ar_EG',
    images: [{ url: '/logo.png', width: 512, height: 512, alt: 'M̷e̷G̷z̷' }],
  },
};

export default function Page() {
  return (
    <main lang="ar" dir="rtl" style={{ maxWidth: 920, margin: '0 auto', padding: '48px 20px 72px', lineHeight: 1.9 }}>
      <h1 style={{ fontSize: 'clamp(28px,5vw,42px)', lineHeight: 1.35, margin: '0 0 8px' }}>
        M̷e̷G̷z̷ ضد بوتات ديسكورد الأخرى
      </h1>
      <p style={{ opacity: 0.8 }}>
        مقارنات صريحة: بنقول إمتى المنافس أنسب منا، والأرقام منسوبة لمصادرها.
        آخر تحقق: {VERIFIED_AT}. M̷e̷G̷z̷ بوت عربي فيه 80 خدمة (57 مجانية)،
        إذاعة قرآن وأذكار، ذكاء اصطناعي، وخطط بالجنيه عبر InstaPay (100/200/300ج).
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16, marginTop: 24 }}>
        {COMPARE_LIST.map((c) => (
          <Link
            key={c.slug}
            href={`/compare/${c.slug}`}
            style={{
              border: '1px solid rgba(128,128,128,.3)', borderRadius: 16,
              padding: '18px 20px', textDecoration: 'none', color: 'inherit',
            }}
          >
            <strong style={{ fontSize: 20 }}>M̷e̷G̷z̷ ضد {c.name}</strong>
            <p style={{ opacity: 0.8, margin: '8px 0 0' }}>{c.verdict}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
