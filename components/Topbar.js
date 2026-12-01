import Link from 'next/link';
import Prefs from '@/components/Prefs';
import BackButton from '@/components/BackButton';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import CoinBadge from '@/components/CoinBadge';
import UserMenu from '@/components/UserMenu';
import LiveBadge from '@/components/LiveBadge';

export default function Topbar({ user, owner }) {
  const lang = getLang();
  const t = (s) => tr(lang, s);
  const avatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
  return (
    <header className="topbar">
      <div className="topbar-in">
        <div className="topbar-start"><BackButton label={t('رجوع')} /><Link href="/" className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />MeGz</Link><LiveBadge en={lang === 'en'} /></div>
        <div className="topbar-end">
          <Prefs lang={lang} />
          {user ? (
            <div className="user">
              <CoinBadge userId={user.id} />
              {owner && <Link href="/admin" className="btn sm">{t('👑 لوحة المالك')}</Link>}
              <UserMenu name={user.name} avatar={avatar} en={lang === 'en'} />
            </div>
          ) : (
            <a href="/api/auth/login" className="btn sm primary">{t('تسجيل الدخول')}</a>
          )}
        </div>
      </div>
    </header>
  );
}
