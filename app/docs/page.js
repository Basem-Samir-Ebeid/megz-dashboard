import Link from 'next/link';
import { CATEGORIES, SVC } from '@/lib/schema';
import { getPlatform, isPremium } from '@/lib/platform';
import { SUPPORT_URL, INVITE_URL } from '@/lib/links';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الدليل | MeGz', description: 'شرح كل خدمات وأوامر MeGz والإعداد خطوة بخطوة.' };

const STEPS = [
  ['أضف البوت', 'من زرار «إضافة البوت» واختار السيرفر. لازم تكون معاك صلاحية Manage Server.'],
  ['افتح لوحة التحكم', 'سجّل دخول بديسكورد من صفحة لوحة التحكم واختار السيرفر.'],
  ['ابدأ بالإعداد السريع', 'من قايمة الإعداد في نظرة عامة: الترحيب والسجلات والحماية في دقايق.'],
  ['فعّل اللي محتاجه', 'كل الخدمات في «كل الخدمات». فعّل الخدمة واضبط روماتها وجرّب أوامرها.'],
];

export default async function Docs() {
  let p = {};
  try { p = await getPlatform(); } catch {}

  const cats = CATEGORIES.map(([ck, cl]) => ({ ck, cl, items: Object.entries(SVC).filter(([, v]) => v.cat === ck && !v.soon && !v.only) })).filter((c) => c.items.length);
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 14px' }}>
      <h1>📚 الدليل</h1>
      <p className="muted" style={{ margin: '4px 0 18px' }}>شرح خدمات MeGz وأوامرها. كل حاجة بتتظبط من لوحة التحكم من غير أوامر.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>البداية السريعة</h2>
        <ol style={{ paddingInlineStart: 22, lineHeight: 2 }}>{STEPS.map(([t, d]) => <li key={t}><b>{t}</b>: {d}</li>)}</ol>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <a className="btn primary sm" href={INVITE_URL} target="_blank" rel="noopener noreferrer">إضافة البوت</a>
          <Link className="btn ghost sm" href="/dashboard">لوحة التحكم</Link>
          <Link className="btn ghost sm" href="/status">حالة البوت</Link>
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
          {c.items.map(([k, v]) => (
            <div key={k} id={k} className="card" style={{ marginBottom: 10 }}>
              <h3>{v.icon} {v.title} {isPremium(p, k) && <span className="badge">👑 للمشتركين</span>}</h3>
              <p style={{ margin: '6px 0' }}>{v.desc}</p>
              {v.note && <p className="muted" style={{ margin: '6px 0' }}>{v.note}</p>}
              {v.commands?.length > 0 && <div className="chips" style={{ marginTop: 8 }}>{v.commands.map((x) => <code key={x} className="chip" style={{ cursor: 'default' }}>{x}</code>)}</div>}
              {v.fields?.length > 0 && <details style={{ marginTop: 8 }}><summary className="muted" style={{ cursor: 'pointer' }}>الإعدادات المتاحة ({v.fields.length})</summary>
                <ul style={{ paddingInlineStart: 22, lineHeight: 1.9, marginTop: 6 }}>{v.fields.filter((f) => f.label).map((f, i) => <li key={i}>{f.label}</li>)}</ul></details>}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
