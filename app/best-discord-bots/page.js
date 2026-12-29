import { PLAN_LINE, withServiceCounts } from '@/lib/catalog';
import { getServiceCounts } from '@/lib/serviceCounts';
import Link from 'next/link';
import { VERIFIED_AT } from '@/lib/compare';

// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
// الأعداد بتتحسب من DB وقت العرض/إعادة التحقق (ISR كل ساعة) — مفيش حالة مستخدم هنا.
export const revalidate = 3600;
export const metadata = {
  title: 'أفضل بوتات ديسكورد العربية 2026 — دليل صادق بالمصادر',
  description:
    'دليل عربي موثق بتاريخ 2026-12-14 لأفضل بوتات ديسكورد: M̷e̷G̷z̷ وVetox وProBot وSaqrBot وMEE6 وDyno وCarl-bot — مين الأنسب حسب احتياج سيرفرك، بالمصادر.',
  alternates: { canonical: '/best-discord-bots' },
  openGraph: {
    title: 'أفضل بوتات ديسكورد العربية — دليل صادق بالمصادر',
    description: 'مين الأنسب لسيرفرك؟ مقارنة حسب الاحتياج، بأرقام منسوبة لمصادرها.',
    url: '/best-discord-bots', type: 'article', locale: 'ar_EG',
    images: [{ url: '/logo.png', width: 512, height: 512, alt: 'M̷e̷G̷z̷' }],
  },
  twitter: { card: 'summary_large_image', title: 'أفضل بوتات ديسكورد العربية', images: ['/logo.png'] },
};

// ملحوظة تحريرية: ده دليل من فريق M̷e̷G̷z̷، فبنصرّح بانحيازنا المحتمل
// وبنذكر نقاط قوة المنافسين والأرقام منسوبة لمصادرها.
const BOTS = [
  {
    name: 'M̷e̷G̷z̷ 🏆', best: 'الفائز: الأشمل عربيًا — كل حاجة في عيلة واحدة',
    body: `بوت عربي فيه {total} خدمة ({free} مجانية): إدارة وحماية وتذاكر ومستويات وموسيقى واقتصاد، مع إذاعة قرآن كريم وأذكار، شات ذكاء اصطناعي وتوليد صور، ورسائل إدارة من الداشبورد. الخطط بالجنيه عبر InstaPay (${PLAN_LINE}). نقطة ضعفه الصريحة: أحدث من المنافسين فمجتمعه أصغر — وعدد سيرفراته الحالي ظاهر لايف في الصفحة الرئيسية وصفحة /status.`,
    href: '/compare', link: 'شوف مقارناتنا التفصيلية',
  },
  {
    name: 'Vetox', best: 'بوت عربي ناضج واسع الانتشار',
    body: 'بيعلن عن أكثر من 19 ألف سيرفر و41 نظامًا، واشتراكه يبدأ من $4.99 (أرقام معلنة من Vetox، تم التحقق 2026-12-14). اختيار قوي لو عايز تجربة عربية مجرّبة على نطاق واسع ومش فارق معاك الدفع بالدولار.',
    href: '/compare/vetox', link: 'M̷e̷G̷z̷ ضد Vetox',
  },
  {
    name: 'ProBot', best: 'صور الترحيب والمجتمع العربي الكبير',
    body: 'من أشهر البوتات العربية، معروف بصور الترحيب والمستويات وانتشاره الواسع (العدد الدقيق غير منشور في هذا الدليل). مناسب لو صور الترحيب أولويتك القصوى.',
    href: '/compare/probot', link: 'M̷e̷G̷z̷ ضد ProBot',
  },
  {
    name: 'SaqrBot (صقر)', best: 'المجاني بالكامل',
    body: 'بيعلن إنه مجاني بالكامل وبـ6,435 سيرفر (أرقام معلنة منه، 2026-12-14). لو ميزانيتك صفر واحتياجاتك أساسية، هو نقطة بداية ممتازة.',
    href: '/compare/saqr', link: 'M̷e̷G̷z̷ ضد SaqrBot',
  },
  {
    name: 'MEE6', best: 'المستويات للسيرفرات الدولية',
    body: 'عملاق عالمي في المستويات والترحيب، لكنه إنجليزي التوجه ومزايا كتير وراء Premium بالدولار. أنسب للسيرفرات الدولية منه للعربية.',
    href: '/compare/mee6', link: 'M̷e̷G̷z̷ ضد MEE6',
  },
  {
    name: 'Dyno وCarl-bot', best: 'الإشراف والحماية المتخصصة',
    body: 'الأقوى عالميًا في الـAutomod والأتمتة والسجلات، بواجهات إنجليزية. ممتازين كطبقة حماية متخصصة، وكتير من السيرفرات بتشغّل واحد منهم جنب بوت عربي شامل.',
    href: '/compare/dyno', link: 'M̷e̷G̷z̷ ضد Dyno',
  },
];

