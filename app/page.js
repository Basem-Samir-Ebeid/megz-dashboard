import Link from 'next/link';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';

const INVITE_URL = 'https://discord.com/oauth2/authorize?client_id=1572890309623283842&scope=bot%20applications.commands&permissions=1100337245430';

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

export default async function Home({ searchParams }) {
  const [session, st] = await Promise.all([getSession().catch(() => null), getStatus()]);
  return (
    <>
      <Topbar user={session?.user} />
      <main className="container">
        <section className="hero">
          <span className="pill"><span className={`dot ${st.online ? 'on' : ''}`} />{st.online ? `البوت متصل · ${fmt(st.guilds)} سيرفر` : 'البوت غير متصل حاليًا'}</span>
          <h1>كل شيء.<br /><span className="grad">تحت سيطرتك.</span></h1>
          <p>إدارة أذكى، مجتمع أقوى. مرحبًا بك في مركز قيادة MeGz.</p>
          {searchParams.error && <p style={{ color: 'var(--red)' }}>فشل تسجيل الدخول، حاول تاني.</p>}
          <div className="cta-add">
            <a href={INVITE_URL} target="_blank" rel="noopener noreferrer" className="btn-add">
              <span className="btn-add-ico">➕</span> أضف البوت لسيرفرك
            </a>
            <span className="muted">مجانًا · بيفتح صفحة ديسكورد في تاب جديد</span>
          </div>
          <div className="cta">
            {session
              ? <Link href="/dashboard" className="btn primary">فتح لوحة التحكم</Link>
              : <a href="/api/auth/login" className="btn primary">الدخول باستخدام Discord</a>}
          </div>
        </section>
        <section className="grid g3">
          {FEATURES.map(([i, t, d]) => (
            <div key={t} className="card feature"><div className="ico">{i}</div><h3>{t}</h3><p>{d}</p></div>
          ))}
        </section>
        <footer>MeGz · صُنع لمجتمعك · تحكم آمن عبر Discord</footer>
      </main>
    </>
  );
}
