import Link from 'next/link';
import Prefs from '@/components/Prefs';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

export default function Topbar({ user, owner }) {
  const lang = getLang();
  const t = (s) => tr(lang, s);
  const avatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />MeGz</Link>
        <div className="topbar-end">
          <Prefs lang={lang} />
          {user ? (
            <div className="user">
              {owner && <Link href="/admin" className="btn sm">{t('👑 لوحة المالك')}</Link>}
              <img src={avatar} alt="" />
              <span>{user.name}</span>
              <a href="/api/auth/logout" className="btn sm ghost">{t('خروج')}</a>
            </div>
          ) : (
            <a href="/api/auth/login" className="btn sm primary">{t('تسجيل الدخول')}</a>
          )}
        </div>
      </div>
    </header>
  );
}
