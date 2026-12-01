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
            <span className="pill"><span className={`dot ${st.online ? 'on' : ''}`} />{st.online ? (en ? `Bot online · ${fmt(st.guilds)} servers` : `البوت متصل · ${fmt(st.guilds)} سيرفر`) : t('البوت غير متصل حاليًا')}</span>
            <h1>{en ? <>Everything.<br /><span className="grad">Under your control.</span></> : <>كل شيء.<br /><span className="grad">تحت سيطرتك.</span></>}</h1>
            <p>{en ? 'Smarter management, stronger community. Welcome to the MeGz command center.' : 'إدارة أذكى، مجتمع أقوى. مرحبًا بك في مركز قيادة MeGz.'}</p>
            {searchParams.error && <p style={{ color: 'var(--red)' }}>{en ? 'Sign-in failed, try again.' : 'فشل تسجيل الدخول، حاول تاني.'}</p>}
            <div className="cta hero-ctas">
              <a href={INVITE_URL} target="_blank" rel="noopener noreferrer" className="btn primary lg">{t('أضف البوت لسيرفرك')}</a>
              <a href="#features" className="btn ghost lg">{t('شاهد المميزات')}</a>
              {session
                ? <Link href="/dashboard" className="btn lg">{t('فتح لوحة التحكم')}</Link>
                : <a href="/api/auth/login" className="btn lg">{en ? 'Sign in with Discord' : 'الدخول باستخدام Discord'}</a>}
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
        </section>
        <section className="grid home-grid">
          {FEATURES.map(([i, ti, d]) => (
            <div key={ti} className="card feature" tabIndex={0}><div className="ico">{i}</div><div className="fc"><h3>{t(ti)}</h3><p>{t(d)}</p></div></div>
          ))}
        </section>
        <PricingSection plans={pricing.plans} freeCount={pricing.free} en={en} signedIn={!!session} />
      </main>
    </>
  );
}
