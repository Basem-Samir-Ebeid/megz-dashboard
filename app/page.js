import Link from 'next/link';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { fmt } from '@/lib/format';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import { SVC } from '@/lib/schema';
import { getPlatform, isPremium } from '@/lib/platform';
import { inviteUrl } from '@/lib/discord';
import PricingSection from '@/components/PricingSection';
import StarsCanvas from '@/components/StarsCanvas';

// ملحوظة أداء (من مراجعة 2026-12-03): الصفحة دي مقصود تفضل force-dynamic ومش بتتحوّل ISR،
// لأنها بتقرأ جلسة المستخدم الحالي (getSession → Topbar بحالة تسجيل الدخول + signedIn لقسم الأسعار)
// وsearchParams — كاش ISR هيشارك حالة مستخدم مع باقي الزوار. بانر الصيانة كمان لازم يظهر فورًا.
export const dynamic = 'force-dynamic';

// رابط الدعوة من المصدر الواحد في lib/discord.js (inviteUrl/INVITE_PERMS)
const INVITE_URL = inviteUrl();

// أيقونة ديسكورد داخل العنوان الرئيسي للهيرو
const DiscordGlyph = () => (
  <svg className="h1-discord" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
    <path d="M20.32 4.37a19.8 19.8 0 0 0-4.93-1.51 13.78 13.78 0 0 0-.64 1.28 18.27 18.27 0 0 0-5.5 0 12.64 12.64 0 0 0-.64-1.28h-.05A19.74 19.74 0 0 0 3.64 4.37 19.9 19.9 0 0 0 .1 18.06a19.9 19.9 0 0 0 6.04 3.03c.46-.66.93-1.37 1.3-2.08a12.9 12.9 0 0 1-2.05-.98c.17-.12.33-.25.5-.37a14.2 14.2 0 0 0 12.18 0c.17.12.34.25.5.37-.65.38-1.34.72-2.05.98.38.71.86 1.42 1.3 2.08a19.84 19.84 0 0 0 6.04-3.03 19.69 19.69 0 0 0-3.54-13.69ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.09 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.09 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
  </svg>
);

