import Link from 'next/link';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

export const metadata = { title: '404 — M̷e̷G̷z̷' };

export default async function NotFound() {
  const lang = await getLang();
  const t = (s) => tr(lang, s);
  const session = await getSession().catch(() => null);
  return (
    <>
      <Topbar user={session?.user} />
      <main className="container nf">
        <img src="/logo.png" alt="" className="nf-logo" width="96" height="96" />
        <div className="nf-code grad">404</div>
        <h1>{t('الصفحة دي مش موجودة')}</h1>
        <p className="muted">{t('يمكن اللينك اتغير أو الصفحة اتنقلت. ارجع للرئيسية وكمّل شغلك.')}</p>
        <div className="nf-actions">
          <Link href="/" className="btn primary">{t('الرئيسية')}</Link>
          <Link href="/dashboard" className="btn">{t('لوحة التحكم')}</Link>
        </div>
      </main>
    </>
  );
}
