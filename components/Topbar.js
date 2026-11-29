import Link from 'next/link';
import Prefs from '@/components/Prefs';
import BackButton from '@/components/BackButton';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import CoinBadge from '@/components/CoinBadge';

export default function Topbar({ user, owner }) {
  const lang = getLang();
  const t = (s) => tr(lang, s);
  const avatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
  return (
    <header className="topbar">
      <div className="topbar-in">
        <div className="topbar-start"><BackButton label={t('رجوع')} /><Link href="/" className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />MeGz</Link></div>
        <div className="topbar-end">
          <Prefs lang={lang} />
          {user ? (
            <div className="user">
              <CoinBadge userId={user.id} />
              {owner && <Link href="/admin" className="btn sm">{t('👑 لوحة المالك')}</Link>}
              <img src={avatar} alt="" />
              <span>{user.name}</span>
              <a href="/api/auth/logout" className="logout-btn"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg><span>{t('خروج')}</span></a>
            </div>
          ) : (
            <a href="/api/auth/login" className="btn sm primary">{t('تسجيل الدخول')}</a>
          )}
        </div>
      </div>
    </header>
  );
}