// ثقب أسود مرسوم خصيصًا للهيرو (SVG أصلي بألوان MeGz) — حلقة بنفسجية-بيضاء متوهجة، قلب داكن، موجة ضوئية، وخط عدسة أفقي
const BlackHole = () => (
  <div className="hero-hole hh-float" aria-hidden="true">
    <svg viewBox="0 0 240 240" width="100%" height="100%">
      <defs>
        <radialGradient id="hhGlow">
          <stop offset="0%" stopColor="rgba(197,160,255,.5)" />
          <stop offset="55%" stopColor="rgba(160,120,255,.16)" />
          <stop offset="100%" stopColor="rgba(160,120,255,0)" />
        </radialGradient>
        <linearGradient id="hhRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3e9ff" />
          <stop offset="55%" stopColor="#c9a4ff" />
          <stop offset="100%" stopColor="#8f6bff" />
        </linearGradient>
        <linearGradient id="hhStreak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(220,200,255,0)" />
          <stop offset="50%" stopColor="#fdfaff" />
          <stop offset="100%" stopColor="rgba(220,200,255,0)" />
        </linearGradient>
        <radialGradient id="hhCore">
          <stop offset="0%" stopColor="#050514" />
          <stop offset="78%" stopColor="#0a0a20" />
          <stop offset="100%" stopColor="#141038" />
        </radialGradient>
        <filter id="hhBlur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter id="hhBlur2" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      <circle cx="120" cy="120" r="112" fill="url(#hhGlow)" />
      {/* خط العدسة الأفقي (خلف القلب) */}
      <g className="hh-shimmer">
        <ellipse cx="120" cy="120" rx="116" ry="6" fill="url(#hhStreak)" opacity=".55" filter="url(#hhBlur)" />
        <ellipse cx="120" cy="120" rx="116" ry="2.6" fill="url(#hhStreak)" opacity=".9" />
        <ellipse cx="120" cy="120" rx="70" ry="1.2" fill="#ffffff" opacity=".95" />
      </g>
      {/* الحلقة المتوهجة */}
      <g className="hh-pulse">
        <circle cx="120" cy="120" r="58" fill="none" stroke="#b98fff" strokeWidth="7" opacity=".5" filter="url(#hhBlur)" />
        <circle cx="120" cy="120" r="58" fill="none" stroke="url(#hhRing)" strokeWidth="3.2" />
        <circle cx="120" cy="120" r="55.5" fill="none" stroke="#ffffff" strokeWidth="1.1" opacity=".95" />
      </g>
      {/* قوس دوّار خفيف يدي إحساس الحركة */}
      <g className="hh-ring">
        <path d="M 120 55 A 65 65 0 0 1 181 102" fill="none" stroke="rgba(240,230,255,.8)" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      {/* القلب الداكن */}
      <circle cx="120" cy="120" r="42" fill="url(#hhCore)" />
      {/* الموجة الضوئية فوق القلب */}
      <g className="hh-wave">
        <path d="M 66 124 C 84 108 102 108 120 120 C 138 132 156 132 174 116" fill="none" stroke="#e9dcff" strokeWidth="4.5" opacity=".45" filter="url(#hhBlur2)" strokeLinecap="round" />
        <path d="M 66 124 C 84 108 102 108 120 120 C 138 132 156 132 174 116" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  </div>
);

const FEATURES4 = [
  ['⚡', 'سريع', 'أوامر بترد في ثواني، وداشبورد بيفتح من غير تحميل طويل.'],
  ['🔐', 'آمن', 'تسجيل دخول بديسكورد، وصلاحياتك هي اللي بتحدد تشوف إيه.'],
  ['🧩', 'الكل في بوت واحد', 'إدارة وحماية وتذاكر وموسيقى ومستويات واقتصاد في مكان واحد.'],
  ['🎛️', 'قابل للتخصيص', 'كل خدمة بتتظبط من اللوحة على ذوق سيرفرك، من غير أوامر.'],
];

const FEATURES = [
  ['🛡️', 'إدارة وإشراف', 'حظر، طرد، تايم أوت، تحذيرات تلقائية وسجل كامل لكل إجراء.'],
  ['🤖', 'حماية تلقائية', 'منع الروابط والسبام والكلمات الممنوعة بدون تدخل منك.'],
  ['🎫', 'نظام تذاكر', 'لوحة دعم بزر واحد وقنوات خاصة لكل عضو.'],
  ['🎵', 'موسيقى', 'تشغيل من YouTube وSoundCloud مع قائمة وتكرار وتحكم بالصوت.'],
  ['⭐', 'مستويات واقتصاد', 'XP، لوحة متصدرين، عملات، مكافآت يومية وسحوبات.'],
  ['⚙️', 'تحكم كامل من الويب', 'عدّل كل إعدادات السيرفر من الداشبورد بدون أوامر.'],
];

const STEPS = [
  ['أضف البوت لسيرفرك', 'من زرار الإضافة في أول الصفحة، اختار سيرفرك من صفحة ديسكورد واديله الصلاحيات، والبوت هيدخل سيرفرك على طول.'],
  ['سجّل دخولك بديسكورد', 'افتح لوحة التحكم وسجّل بحساب ديسكورد بتاعك، واختار السيرفر اللي عندك فيه صلاحية إدارة السيرفر.'],
  ['ظبّط الإعدادات من اللوحة', 'فعّل الخدمات وعدّل إعداداتها من صفحاتها في اللوحة، وكل تعديل بيتطبق على البوت تلقائيًا خلال 30 ثانية بالكتير.'],
];

const FAQ = [
  ['هل MeGz مجاني؟', 'أيوه، تقدر تضيف البوت وتستخدم الخدمات المجانية من غير ما تدفع حاجة. الخدمات المدفوعة موجودة في خطط الاشتراك (Go وPrime وMêGz) وبتتفعل من لوحة التحكم.'],
  ['إزاي أضيف البوت لسيرفري؟', 'دوس على زرار «أضف البوت لسيرفرك» في أول الصفحة، واختار السيرفر من صفحة ديسكورد واديله الصلاحيات المطلوبة. لازم يكون عندك صلاحية «إدارة السيرفر» في السيرفر ده.'],
  ['إزاي أظبط إعدادات البوت؟', 'سجّل دخولك في لوحة التحكم بحساب ديسكورد، اختار سيرفرك، وفعّل أو عدّل أي خدمة من صفحتها. التعديلات بتتطبق على البوت تلقائيًا خلال 30 ثانية بالكتير.'],
  ['البوت فيه كام خدمة؟', 'MeGz فيه 70 خدمة: إدارة وإشراف، حماية تلقائية، تذاكر، موسيقى، مستويات واقتصاد، قيف اواي، خدمات إسلامية وغيرها — وكل خدمة ليها إعداداتها الخاصة في لوحة التحكم.'],
  ['هل لازم أعرف أوامر عشان أستخدمه؟', 'لا، أغلب الإعدادات بتتعمل من لوحة التحكم على الويب من غير أوامر. وفيه أوامر سلاش جاهزة للإدارة والأعضاء لو حابب تستخدمها جوه ديسكورد.'],
  ['إيه الفرق بين الخطة المجانية والمدفوعة؟', 'الخطة المجانية فيها الخدمات الأساسية لأي سيرفر. الخطط المدفوعة (Go وPrime وMêGz) بتفتح الخدمات المقفولة بعلامة التاج في لوحة التحكم، والاشتراك بيتم من صفحة «إدارة الاشتراك» في لوحة سيرفرك.'],
  ['لو واجهتني مشكلة أعمل إيه؟', 'ادخل سيرفر الدعم بتاعنا على ديسكورد (الرابط في آخر الصفحة) واسأل هناك، وكمان صفحة «الدليل» فيها شرح لكل خدمة وطريقة تفعيلها.'],
];

// معاينة خفيفة للوحة التحكم مرسومة بـ CSS بنفس هوية الموقع (سايدبار + كروت خدمات حقيقية من SVC)
const HS_SIDE = ['welcome', 'levels', 'tickets', 'giveaways', 'music', 'protection'];
const HS_CARDS = ['welcome', 'levels', 'tickets', 'music', 'giveaways', 'economy'];
const HeroShot = ({ t }) => (
  <div className="hero-shot" aria-hidden="true">
    <div className="hs-bar">
      <span className="hs-dots"><i /><i /><i /></span>
      <span className="hs-url">megz-dashboard.vercel.app/dashboard</span>
    </div>
    <div className="hs-body">
      <div className="hs-side">
        <div className="hs-brand"><img src="/logo.png" alt="" width="22" height="22" /><b>MeGz</b></div>
        {HS_SIDE.map((k, ix) => (
          <div key={k} className={`hs-nav${ix === 0 ? ' active' : ''}`}><span className="hs-ico">{SVC[k]?.icon}</span><span>{t(SVC[k]?.title || k)}</span></div>
        ))}
      </div>
      <div className="hs-main">
        <div className="hs-title">{t('كل الخدمات')}</div>
        <div className="hs-grid">
          {HS_CARDS.map((k, ix) => (
            <div key={k} className="hs-card">
              <span className="hs-ico lg">{SVC[k]?.icon}</span>
              <span className="hs-name">{t(SVC[k]?.title || k)}</span>
              <span className={`hs-toggle${ix < 4 ? ' on' : ''}`}><i /></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

async function getStatus() {
  try {
    await ensure();
    const { rows } = await q('SELECT * FROM bot_status WHERE id=1');
    const s = rows[0];
    return { online: !!s && Date.now() - new Date(s.last_heartbeat).getTime() < 90000, guilds: s?.guild_count ?? 0, ping: s?.ping };
  } catch { return { online: false, guilds: 0 }; }
}

async function getPricing() {
  try {
    await ensure();
    const [{ rows }, p] = await Promise.all([q('SELECT id, name, description, price, duration_days, features, highlighted FROM plans WHERE active ORDER BY sort, id'), getPlatform()]);
    const free = p.all_premium ? 0 : Object.entries(SVC).filter(([k, v]) => !v.soon && !v.only && !isPremium(p, k) && v.fields?.length !== undefined).length;
    return { plans: rows, free };
  } catch { return { plans: [], free: 0 }; }
}

export default async function Home({ searchParams }) {
  searchParams = await searchParams;
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const en = lang === 'en';
  const [session, st, pricing, platform] = await Promise.all([getSession().catch(() => null), getStatus(), getPricing(), getPlatform().catch(() => null)]);
  return (
    <>
      <Topbar user={session?.user} />
      {platform?.maintenance_on && <div className="maint-banner">🛠️ {platform.maintenance_msg || 'البوت في صيانة حاليًا، هنرجع قريب.'}</div>}
      <main className="container">
        <section className="hero hero-space">
          <StarsCanvas />
          <BlackHole />
          <div className="hero-space-in">
            <h1>{t('تبدأ مغامرتك على')}<br />{t('الديسكورد')}{' '}<DiscordGlyph />{' '}{t('بين النجوم')}</h1>
            <p>{t('يشرف MeGz على سيرفرك، ويرحّب بالأعضاء الجدد، ويدير التذاكر والقيف اواي، ويتابع المستويات، وكل الإعدادات من لوحة التحكم.')}</p>
            {searchParams.error && <p style={{ color: 'var(--red)' }}>{t('فشل تسجيل الدخول، حاول تاني.')}</p>}
            <div className="cta hero-ctas">
              <a href={INVITE_URL} target="_blank" rel="noopener noreferrer" className="btn primary lg">{t('أضف البوت لسيرفرك')}</a>
              <a href="/invite/1560809762466172989" className="btn ghost lg">{t('جرّب البوت في سيرفرنا')}</a>
              <a href="#features" className="btn ghost lg">{t('شاهد المميزات')}</a>
            </div>
            <span className="muted hero-hint">{t('مجانًا · بيفتح صفحة ديسكورد في تاب جديد')}</span>
            <HeroShot t={t} />
          </div>
        </section>
        <section className="grid g3 home-stats">
          <div className="card stat"><div className="label">{t('السيرفرات')}</div><div className="value">{fmt(st.guilds)}</div></div>
          <div className="card stat"><div className="label">{t('الخدمات')}</div><div className="value">{fmt(Object.keys(SVC).length)}</div></div>
          <div className="card stat"><div className="label">{t('سرعة الاستجابة (ms)')}</div><div className="value">{st.ping ? fmt(Math.round(st.ping)) : '—'}</div></div>
        </section>
        <section id="features" className="home-features">
          <div className="glow-logo"><img src="/logo.png" alt="MeGz" width="120" height="120" /></div>
          <h2 className="home-features-title">{t('ليه MeGz؟')}</h2>
          <div className="grid feat4">
            {FEATURES4.map(([i, ti, d], ix) => (
              <div key={ti} className={`card feat4-card feat4-${ix + 1}`} tabIndex={0}><div className="ico">{i}</div><div className="fc"><h3>{t(ti)}</h3><p>{t(d)}</p></div></div>
            ))}
          </div>
          <details className="feat-more">
            <summary><span>{t('كل المميزات')}</span><span className="feat-more-count">{FEATURES.length}</span></summary>
            <div className="feat-more-list">
              {FEATURES.map(([i, ti, d]) => (
                <div key={ti} className="feat-more-item"><span className="fm-ico">{i}</span><div><b>{t(ti)}</b><p>{t(d)}</p></div></div>
              ))}
            </div>
          </details>
        </section>
        <section className="home-how">
          <h2 className="home-features-title">{t('إزاي بيشتغل MeGz؟')}</h2>
          <div className="grid how3">
            {STEPS.map(([ti, d], ix) => (
              <div key={ti} className="card how-card">
                <div className="how-num">{ix + 1}</div>
                <h3>{t(ti)}</h3>
                <p>{t(d)}</p>
              </div>
            ))}
          </div>
        </section>
        <PricingSection plans={pricing.plans} freeCount={pricing.free} en={en} signedIn={!!session} />
        <section className="home-faq" id="faq">
          <h2 className="sec">{t('الأسئلة الشائعة')}</h2>
          {FAQ.map(([qu, an]) => (
            <details key={qu} className="feat-more faq-one">
              <summary><span>{t(qu)}</span></summary>
              <p className="faq-a">{t(an)}</p>
            </details>
          ))}
        </section>
      </main>
    </>
  );
}
