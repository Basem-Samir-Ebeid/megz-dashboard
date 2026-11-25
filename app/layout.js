import './globals.css';
import Footer from '@/components/Footer';
import LangDom from '@/components/LangDom';
import CardIcons from '@/components/CardIcons';
import DialogHost from '@/components/Dialog';
import Effects from '@/components/Effects';
import { getLang } from '@/lib/lang';

export const metadata = {
  title: 'MeGz — لوحة التحكم',
  description: 'لوحة إدارة سيرفرك الخاص مع بوت MeGz',
};

const THEME_JS = "try{var t=localStorage.getItem('theme');if(!t)t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}";

export default function RootLayout({ children }) {
  const lang = getLang();
  return (
    <html lang={lang} dir={lang === 'en' ? 'ltr' : 'rtl'} data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_JS }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <Footer />
        <LangDom lang={lang} />
        <CardIcons />
        <DialogHost />
        <Effects />
      </body>
    </html>
  );
}
