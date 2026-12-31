import { AxTable } from '../../../components/AstryxFields';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATEGORIES, SVC } from '@/lib/schema';

// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
export const dynamic = 'force-static';
export const revalidate = 86400;
// صفحة توثيق لكل خدمة، مولّدة وقت البناء من lib/schema.js (نفس مصدر لوحة التحكم)
// فالشرح عمره ما يخرج عن الإعدادات الحقيقية. ثابتة بالكامل (SSG).
export function generateStaticParams() {
  return Object.entries(SVC).filter(([, v]) => !v.soon).map(([service]) => ({ service }));
}

export async function generateMetadata({ params }) {
  params = await params; // Next 15: params is a Promise
  const v = SVC[params.service];
  if (!v) return { title: 'الدليل | M̷e̷G̷z̷' };
  return { title: `${v.title} | دليل M̷e̷G̷z̷`, description: v.desc || `شرح إعداد خدمة ${v.title} في M̷e̷G̷z̷ خطوة بخطوة.` };
}

const TYPE_AR = {
  bool: 'تشغيل / إيقاف', number: 'رقم', text: 'نص قصير', textarea: 'نص طويل', message: 'رسالة قابلة للتخصيص',
  select: 'اختيار من قائمة', channel: 'روم نصي', voice: 'روم صوتي', vchannels: 'رومات صوتية', channels: 'رومات',
  category: 'كاتيجوري (قسم)', role: 'رتبة', roles: 'رتب', color: 'لون', image: 'صورة', imageurl: 'رابط صورة',
  list: 'قائمة عناصر', template: 'قالب جاهز', adhan: 'إعدادات الأذان', logevents: 'أحداث السجل', hidden: 'داخلي',
  welcomepreview: 'معاينة', file: 'ملف',
};
const typeAr = (t) => TYPE_AR[t] || t || '—';

function FieldRow({ f, depth = 0 }) {
  if (!f.label) return null;
  return (
    <>
      <tr>
        <td style={{ paddingInlineStart: depth ? 26 : undefined }}>{depth ? '↳ ' : ''}<b>{f.label}</b></td>
        <td className="muted">{typeAr(f.type)}</td>
        <td className="muted">
          {f.hint || ''}
          {Array.isArray(f.options) && f.options.length > 0 && <span>{f.hint ? ' — ' : ''}الاختيارات: {f.options.map((o) => (Array.isArray(o) ? o[1] : o)).join('، ')}</span>}
          {f.def !== undefined && f.def !== '' && f.def !== null && typeof f.def !== 'object' && <span> (الافتراضي: {String(f.def)})</span>}
          {(f.min !== undefined || f.max !== undefined) && f.type === 'number' && <span> ({f.min ?? '…'} – {f.max ?? '…'})</span>}
        </td>
      </tr>
      {Array.isArray(f.item) && f.item.map((sub, i) => <FieldRow key={i} f={sub} depth={depth + 1} />)}
    </>
  );
}

export default async function ServiceDoc({ params }) {
  params = await params; // Next 15: params is a Promise
  const v = SVC[params.service];
  if (!v || v.soon) notFound();
  const catLabel = CATEGORIES.find(([ck]) => ck === v.cat)?.[1] || '';
  const fields = (v.fields || []).filter((f) => f.label);
  const siblings = Object.entries(SVC).filter(([k, x]) => x.cat === v.cat && k !== params.service && !x.soon && !x.only).slice(0, 6);
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 14px' }}>
      <p className="muted" style={{ marginBottom: 10 }}><Link href="/docs">📚 الدليل</Link>{catLabel && <> · {catLabel}</>}</p>
      <h1>{v.icon} {v.title}</h1>
      <p style={{ margin: '8px 0 18px', lineHeight: 1.9 }}>{v.desc}</p>
      {v.note && <div className="card" style={{ marginBottom: 14 }}><b>📌 ملحوظة</b><p className="muted" style={{ margin: '6px 0 0', lineHeight: 1.9 }}>{v.note}</p></div>}

      <div className="card" style={{ marginBottom: 14 }}>
        <h2>إزاي تظبطها؟</h2>
        <ol style={{ paddingInlineStart: 22, lineHeight: 2 }}>
          <li>افتح <Link href="/dashboard">لوحة التحكم</Link> وسجّل دخول بديسكورد، واختار سيرفرك.</li>
          <li>من تبويب «الخدمات» افتح خدمة «{v.title}».</li>
          <li>فعّل الخدمة من مفتاح التفعيل أعلى صفحة الخدمة (لو الخدمة لها مفتاح).</li>
          <li>ظبّط الإعدادات اللي تحت حسب احتياج سيرفرك، واضغط حفظ — التغيير بيشتغل فورًا من غير ريستارت.</li>
          <li>جرّب الخدمة في السيرفر (أو بأوامرها اللي تحت) واتأكد إن البوت عنده الصلاحيات والرتب اللازمة.</li>
        </ol>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <Link className="btn primary sm" href="/dashboard">فتح لوحة التحكم</Link>
          <Link className="btn ghost sm" href="/commands">صفحة الأوامر</Link>
        </div>
      </div>

      {v.commands?.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>الأوامر المرتبطة</h2>
          <div className="chips" style={{ marginTop: 8 }}>{v.commands.map((x) => <code key={x} className="chip" style={{ cursor: 'default' }}>{x}</code>)}</div>
        </div>
      )}

      {fields.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>الإعدادات المتاحة ({fields.length})</h2>
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الإعداد</th><th>النوع</th><th>تفاصيل</th></tr></thead>
            <tbody>{fields.map((f, i) => <FieldRow key={i} f={f} />)}</tbody>
          </AxTable></div>
        </div>
      )}

      {siblings.length > 0 && (
        <div className="card">
          <h2>خدمات من نفس القسم</h2>
          <div className="chips" style={{ marginTop: 8 }}>{siblings.map(([k, x]) => <Link key={k} className="chip" href={`/docs/${k}`}>{x.icon} {x.title}</Link>)}</div>
        </div>
      )}
    </div>
  );
}
