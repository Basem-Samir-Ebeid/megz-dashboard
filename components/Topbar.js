import Link from 'next/link';
import Prefs from '@/components/Prefs';
import BackButton from '@/components/BackButton';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import UserMenu from '@/components/UserMenu';
import LiveBadge from '@/components/LiveBadge';
import BotBell from '@/components/BotBell';

export default function Topbar({ user, owner, guildId }) {
  const lang = getLang();
  const t = (s) => tr(lang, s);
  const avatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
  return (
    <header className="topbar">
      <div className="topbar-in">
        <div className="topbar-start"><BackButton label={t('رجوع')} /><Link href="/" className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />MeGz</Link><LiveBadge en={lang === 'en'} /></div>
        <nav className="topnav" aria-label="main">
          <Link href="/">{t('الرئيسية')}</Link>
          <Link href="/#features">{t('المميزات')}</Link>
          <Link href="/#pricing">{t('الأسعار')}</Link>
          <Link href="/commands">{t('الأوامر')}</Link>
          <Link href="/docs">{t('الدوكس')}</Link>
          <Link href="/status">{t('حالة البوت')}</Link>
        </nav>
        <div className="topbar-end">
          {guildId && user ? <BotBell guildId={guildId} userId={user.id} /> : null}
          <Prefs lang={lang} />
          {user ? (
            <div className="user">
              <UserMenu name={user.name} avatar={avatar} en={lang === 'en'} owner={owner} />
            </div>
          ) : (
            <a href="/api/auth/login" className="btn sm primary">{t('تسجيل الدخول')}</a>
          )}
        </div>
      </div>
    </header>
  );
}
