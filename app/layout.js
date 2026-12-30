import '@astryxdesign/core/astryx.css';
import './globals.css';
import AstryxProviders from '@/components/AstryxProviders';
import Footer from '@/components/Footer';
import LangDom from '@/components/LangDom';
import CardIcons from '@/components/CardIcons';
import DialogHost from '@/components/Dialog';
import Effects from '@/components/Effects';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { getLang } from '@/lib/lang';
import { SITE_URL } from '@/lib/links';

const SITE_DESC = 'M̷e̷G̷z̷ — عيلة بوتات ديسكورد عربية متكاملة من 6 بوتات: الرئيسي للإدارة والإشراف والحماية والتذاكر والمستويات والاقتصاد، وPop وRock وJazz للموسيقى، وMeGz Islamic للخدمات الإسلامية، وVoice لحارس الصوت — وكل الإعدادات من لوحة تحكم ويب واحدة.';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'M̷e̷G̷z̷ — لوحة التحكم', template: '%s | M̷e̷G̷z̷' },
  description: SITE_DESC,
  manifest: '/manifest.webmanifest',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'M̷e̷G̷z̷ — عيلة بوتات ديسكورد ولوحة تحكم سيرفرك',
    description: SITE_DESC,
    url: '/',
    siteName: 'M̷e̷G̷z̷',
    type: 'website',
    locale: 'ar_EG',
    // مفيش /og.png مخصص في public/ — بنستخدم لوجو الموقع نفسه (/logo.png، نفس اللي في الـmanifest والشاشة الافتتاحية)
    images: [{ url: '/logo.png', width: 512, height: 512, alt: 'M̷e̷G̷z̷' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'M̷e̷G̷z̷ — عيلة بوتات ديسكورد ولوحة تحكم سيرفرك',
    description: SITE_DESC,
    images: ['/logo.png'],
  },
};

// بيانات منظمة (JSON-LD) لصفحة البوت لمحركات البحث
const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'M̷e̷G̷z̷',
  url: SITE_URL,
  description: SITE_DESC,
  inLanguage: 'ar',
  applicationCategory: 'CommunicationApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EGP' },
};

export const viewport = {
  themeColor: '#0a0a14',
};

// يحدد الثيم (فاتح/داكن) + السكن (ألوان/مواسم) قبل أول رسم. الاختيار اليدوي دايمًا أقوى.
const SKIN_JS = "try{var d=document.documentElement,L=localStorage,k=L.getItem('skin')||'space',n=new Date(),m=n.getMonth()+1,y=n.getDate(),s='';if(k==='auto'){var h=0;try{h=+new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{month:'numeric'}).format(n)}catch(e){}if(h===9)s='ramadan';else if((m===12&&y>=15)||(m===1&&y<=2))s='christmas';else if(m>=6&&m<=8)s='summer'}else if(k!=='default')s=k;if(s)d.dataset.skin=s;if(L.getItem('themeAuto')==='1'){var H=n.getHours();d.dataset.theme=H>=6&&H<18?'light':'dark'}if(sessionStorage.getItem('splash'))d.classList.add('no-splash');else sessionStorage.setItem('splash','1')}catch(e){}";

const THEME_JS = "try{var t=localStorage.getItem('theme');if(!t)t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}";

export default async function RootLayout({ children }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme="dark" suppressHydrationWarning>
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_JS }} />
        <script dangerouslySetInnerHTML={{ __html: SKIN_JS }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <div className="splash" aria-hidden="true"><img src="/logo.png" alt="" width="84" height="84" /><i /></div>
        <AstryxProviders lang={lang}>
          {children}
          <Footer />
        </AstryxProviders>
        <LangDom lang={lang} />
        <CardIcons />
        <DialogHost />
        <Effects />
        <SpeedInsights />
      </body>
    </html>
  );
}
