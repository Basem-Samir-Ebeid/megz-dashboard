import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FEATURES, FEATURE_LIST } from '@/lib/features';
import { VERIFIED_AT } from '@/lib/compare';
import { PLAN_LINE, PRIME_VS_MEGZ, withServiceCounts } from '@/lib/catalog';
import { getServiceCounts } from '@/lib/serviceCounts';

// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
// الأعداد بتتحسب من DB وقت العرض/إعادة التحقق (ISR كل ساعة) — مفيش حالة مستخدم هنا.
export const revalidate = 3600;
export function generateStaticParams() {
  return FEATURE_LIST.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const raw = Object.hasOwn(FEATURES, slug) ? FEATURES[slug] : null;
  if (!raw) return {};
  const f = withServiceCounts(raw, await getServiceCounts());
  return {
    title: f.title,
    description: f.description,
    alternates: { canonical: `/features/${f.slug}` },
    openGraph: {
      title: f.title, description: f.description, url: `/features/${f.slug}`,
      type: 'article', locale: 'ar_EG',
      images: [{ url: '/logo.png', width: 512, height: 512, alt: 'M̷e̷G̷z̷' }],
    },
    twitter: { card: 'summary_large_image', title: f.title, description: f.description, images: ['/logo.png'] },
  };
}

const S = {
  wrap: { maxWidth: 860, margin: '0 auto', padding: '48px 20px 72px', lineHeight: 1.9 },
  h1: { fontSize: 'clamp(28px,5vw,40px)', lineHeight: 1.35, margin: '0 0 8px' },
  h2: { fontSize: 23, margin: '38px 0 10px' },
  muted: { opacity: 0.72, fontSize: 14 },
  cta: {
    display: 'inline-block', marginTop: 12, padding: '10px 22px', borderRadius: 12,
    background: '#c9a227', color: '#141005', fontWeight: 800, textDecoration: 'none',
  },
};

export default async function Page({ params }) {
  const { slug } = await params;
  const raw = Object.hasOwn(FEATURES, slug) ? FEATURES[slug] : null;
  if (!raw) notFound();
  const counts = await getServiceCounts();
  const f = withServiceCounts(raw, counts);
  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: f.faqs.map(([q, a]) => ({
      '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
  return (
    <main style={S.wrap} lang="ar" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <p style={S.muted}><Link href="/features">خدمات M̷e̷G̷z̷</Link> ← {f.name}</p>
      <h1 style={S.h1}>{f.name} في M̷e̷G̷z̷</h1>
      <p>{f.intro}</p>
      <Link href="/family" style={S.cta}>أضف العيلة لسيرفرك</Link>
      <p style={S.muted}>{counts.total} خدمة، {counts.free} منها مجانية. خطط اختيارية: {PLAN_LINE} عبر InstaPay. {PRIME_VS_MEGZ} آخر تحديث: {VERIFIED_AT}.</p>

      <h2 style={S.h2}>إيه اللي بتقدمه الخدمة؟</h2>
      <ul>{f.points.map((x) => <li key={x}>{x}</li>)}</ul>

      <h2 style={S.h2}>التفعيل في 3 خطوات</h2>
      <ol>{f.steps.map((x) => <li key={x}>{x}</li>)}</ol>

      <h2 style={S.h2}>أسئلة شائعة</h2>
      {f.faqs.map(([q, a]) => (
        <details key={q} style={{ marginBottom: 10 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{q}</summary>
          <p style={{ margin: '6px 0 0' }}>{a}</p>
        </details>
      ))}

      <h2 style={S.h2}>خدمات تانية</h2>
      <ul>
        {withServiceCounts(FEATURE_LIST, counts).filter((x) => x.slug !== f.slug).map((x) => (
          <li key={x.slug}><Link href={`/features/${x.slug}`}>{x.name}</Link></li>
        ))}
        <li><Link href="/compare">مقارنات M̷e̷G̷z̷ مع Vetox وMEE6 وProBot وDyno وSaqrBot وCarl-bot</Link></li>
        <li><Link href="/best-discord-bots">أفضل بوتات ديسكورد العربية</Link></li>
      </ul>
    </main>
  );
}
