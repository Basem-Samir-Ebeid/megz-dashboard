import Link from 'next/link';
import { getLang } from '@/lib/lang';
import { SUPPORT_URL, INVITE_URL } from '@/lib/links';
import { tr } from '@/lib/en';


const I = {
  home: <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h4.5v-5h4v5h4.5V10" />,
  dash: <><rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" /></>,
  plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
};
function Ico({ d }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[d]}</svg>;
}

export default async function Footer() {
  const lang = await getLang();
  const t = (s) => tr(lang, s);
  return (
    <footer className="site-footer">
      <div className="footer-in">
        <div className="footer-brand">
          <div className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />M̷e̷G̷z̷</div>
          <p>{t('عدّل كل إعدادات السيرفر من الداشبورد بدون أوامر.')}</p>
        </div>
        <nav className="footer-links" aria-label="footer">
          <Link href="/" className="flink"><Ico d="home" /><span>{t('الرئيسية')}</span></Link>
          <Link href="/commands" className="flink"><span>{t('الأوامر')}</span></Link>
          <Link href="/docs" className="flink"><span>{t('الدليل')}</span></Link>
          <Link href="/ai-builder" className="flink"><span>{t('باني السيرفر بالذكاء الاصطناعي')}</span></Link>
          <Link href="/templates" className="flink"><span>{t('قوالب السيرفرات')}</span></Link>
          <Link href="/analytics" className="flink"><span>{t('التحليلات ودرجة الصحة')}</span></Link>
          <Link href="/compare" className="flink"><span>{t('المقارنات')}</span></Link>
          <Link href="/best-discord-bots" className="flink"><span>{t('أفضل بوتات ديسكورد')}</span></Link>
          <Link href="/features" className="flink"><span>{t('كل المميزات')}</span></Link>
          <Link href="/agency" className="flink"><span>{t('باقات الوكالات')}</span></Link>
          <Link href="/status" className="flink"><span>{t('حالة البوت')}</span></Link>
          <Link href="/privacy" className="flink"><span>{t('الخصوصية')}</span></Link>
          <Link href="/terms" className="flink"><span>{t('الشروط')}</span></Link>
          <Link href="/refund" className="flink"><span>{t('الاسترجاع')}</span></Link>
          <a href={INVITE_URL} target="_blank" rel="noopener noreferrer" className="flink"><Ico d="plus" /><span>{t('إضافة البوت')}</span></a>
        </nav>
        <div className="footer-cols">
          <div className="footer-col">
            <h4>{t('صفحات')}</h4>
            <Link href="/#pricing">{t('الأسعار')}</Link>
            <Link href="/commands">{t('الأوامر')}</Link>
            <Link href="/docs">{t('الدليل')}</Link>
            <Link href="/ai-builder">{t('باني السيرفر بالذكاء الاصطناعي')}</Link>
            <Link href="/templates">{t('قوالب السيرفرات')}</Link>
            <Link href="/analytics">{t('التحليلات ودرجة الصحة')}</Link>
            <Link href="/compare">{t('المقارنات')}</Link>
            <Link href="/best-discord-bots">{t('أفضل بوتات ديسكورد')}</Link>
            <Link href="/agency">{t('باقات الوكالات')}</Link>
          </div>
          <div className="footer-col">
            <h4>{t('قانون')}</h4>
            <Link href="/privacy">{t('سياسة الخصوصية')}</Link>
            <Link href="/terms">{t('شروط الاستخدام')}</Link>
            <Link href="/refund">{t('سياسة الاسترجاع')}</Link>
          </div>
          <div className="footer-col">
            <h4>{t('تواصل')}</h4>
            {SUPPORT_URL ? <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">{t('سيرفر الدعم')}</a> : null}
            <a href={INVITE_URL} target="_blank" rel="noopener noreferrer">{t('إضافة البوت')}</a>
            <Link href="/status">{t('حالة البوت')}</Link>
          </div>
        </div>
        <div className="footer-wordmark" aria-hidden="true">M̷e̷G̷z̷</div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} M̷e̷G̷z̷</span>
        <span>{t('صُنع لمجتمعك · تحكم آمن عبر Discord')}</span>
      </div>
    </footer>
  );
}