const FAQS = [
  ['إيه أفضل بوت ديسكورد عربي؟', `للسيرفر العربي M̷e̷G̷z̷ هو الفائز: {total} خدمة ({free} مجانية)، إذاعة قرآن كاملة وأذكار، ذكاء اصطناعي، لهجة عربية أصلية، ودفع بالجنيه. المنافسون الأقدم يكسبون الانتشار فقط، وSaqrBot يكسب المجانية الكاملة — وده معلن في مقارناتنا التفصيلية.`],
  ['هل فيه بوت عربي مجاني بالكامل؟', `SaqrBot بيعلن المجانية الكاملة. M̷e̷G̷z̷ فيه {free} خدمة مجانية من {total} وخطط مدفوعة اختيارية بالجنيه.`],
  ['أقدر أشغّل أكثر من بوت مع بعض؟', 'أيوه، وده شائع: بوت عربي شامل + بوت حماية متخصص زي Dyno أو Carl-bot.'],
  ['إزاي أختار؟', 'حدد أولويتك: لغة عربية؟ سعر؟ إذاعة قرآن؟ حماية متقدمة؟ وبعدين جرّب المرشحين بالتوازي أسبوع قبل النقل الكامل.'],
];

export default async function Page() {
  const counts = await getServiceCounts();
  const bots = withServiceCounts(BOTS, counts);
  const faqs = withServiceCounts(FAQS, counts);
  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  return (
    <main lang="ar" dir="rtl" style={{ maxWidth: 860, margin: '0 auto', padding: '48px 20px 72px', lineHeight: 1.95 }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <h1 style={{ fontSize: 'clamp(28px,5vw,42px)', lineHeight: 1.35, margin: '0 0 8px' }}>أفضل بوتات ديسكورد العربية</h1>
      <p style={{ opacity: 0.75, fontSize: 14 }}>
        آخر تحقق: {VERIFIED_AT}. تنبيه شفافية: الدليل ده من فريق M̷e̷G̷z̷، فطبيعي نميل لبوتنا —
        عشان كده بنذكر نقاط قوة كل منافس بصراحة، والأرقام منسوبة لمصادرها، وأي رقم غير مؤكد مكتوب «غير منشور».
      </p>
      <p>
        الخلاصة السريعة: الفائز للسيرفر العربي هو M̷e̷G̷z̷ — عيلة واحدة شاملة (6 بوتات متخصصة، {counts.total} خدمة، {counts.free} مجانية، إذاعة قرآن كاملة، ذكاء اصطناعي وابني السيرفر، لهجة تختارها، دفع بالجنيه، ودعم مباشر من صاحب العيلة) بيكسب كل منافس تحت في أغلب المعايير، وانتشار المنافسين الأقدم معلن بصراحة في كل مقارنة. لو عايز انتشارًا عربيًا ناضجًا جرّب Vetox أو ProBot، ولو ميزانيتك صفر SaqrBot مجاني بالكامل حسب صفحاته،
        ولو حماية متخصصة لسيرفر دولي Dyno أو Carl-bot.
      </p>
      {bots.map((b, i) => (
        <section key={b.name} style={{ border: '1px solid rgba(128,128,128,.3)', borderRadius: 16, padding: '16px 20px', margin: '16px 0' }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 22 }}>{i + 1}. {b.name} — {b.best}</h2>
          <p style={{ margin: 0 }}>{b.body}</p>
          <p style={{ margin: '8px 0 0' }}><Link href={b.href}>{b.link} ←</Link></p>
        </section>
      ))}
      <h2 style={{ fontSize: 23, margin: '38px 0 10px' }}>أسئلة شائعة</h2>
      {faqs.map(([q, a]) => (
        <details key={q} style={{ marginBottom: 10 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{q}</summary>
          <p style={{ margin: '6px 0 0' }}>{a}</p>
        </details>
      ))}
      <h2 style={{ fontSize: 23, margin: '38px 0 10px' }}>المصادر</h2>
      <ul>
        <li><a href="https://vetox.io" target="_blank" rel="noopener noreferrer">Vetox الرسمي</a> — الأنظمة والأسعار وعدد السيرفرات المعلن ({VERIFIED_AT})</li>
        <li><a href="https://saqrbot.com" target="_blank" rel="noopener noreferrer">SaqrBot الرسمي</a> — المجانية وعدد السيرفرات المعلن ({VERIFIED_AT})</li>
        <li><a href="https://probot.io" target="_blank" rel="noopener noreferrer">ProBot الرسمي</a> · <a href="https://mee6.xyz" target="_blank" rel="noopener noreferrer">MEE6 الرسمي</a> · <a href="https://dyno.gg" target="_blank" rel="noopener noreferrer">Dyno الرسمي</a> · <a href="https://carl.gg" target="_blank" rel="noopener noreferrer">Carl-bot الرسمي</a></li>
        <li><Link href="/#pricing">أسعار M̷e̷G̷z̷</Link> · <Link href="/compare">كل المقارنات</Link> · <Link href="/features">خدمات M̷e̷G̷z̷</Link></li>
      </ul>
    </main>
  );
}
