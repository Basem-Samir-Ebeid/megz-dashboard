import Link from 'next/link';
import { CATEGORIES, SVC } from '@/lib/schema';
import { SUPPORT_URL } from '@/lib/links';

// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
export const dynamic = 'force-static';
export const revalidate = 86400;
// مركز التوثيق مولّد من lib/schema.js نفسه — أي خدمة جديدة بتظهر هنا تلقائيًا.
// الصفحات ثابتة (static) بالكامل: مفيش استعلامات DB وقت الطلب.
export const metadata = { title: 'الدليل | M̷e̷G̷z̷', description: 'شرح كل خدمات وأوامر M̷e̷G̷z̷ والإعداد خطوة بخطوة.' };

const STEPS = [
  ['أضف العيلة', 'من زرار «أضف العيلة لسيرفرك» هتفتح صفحة العيلة، ضيف كل بوت عاوزه من زرار «إضافة للسيرفر» تحت كارته واختار السيرفر. لازم تكون معاك صلاحية Manage Server.'],
  ['افتح لوحة التحكم', 'سجّل دخول بديسكورد من صفحة لوحة التحكم واختار السيرفر.'],
  ['ابدأ بالإعداد السريع', 'من قايمة الإعداد في نظرة عامة: الترحيب والسجلات والحماية في دقايق.'],
  ['فعّل اللي محتاجه', 'كل الخدمات في «كل الخدمات». فعّل الخدمة واضبط روماتها وجرّب أوامرها.'],
];

export default function Docs() {
  const cats = CATEGORIES.map(([ck, cl]) => ({ ck, cl, items: Object.entries(SVC).filter(([, v]) => v.cat === ck && !v.soon && !v.only) })).filter((c) => c.items.length);
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 14px' }}>
      <h1>📚 الدليل</h1>
      <p className="muted" style={{ margin: '4px 0 18px' }}>شرح خدمات M̷e̷G̷z̷ وأوامرها. كل حاجة بتتظبط من لوحة التحكم من غير أوامر. اختار خدمة عشان تلاقي شرحها وخطوات إعدادها بالتفصيل.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>البداية السريعة</h2>
        <ol style={{ paddingInlineStart: 22, lineHeight: 2 }}>{STEPS.map(([t, d]) => <li key={t}><b>{t}</b>: {d}</li>)}</ol>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <Link className="btn primary sm" href="/family">أضف العيلة لسيرفرك</Link>
          <Link className="btn ghost sm" href="/dashboard">لوحة التحكم</Link>
          <Link className="btn ghost sm" href="/status">حالة البوت</Link>
          <Link className="btn ghost sm" href="/commands">كل الأوامر</Link>
          {SUPPORT_URL && <a className="btn ghost sm" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">سيرفر الدعم</a>}
        </div>
      </div>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>الفهرس</h2>
        <div className="chips">{cats.map((c) => <a key={c.ck} className="chip" href={`#cat-${c.ck}`}>{c.cl}</a>)}</div>
      </div>
      {cats.map((c) => (
        <section key={c.ck} id={`cat-${c.ck}`} style={{ marginBottom: 18 }}>
          <h2 style={{ margin: '18px 0 10px' }}>{c.cl}</h2>
          <div className="grid g2">
            {c.items.map(([k, v]) => (
              <Link key={k} href={`/docs/${k}`} className="card" style={{ marginBottom: 10, display: 'block', textDecoration: 'none', color: 'inherit' }}>
                <h3>{v.icon} {v.title}</h3>
                <p className="muted" style={{ margin: '6px 0' }}>{v.desc}</p>
                <span className="btn ghost sm">شرح الإعداد ←</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
