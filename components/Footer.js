import Link from 'next/link';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

const INVITE_URL = 'https://discord.com/oauth2/authorize?client_id=1572890309623283842&scope=bot%20applications.commands&permissions=1100337245430';

export default function Footer() {
  const lang = getLang();
  const t = (s) => tr(lang, s);
  return (
    <footer className="site-footer">
      <div className="footer-in">
        <div className="footer-brand">
          <div className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />MeGz</div>
          <p>{t('عدّل كل إعدادات السيرفر من الداشبورد بدون أوامر.')}</p>
        </div>
        <nav className="footer-col">
          <h4>{t('روابط')}</h4>
          <Link href="/"><span>🏠</span>{t('الرئيسية')}</Link>
          <Link href="/dashboard"><span>🧭</span>{t('لوحة التحكم')}</Link>
          <a href={INVITE_URL} target="_blank" rel="noopener noreferrer"><span>➕</span>{t('إضافة البوت')}</a>
        </nav>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} MeGz</span>
        <span>{t('صُنع لمجتمعك · تحكم آمن عبر Discord')}</span>
      </div>
    </footer>
  );
}
