import Link from 'next/link';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { fmt } from '@/lib/format';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import { SVC } from '@/lib/schema';
import { getPlatform, isPremium } from '@/lib/platform';
import { getFamily } from '@/lib/family';
import PricingSection from '@/components/PricingSection';
import TestimonialsSection from '@/components/TestimonialsSection';
import StarsCanvas from '@/components/StarsCanvas';
import FamilyLive from '@/components/FamilyLive';
import ServiceDemo from '@/components/ServiceDemo';
import { SERVICE_TOTAL } from '@/lib/catalog';

// ملحوظة أداء (من مراجعة 2026-12-03): الصفحة دي مقصود تفضل force-dynamic ومش بتتحوّل ISR،
// لأنها بتقرأ جلسة المستخدم الحالي (getSession → Topbar بحالة تسجيل الدخول + signedIn لقسم الأسعار)
// وsearchParams — كاش ISR هيشارك حالة مستخدم مع باقي الزوار. بانر الصيانة كمان لازم يظهر فورًا.
export const dynamic = 'force-dynamic';

// زرار «أضف العيلة لسيرفرك» بيودّي لصفحة العيلة العامة (/family) اللي فيها كارت لكل بوت
// (الرئيسي + Pop/Rock/Jazz/Quran/Voice) وزرار «إضافة للسيرفر» تحت كل كارت.
const FAMILY_URL = '/family';

// أيقونة ديسكورد داخل العنوان الرئيسي للهيرو
const DiscordGlyph = () => (
  <svg className="h1-discord" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
    <path d="M20.32 4.37a19.8 19.8 0 0 0-4.93-1.51 13.78 13.78 0 0 0-.64 1.28 18.27 18.27 0 0 0-5.5 0 12.64 12.64 0 0 0-.64-1.28h-.05A19.74 19.74 0 0 0 3.64 4.37 19.9 19.9 0 0 0 .1 18.06a19.9 19.9 0 0 0 6.04 3.03c.46-.66.93-1.37 1.3-2.08a12.9 12.9 0 0 1-2.05-.98c.17-.12.33-.25.5-.37a14.2 14.2 0 0 0 12.18 0c.17.12.34.25.5.37-.65.38-1.34.72-2.05.98.38.71.86 1.42 1.3 2.08a19.84 19.84 0 0 0 6.04-3.03 19.69 19.69 0 0 0-3.54-13.69ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.09 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.09 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
  </svg>
);

// ثقب أسود مرسوم خصيصًا للهيرو (SVG أصلي بألوان M̷e̷G̷z̷) — حلقة بنفسجية-بيضاء متوهجة، قلب داكن، موجة ضوئية، وخط عدسة أفقي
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

