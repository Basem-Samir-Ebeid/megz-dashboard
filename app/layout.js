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
  manifest: '/manifest.webmanifest',
};

export const viewport = {
  themeColor: '#0a0a14',
};

// يحدد الثيم (فاتح/داكن) + السكن (ألوان/مواسم) قبل أول رسم. الاختيار اليدوي دايمًا أقوى.
const SKIN_JS = "try{var d=document.documentElement,L=localStorage,k=L.getItem('skin')||'space',n=new Date(),m=n.getMonth()+1,y=n.getDate(),s='';if(k==='auto'){var h=0;try{h=+new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{month:'numeric'}).format(n)}catch(e){}if(h===9)s='ramadan';else if((m===12&&y>=15)||(m===1&&y<=2))s='christmas';else if(m>=6&&m<=8)s='summer'}else if(k!=='default')s=k;if(s)d.dataset.skin=s;if(L.getItem('themeAuto')==='1'){var H=n.getHours();d.dataset.theme=H>=6&&H<18?'light':'dark'}if(sessionStorage.getItem('splash'))d.classList.add('no-splash');else sessionStorage.setItem('splash','1')}catch(e){}";

const THEME_JS = "try{var t=localStorage.getItem('theme');if(!t)t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}";

export default function RootLayout({ children }) {
  const lang = getLang();
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_JS }} />
        <script dangerouslySetInnerHTML={{ __html: SKIN_JS }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <div className="splash" aria-hidden="true"><img src="/logo.png" alt="" width="84" height="84" /><i /></div>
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
