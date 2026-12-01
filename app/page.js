import Link from 'next/link';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { fmt } from '@/lib/format';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import { SVC } from '@/lib/schema';
import { getPlatform, isPremium } from '@/lib/platform';
import PricingSection from '@/components/PricingSection';
import StarsCanvas from '@/components/StarsCanvas';

export const dynamic = 'force-dynamic';

const INVITE_URL = 'https://discord.com/oauth2/authorize?client_id=1572890309623283842&scope=bot%20applications.commands&permissions=1100337245430';

// أيقونة ديسكورد داخل العنوان الرئيسي للهيرو
const DiscordGlyph = () => (
  <svg className="h1-discord" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
    <path d="M20.32 4.37a19.8 19.8 0 0 0-4.93-1.51 13.78 13.78 0 0 0-.64 1.28 18.27 18.27 0 0 0-5.5 0 12.64 12.64 0 0 0-.64-1.28h-.05A19.74 19.74 0 0 0 3.64 4.37 19.9 19.9 0 0 0 .1 18.06a19.9 19.9 0 0 0 6.04 3.03c.46-.66.93-1.37 1.3-2.08a12.9 12.9 0 0 1-2.05-.98c.17-.12.33-.25.5-.37a14.2 14.2 0 0 0 12.18 0c.17.12.34.25.5.37-.65.38-1.34.72-2.05.98.38.71.86 1.42 1.3 2.08a19.84 19.84 0 0 0 6.04-3.03 19.69 19.69 0 0 0-3.54-13.69ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.09 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.09 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
  </svg>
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
    const [{ rows }, p] = await Promise.all([q('SELECT id, name, description, price, duration_days, features FROM plans WHERE active ORDER BY sort, id'), getPlatform()]);
    const free = p.all_premium ? 0 : Object.entries(SVC).filter(([k, v]) => !v.soon && !v.only && !isPremium(p, k) && v.fields?.length !== undefined).length;
    return { plans: rows, free };
  } catch { return { plans: [], free: 0 }; }
}

export default async function Home({ searchParams }) {
  const lang = getLang();
  const t = (x) => tr(lang, x);
  const en = lang === 'en';
  const [session, st, pricing] = await Promise.all([getSession().catch(() => null), getStatus(), getPricing()]);
  return (
    <>
      <Topbar user={session?.user} />
      <main className="container">
        <section className="hero hero-space">
          <StarsCanvas />
          <div className="hero-space-in">
            <h1>{en ? <>Take your server to the next level,<br /><span className="grad">with everything it needs in one bot <DiscordGlyph /></span></> : <>انطلق بسيرفرك لمستوى جديد،<br /><span className="grad">بكل اللي محتاجه في بوت واحد <DiscordGlyph /></span></>}</h1>
            <p>{en ? 'Moderation, tickets, music, levels and a full Islamic section, with all your settings from one dashboard.' : 'إشراف، تذاكر، موسيقى، مستويات وقسم إسلامي كامل، وكل إعداداتك من لوحة تحكم واحدة.'}</p>
            {searchParams.error && <p style={{ color: 'var(--red)' }}>{en ? 'Sign-in failed, try again.' : 'فشل تسجيل الدخول، حاول تاني.'}</p>}
            <div className="cta hero-ctas">
              <a href={INVITE_URL} target="_blank" rel="noopener noreferrer" className="btn primary lg">{t('أضف البوت لسيرفرك')}</a>
              <a href="#features" className="btn ghost lg">{t('شاهد المميزات')}</a>
            </div>
            <span className="muted hero-hint">{t('مجانًا · بيفتح صفحة ديسكورد في تاب جديد')}</span>
          </div>
        </section>
        <section className="grid g3 home-stats">
          <div className="card stat"><div className="label">{en ? 'Servers' : 'السيرفرات'}</div><div className="value">{fmt(st.guilds)}</div></div>
          <div className="card stat"><div className="label">{en ? 'Services' : 'الخدمات'}</div><div className="value">{fmt(Object.keys(SVC).length)}</div></div>
          <div className="card stat"><div className="label">{en ? 'Ping (ms)' : 'سرعة الاستجابة (ms)'}</div><div className="value">{st.ping ? fmt(Math.round(st.ping)) : '—'}</div></div>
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
        <PricingSection plans={pricing.plans} freeCount={pricing.free} en={en} signedIn={!!session} />
      </main>
    </>
  );
}