// أيقونات SVG موحدة (ستروك واحد) بدل إيموجي المميزات — مراجعة التصميم 2026-12-10
const I = (paths) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
);
const ICONS = {
  bolt: I(<path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" />),
  lock: I(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  layers: I(<><path d="m12 2 9 5-9 5-9-5 9-5z" /><path d="m3 12 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>),
  sliders: I(<><path d="M3 6h10M19 6h2M3 12h4M13 12h8M3 18h12M21 18h-2" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>),
  shield: I(<><path d="M12 2 4 5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V5l-8-3z" /><path d="m9 12 2 2 4-4" /></>),
  bot: I(<><rect x="4" y="8" width="16" height="11" rx="2" /><path d="M12 8V4" /><circle cx="12" cy="3" r="1" /><path d="M9.5 16.5h5" /></>),
  ticket: I(<><path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6z" /><path d="M13 5v2M13 11v2M13 17v2" /></>),
  music: I(<><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>),
  star: I(<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z" />),
  monitor: I(<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>),
  radio: I(<><circle cx="12" cy="12" r="2" /><path d="M7.5 16.5a6.4 6.4 0 0 1 0-9M16.5 7.5a6.4 6.4 0 0 1 0 9M5 19a10.6 10.6 0 0 1 0-14M19 5a10.6 10.6 0 0 1 0 14" /></>),
  moon: I(<path d="M20 13.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 9.5z" />),
};

const FEATURES4 = [
  ['bolt', 'سريع', 'أوامر بترد في ثواني، وداشبورد بيفتح من غير تحميل طويل.'],
  ['lock', 'آمن', 'تسجيل دخول بديسكورد، وصلاحياتك هي اللي بتحدد تشوف إيه.'],
  ['layers', 'الكل في عيلة واحدة', 'إدارة وحماية وتذاكر وموسيقى ومستويات واقتصاد وقرآن وحارس صوت في عيلة واحدة.'],
  ['sliders', 'قابل للتخصيص', 'كل خدمة بتتظبط من اللوحة على ذوق سيرفرك، من غير أوامر.'],
];

const FEATURES = [
  ['shield', 'إدارة وإشراف', 'حظر، طرد، تايم أوت، تحذيرات تلقائية وسجل كامل لكل إجراء.'],
  ['bot', 'حماية تلقائية', 'منع الروابط والسبام والكلمات الممنوعة بدون تدخل منك.'],
  ['ticket', 'نظام تذاكر', 'لوحة دعم بزر واحد وقنوات خاصة لكل عضو.'],
  ['music', 'موسيقى', 'تشغيل من YouTube وSoundCloud مع قائمة وتكرار وتحكم بالصوت.'],
  ['star', 'مستويات واقتصاد', 'XP، لوحة متصدرين، عملات، مكافآت يومية وسحوبات.'],
  ['monitor', 'تحكم كامل من الويب', 'عدّل كل إعدادات السيرفر من الداشبورد بدون أوامر.'],
];

// خدمات إسلامية مميزة: إذاعة القرآن + الأذكار المجدولة (واجهة تسويقية — الإعداد نفسه من صفحات الخدمات)
const ISLAMIC = [
  ['radio', 'إذاعة القرآن الكريم', 'المصحف كامل بصوت مشاري راشد العفاسي (وغيره من القرّاء) شغّال في روم صوتية مخصصة سورة ورا سورة، وبيكمّل من مكان ما وقف. حدّد فترات تشغيل يومية على ذوقك — لحد 6 فترات، وحتى لو عدّت نص الليل — والإذاعة بتفسح الطريق للموسيقى وبترجع لوحدها بعد ما تخلص.'],
  ['moon', 'أذكار وأدعية مجدولة', 'أذكار وأدعية وآيات قرآنية بتتبعت تلقائيًا في الروم اللي تختاره، بالفترة اللي تحددها من 20 دقيقة لحد 48 ساعة، مع منشن لرتبة الإشعارات واسم وصورة مخصصين للرسالة. سيرفرك يفضل عامر بالذكر من غير ما حد يفتكر يبعت.'],
];

const STEPS = [
  ['أضف العيلة لسيرفرك', 'دوس على زرار «أضف العيلة لسيرفرك» في أول الصفحة، هتفتح صفحة العيلة: ضيف البوت الرئيسي وباقي بوتات العيلة اللي محتاجها واحد واحد من زرار «إضافة للسيرفر» تحت كل كارت، واختار سيرفرك من صفحة ديسكورد واديله الصلاحيات.'],
  ['سجّل دخولك بديسكورد', 'افتح لوحة التحكم وسجّل بحساب ديسكورد بتاعك، واختار السيرفر اللي عندك فيه صلاحية إدارة السيرفر.'],
  ['ظبّط الإعدادات من اللوحة', 'فعّل الخدمات وعدّل إعداداتها من صفحاتها في اللوحة، وكل تعديل بيتطبق على البوت تلقائيًا — عادةً بسرعة، وممكن ياخد لحد 5 دقايق.'],
];

const FAQ = [
  ['هل M̷e̷G̷z̷ مجاني؟', 'أيوه، تقدر تضيف العيلة وتستخدم الخدمات المجانية من غير ما تدفع حاجة. الخدمات المدفوعة موجودة في خطط الاشتراك (Go وPrime وMêGz) وبتتفعل من لوحة التحكم.'],
  ['إزاي أضيف العيلة لسيرفري؟', 'دوس على زرار «أضف العيلة لسيرفرك» في أول الصفحة، هتفتح صفحة العيلة وفيها كارت لكل بوت: البوت الرئيسي وMeGz Pop وMeGz Rock وMeGz Jazz وMeGz Islamic وMeGz Voice. دوس «إضافة للسيرفر» تحت كل بوت عاوزه، واختار السيرفر من صفحة ديسكورد واديله الصلاحيات المطلوبة. لازم يكون عندك صلاحية «إدارة السيرفر» في السيرفر ده.'],
  ['إزاي أظبط إعدادات البوت؟', 'سجّل دخولك في لوحة التحكم بحساب ديسكورد، اختار سيرفرك، وفعّل أو عدّل أي خدمة من صفحتها. التعديلات بتتطبق على البوت تلقائيًا — عادةً بسرعة، وممكن تاخد لحد 5 دقايق، وهتلاقي حالة «بيتطبق» بعد الحفظ.'],
  ['البوت فيه كام خدمة؟', 'M̷e̷G̷z̷ فيه {n} خدمة: إدارة وإشراف، حماية تلقائية، تذاكر، موسيقى، مستويات واقتصاد، قيف اواي، خدمات إسلامية وغيرها — وكل خدمة ليها إعداداتها الخاصة في لوحة التحكم.'],
  ['هل لازم أعرف أوامر عشان أستخدمه؟', 'لا، أغلب الإعدادات بتتعمل من لوحة التحكم على الويب من غير أوامر. وفيه أوامر سلاش جاهزة للإدارة والأعضاء لو حابب تستخدمها جوه ديسكورد.'],
  ['إيه الفرق بين الخطة المجانية والمدفوعة؟', 'الخطة المجانية فيها الخدمات الأساسية لأي سيرفر، ومنها لوحة تذاكر واحدة والحماية الأساسية. الخطط المدفوعة (Go وPrime وMêGz) بتفتح الخدمات المقفولة بعلامة التاج في لوحة التحكم، والاشتراك بيتم من صفحة «إدارة الاشتراك» في لوحة سيرفرك. Prime وMêGz الاتنين بيفتحوا كل الخدمات المدفوعة؛ الفرق إن MêGz بأولوية دعم قصوى وبيشمل المميزات الإضافية (زي الاستعادة العميقة وبروفايل البوت الكامل)، وPrime بأولوية دعم عادية.'],
  ['فيه إذاعة قرآن وأذكار في البوت؟', 'أيوه. إذاعة القرآن الكريم بتشغّل المصحف كامل بصوت مشاري راشد العفاسي أو قارئ تختاره في روم صوتية، بفترات تشغيل يومية مجدولة (لحد 6 فترات) وبتكمّل من مكان ما وقفت. وفيه كمان أذكار وأدعية وآيات بتتبعت تلقائيًا في روم تحدده بالفترة اللي تختارها.'],
  ['أقدر أجرّب الخدمات المدفوعة قبل ما أشترك؟', 'أيوه، مالك السيرفر يقدر يفعّل تجربة مجانية 7 أيام بنفسه من صفحة «إدارة الاشتراك» في لوحة تحكم سيرفره — مرة واحدة لكل سيرفر، ومن غير كود ولا دفع.'],
  ['لو واجهتني مشكلة أعمل إيه؟', 'ادخل سيرفر الدعم بتاعنا على ديسكورد (الرابط في آخر الصفحة) واسأل هناك، وكمان صفحة «الدليل» فيها شرح لكل خدمة وطريقة تفعيلها.'],
];

async function getStatus() {
  try {
    await ensure();
    const { rows } = await q('SELECT * FROM bot_status WHERE id=1');
    const s = rows[0];
    return { online: !!s && Date.now() - new Date(s.last_heartbeat).getTime() < 150000, guilds: s?.guild_count ?? null, ping: s?.ping ?? null };
  } catch { return { online: false, guilds: null, ping: null }; }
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
  const [session, st, pricing, platform, family] = await Promise.all([getSession().catch(() => null), getStatus(), getPricing(), getPlatform().catch(() => null), getFamily().catch(() => [])]);
  const FAM_ROLES = { main: '👑 البوت الرئيسي — إشراف وكل الخدمات والموسيقى', pop: '🎤 موسيقى في روم لوحدها — مجاني', rock: '🎸 موسيقى في روم تانية — للمشتركين 👑', jazz: '🎷 موسيقى في روم تالتة — للمشتركين 👑', quran: '📖 إذاعة قرآن شغالة طول الوقت', voice: '🛡️ حارس صوت شغال دايمًا' };
  return (
    <>
      <Topbar user={session?.user} />
      {platform?.maintenance_on && <div className="maint-banner">🛠️ {platform.maintenance_msg || 'البوت في صيانة حاليًا، هنرجع قريب.'}</div>}
      <main className="container">
        <section className="hero hero-space">
          <StarsCanvas />
          <BlackHole />
          <div className="hero-space-in">
            <h1>{t('عيلة واحدة تدير سيرفرك')}<br />{t('على الديسكورد')}{' '}<DiscordGlyph />{' '}{t('بالكامل')}</h1>
            <p>{t('👨‍👩‍👧 عيلة M̷e̷G̷z̷ المصرية 6 بوتات متخصصة: الرئيسي للإشراف والترحيب والتذاكر والقيف اواي والمستويات، وPop وRock وJazz للموسيقى، وMeGz Islamic للقرآن والخدمات الإسلامية، وVoice لحارس الصوت — كل واحد شغال لوحده من غير ما يفصل التاني، وكل الإعدادات من لوحة تحكم واحدة.')}</p>
            {searchParams.error && <p style={{ color: 'var(--red)' }}>{t('فشل تسجيل الدخول، حاول تاني.')}</p>}
            <div className="cta hero-ctas">
              <Link href={FAMILY_URL} className="btn primary lg">{t('أضف العيلة لسيرفرك')}</Link>
              <a href="/invite/1560809762466172989" className="btn ghost lg">{t('جرّب العيلة في سيرفرنا')}</a>
              <a href="#features" className="btn ghost lg">{t('شاهد المميزات')}</a>
            </div>
            <span className="muted hero-hint">{t('مجانًا · اختار بوتات العيلة اللي تضيفها لسيرفرك')}</span>
            <FamilyLive initial={family} />
          </div>
        </section>
        <section className="grid g3 home-stats">
          <div className="card stat"><div className="label">{t('السيرفرات')}</div><div className="value">{st.guilds == null ? '—' : fmt(st.guilds)}</div></div>
          <div className="card stat"><div className="label">{t('الخدمات')}</div><div className="value">{fmt(SERVICE_TOTAL)}</div></div>
          <div className="card stat"><div className="label">{t('سرعة الاستجابة (ms)')}</div><div className="value">{st.ping ? fmt(Math.round(st.ping)) : '—'}</div></div>
        </section>
        <section className="home-family" id="family">
          <h2 className="home-features-title">{t('👨‍👩‍👧 عيلة بوتات M̷e̷G̷z̷')}</h2>
          <p className="muted" style={{ textAlign: 'center', maxWidth: 720, margin: '0 auto 18px' }}>{t('M̷e̷G̷z̷ مش بوت واحد: الأساسي للإشراف وكل الخدمات، ومعاه عيلة متخصصة — ضيف العيلة كلها لسيرفرك عشان القرآن يفضل شغال طول الوقت، وحارس الصوت يفضل شغال دايمًا، والموسيقى تشتغل في أكتر من روم في نفس الوقت من غير فصل. MeGz Pop مجاني، وRock وJazz مع الاشتراكات.')}</p>
          <div className="grid family-grid">
            {family.map((b) => (
              <div key={b.bot_id} className="card" style={{ textAlign: 'center', padding: 20 }}>
                <h3 style={{ margin: '0 0 6px' }}>{b.name}</h3>
                <p className="muted" style={{ margin: '0 0 14px' }}>{t(FAM_ROLES[b.bot_id] || '')}</p>
                {b.invite
                  ? <a href={b.invite} target="_blank" rel="noopener noreferrer" className={b.bot_id === 'main' ? 'btn primary' : 'btn ghost'}>{t('إضافة للسيرفر')}</a>
                  : <span className="muted">{t('قريبًا')}</span>}
              </div>
            ))}
          </div>
          <div className="cta" style={{ justifyContent: 'center', marginTop: 18 }}>
            <Link href={FAMILY_URL} className="btn primary lg">{t('أضف العيلة لسيرفرك')}</Link>
          </div>
        </section>
        <ServiceDemo />
        <section id="features" className="home-features">
          <div className="glow-logo"><img src="/logo.png" alt="M̷e̷G̷z̷" width="120" height="120" /></div>
          <h2 className="home-features-title">{t('ليه M̷e̷G̷z̷؟')}</h2>
          <div className="grid feat4">
            {FEATURES4.map(([i, ti, d], ix) => (
              <div key={ti} className={`card feat4-card feat4-${ix + 1}`} tabIndex={0}><div className="ico">{ICONS[i]}</div><div className="fc"><h3>{t(ti)}</h3><p>{t(d)}</p></div></div>
            ))}
          </div>
          <details className="feat-more">
            <summary><span>{t('كل المميزات')}</span><span className="feat-more-count">{FEATURES.length}</span></summary>
            <div className="feat-more-list">
              {FEATURES.map(([i, ti, d]) => (
                <div key={ti} className="feat-more-item"><span className="fm-ico">{ICONS[i]}</span><div><b>{t(ti)}</b><p>{t(d)}</p></div></div>
              ))}
            </div>
          </details>
        </section>
        <section className="home-how">
          <h2 className="home-features-title">{t('إزاي بيشتغل M̷e̷G̷z̷؟')}</h2>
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
        <section className="home-islamic" id="islamic">
          <h2 className="home-features-title">{t('خدمات إسلامية تليق بسيرفرك')}</h2>
          <div className="grid g2">
            {ISLAMIC.map(([i, ti, d], ix) => (
              <div key={ti} className={`card feat4-card feat4-${ix + 1}`} tabIndex={0}><div className="ico">{ICONS[i]}</div><div className="fc"><h3>{t(ti)}</h3><p>{t(d)}</p></div></div>
            ))}
          </div>
          <p className="muted" style={{ textAlign: 'center', marginTop: 14 }}>{t('وكمان: مصحف كامل للقراءة بالأزرار، مواقيت صلاة وأذان، مكتبة أحاديث وأذكار، وتقويم هجري بمناسباته — كلها من لوحة التحكم.')}</p>
        </section>
        <PricingSection plans={pricing.plans} freeCount={pricing.free} en={en} signedIn={!!session} />
        <section className="home-faq" id="faq">
          <h2 className="sec">{t('الأسئلة الشائعة')}</h2>
          {FAQ.map(([qu, an]) => (
            <details key={qu} className="feat-more faq-one">
              <summary><span>{t(qu)}</span></summary>
              <p className="faq-a">{t(an).replace('{n}', String(SERVICE_TOTAL))}</p>
            </details>
          ))}
        </section>
        <TestimonialsSection t={t} />
        <section className="home-final-cta">
          <h2>{t('جاهز تدير سيرفرك باحتراف؟')}</h2>
          <p>{t('أضف عيلة M̷e̷G̷z̷ لسيرفرك في دقيقة واحدة، وفعّل أول خدمة من لوحة التحكم فورًا — مجانًا.')}</p>
          <div className="cta hero-ctas">
            <Link href={FAMILY_URL} className="btn primary lg">{t('أضف العيلة لسيرفرك')}</Link>
            <a href="/invite/1560809762466172989" className="btn ghost lg">{t('جرّب العيلة في سيرفرنا')}</a>
          </div>
        </section>
      </main>
    </>
  );
}
