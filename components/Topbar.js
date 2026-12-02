import Link from 'next/link';
import Prefs from '@/components/Prefs';
import BackButton from '@/components/BackButton';
import MobileNav from '@/components/MobileNav';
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
  const NAV = [
    { href: '/', label: t('الرئيسية') },
    { href: '/#features', label: t('المميزات') },
    { href: '/#pricing', label: t('الأسعار') },
    { href: '/commands', label: t('الأوامر') },
    { href: '/docs', label: t('الدليل') },
    { href: '/status', label: t('حالة البوت') },
  ];
  return (
    <header className="topbar">
      <div className="topbar-in">
        <div className="topbar-start"><BackButton label={t('رجوع')} /><Link href="/" className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />MeGz</Link><LiveBadge en={lang === 'en'} /></div>
        <nav className="topnav" aria-label="main">
          {NAV.map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
        </nav>
        <div className="topbar-end">
          {!guildId ? <MobileNav links={NAV} label={t('القائمة')} /> : null}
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
