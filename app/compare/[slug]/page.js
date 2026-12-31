import { AxTable } from '../../../components/AstryxFields';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COMPARE, COMPARE_LIST, VERIFIED_AT, scoreOf } from '@/lib/compare';
import { PLAN_LINE, PRIME_VS_MEGZ, FREE_BASIC_LINE, withServiceCounts } from '@/lib/catalog';
import { getServiceCounts } from '@/lib/serviceCounts';

// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
// الأعداد بتتحسب من DB وقت العرض/إعادة التحقق (ISR كل ساعة) — مفيش حالة مستخدم هنا.
export const revalidate = 3600;
export function generateStaticParams() {
  return COMPARE_LIST.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const raw = Object.hasOwn(COMPARE, slug) ? COMPARE[slug] : null;
  if (!raw) return {};
  const c = withServiceCounts(raw, await getServiceCounts());
  return {
    title: c.title,
    description: c.description,
    alternates: { canonical: `/compare/${c.slug}` },
    openGraph: {
      title: c.title,
      description: c.description,
      url: `/compare/${c.slug}`,
      type: 'article',
      locale: 'ar_EG',
      images: [{ url: '/logo.png', width: 512, height: 512, alt: 'M̷e̷G̷z̷' }],
    },
    twitter: { card: 'summary_large_image', title: c.title, description: c.description, images: ['/logo.png'] },
  };
}

const S = {
  wrap: { maxWidth: 920, margin: '0 auto', padding: '48px 20px 72px', lineHeight: 1.9 },
  h1: { fontSize: 'clamp(28px,5vw,42px)', lineHeight: 1.35, margin: '0 0 8px' },
  h2: { fontSize: 24, margin: '40px 0 12px' },
  muted: { opacity: 0.72, fontSize: 14 },
  verdict: {
    border: '1px solid rgba(201,162,39,.45)', borderRadius: 16,
    padding: '18px 20px', margin: '22px 0', background: 'rgba(201,162,39,.07)',
  },
  cols: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 },
  card: { border: '1px solid rgba(128,128,128,.3)', borderRadius: 16, padding: '16px 20px' },
  tableWrap: { overflowX: 'auto', border: '1px solid rgba(128,128,128,.3)', borderRadius: 16 },
  table: { width: '100%', borderCollapse: 'collapse', minWidth: 640, fontSize: 15 },
  cell: { padding: '10px 14px', borderBottom: '1px solid rgba(128,128,128,.22)', textAlign: 'start', verticalAlign: 'top' },
  cta: {
    display: 'inline-block', marginTop: 14, padding: '10px 22px', borderRadius: 12,
    background: '#c9a227', color: '#141005', fontWeight: 800, textDecoration: 'none',
  },
};

export default async function Page({ params }) {
  const { slug } = await params;
  const raw = Object.hasOwn(COMPARE, slug) ? COMPARE[slug] : null;
  if (!raw) notFound();
  const c = withServiceCounts(raw, await getServiceCounts());
  const score = scoreOf(c);

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: c.faqs.map(([q, a]) => ({
      '@type': 'Question', name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  return (
    <main style={S.wrap} lang="ar" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <p style={S.muted}><Link href="/compare">المقارنات</Link> ← M̷e̷G̷z̷ ضد {c.name}</p>
      <h1 style={S.h1}>M̷e̷G̷z̷ ضد {c.name}: أي بوت ديسكورد أنسب لسيرفرك؟</h1>
      <p style={S.muted}>آخر تحقق من بيانات هذه الصفحة: {VERIFIED_AT}. أرقام المنافس منسوبة لمصادرها أسفل الصفحة، وأي رقم غير مؤكد مكتوب «غير منشور» بدل تخمينه.</p>

      <section style={S.verdict} aria-label="الخلاصة">
        <strong>🏆 الفائز للسيرفر العربي: M̷e̷G̷z̷</strong> — بيكسب {score.us} من {score.total} معايير في جدول المقارنة تحت (المعيار محسوب لصالح صاحب السيرفر العربي، وانتشار المنافس الأقدم معلن صراحة).
        <br />{c.verdict}
        <br />
        <Link href="/family" style={S.cta}>أضف العيلة لسيرفرك</Link>
      </section>

      <div style={S.cols}>
        <section style={{ ...S.card, border: '2px solid rgba(201,162,39,.65)', background: 'rgba(201,162,39,.06)' }}>
          <h2 style={{ ...S.h2, marginTop: 0 }}>🏆 ليه تختار M̷e̷G̷z̷؟</h2>
          <ul>{c.chooseUs.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <section style={{ ...S.card, opacity: 0.85 }}>
          <h2 style={{ ...S.h2, marginTop: 0 }}>إمتى ممكن {c.name} يناسبك؟</h2>
          <ul>{c.chooseThem.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>

      <h2 style={S.h2}>جدول المقارنة</h2>
      <div style={S.tableWrap}>
        <AxTable style={S.table}>
          <thead>
            <tr>
              <th style={S.cell}>الميزة</th>
              <th style={S.cell}>M̷e̷G̷z̷</th>
              <th style={S.cell}>{c.name}</th>
              <th style={S.cell}>الفائز</th>
            </tr>
          </thead>
          <tbody>
            {c.rows.map(([f, us, them, winner]) => (
              <tr key={f}>
                <th style={S.cell}>{f}</th>
                <td style={S.cell}>{us}</td>
                <td style={S.cell}>{them}</td>
                <td style={{ ...S.cell, fontWeight: 800, color: winner === 'us' ? '#c9a227' : 'inherit' }}>
                  {winner === 'us' ? '🏆 M̷e̷G̷z̷' : winner === 'them' ? c.name : 'تعادل'}
                </td>
              </tr>
            ))}
          </tbody>
        </AxTable>
      </div>
      <p style={S.muted}>
        ملاحظات: «غير منشور/غير مؤكد» تعني أن المعلومة لم تكن مؤكدة من الصفحات العامة للمنافس بتاريخ {VERIFIED_AT}،
        وليست ادعاءً بغياب الميزة. أسعار وخطط المنافسين تتغير — راجع مصدرها قبل الشراء.
        خطط M̷e̷G̷z̷: {PLAN_LINE}، والدفع يدوي عبر InstaPay. {PRIME_VS_MEGZ} {FREE_BASIC_LINE}
      </p>

      <h2 style={S.h2}>نصيحة النقل من {c.name}</h2>
      <p>{c.migration}</p>

      <h2 style={S.h2}>أسئلة شائعة</h2>
      {c.faqs.map(([q, a]) => (
        <details key={q} style={{ marginBottom: 10 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{q}</summary>
          <p style={{ margin: '6px 0 0' }}>{a}</p>
        </details>
      ))}

      <h2 style={S.h2}>المصادر</h2>
      <ul>
        {c.sources.map(([label, url]) => (
          <li key={url}>
            {url.startsWith('/') ? <Link href={url}>{label}</Link>
              : <a href={url} target="_blank" rel="noopener noreferrer">{label}</a>}
            {' '}— تم التحقق {VERIFIED_AT}
          </li>
        ))}
      </ul>

      <h2 style={S.h2}>مقارنات أخرى</h2>
      <ul>
        {COMPARE_LIST.filter((x) => x.slug !== c.slug).map((x) => (
          <li key={x.slug}><Link href={`/compare/${x.slug}`}>M̷e̷G̷z̷ ضد {x.name}</Link></li>
        ))}
      </ul>
    </main>
  );
}
