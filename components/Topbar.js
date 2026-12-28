import Link from 'next/link';
import Prefs from '@/components/Prefs';
import BackButton from '@/components/BackButton';
import MobileNav from '@/components/MobileNav';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import UserMenu from '@/components/UserMenu';
import { getWallet } from '@/lib/coins';
import LiveBadge from '@/components/LiveBadge';
import BotBell from '@/components/BotBell';
import BotSelector from '@/components/BotSelector';
import { Suspense } from 'react';

export default async function Topbar({ user, owner, guildId, bot }) {
  const lang = await getLang();
  const t = (s) => tr(lang, s);
  const avatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
  // عناوين قائمة البروفايل: بتترجم هنا (UserMenu كمبوننت عميل) بنفس tr بتاعة الشريط، وبتتبعت جاهزة
  const menuLabels = {
    admin: t('لوحة الأدمن'),
    dashboard: t('لوحة التحكم'),
    daily: t('الهدايا اليومية'),
    wallet: t('محفظتي'),
    subscription: t('إدارة الاشتراكات'),
    redeem: t('تفعيل الرمز'),
    commands: t('الأوامر'),
    help: t('المساعدة'),
    support: t('رسائل الإدارة'),
    aiBuilder: t('ابني السيرفر بالذكاء الاصطناعي'),
    templates: t('قوالب السيرفرات'),
    analytics: t('التحليلات ودرجة الصحة'),
    logout: t('تسجيل الخروج'),
    profileMenu: t('قائمة البروفايل'),
  };
  // نقطة الهدايا اليومية: لو آخر استلام مش النهاردة (بتوقيت القاهرة) يبقى لسه متاح — أي خطأ بيخفي النقطة وميكسرش الهيدر
  let dailyReady = false;
  if (user) {
    try {
      const w = await getWallet(user.id);
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
      dailyReady = w.lc !== today;
    } catch { dailyReady = false; }
  }
  const NAV = [
    { href: '/', label: t('الرئيسية') },
    { href: '/#features', label: t('المميزات') },
    { href: '/#pricing', label: t('الأسعار') },
    { href: '/commands', label: t('الأوامر') },
    { href: '/ai-builder', label: t('ابني السيرفر بالذكاء الاصطناعي') },
    { href: '/templates', label: t('قوالب السيرفرات') },
    { href: '/analytics', label: t('التحليلات ودرجة الصحة') },
    { href: '/compare', label: t('المقارنات') },
    { href: '/best-discord-bots', label: t('أفضل بوتات ديسكورد') },
    { href: '/features', label: t('كل المميزات') },
    { href: '/docs', label: t('الدليل') },
    { href: '/status', label: t('حالة العيلة') },
  ];
  return (
    <header className="topbar">
      <div className="topbar-in">
        <div className="topbar-start"><BackButton label={t('رجوع')} /><Link href="/" className="brand"><img src="/logo.png" alt="" className="logo" width="40" height="40" />M̷e̷G̷z̷</Link><LiveBadge en={lang === 'en'} /></div>
        <nav className="topnav" aria-label="main">
          {NAV.filter((l) => ['/', '/#features', '/#pricing', '/commands', '/ai-builder', '/templates', '/compare', '/docs'].includes(l.href)).map((l) => (
            <Link key={l.href} href={l.href} data-nav={l.href}>{l.label}</Link>
          ))}
        </nav>
        <div className="topbar-end">
          {!guildId ? <MobileNav links={NAV} label={t('القائمة')} /> : null}
          {guildId && user ? <BotBell guildId={guildId} userId={user.id} /> : null}
          {guildId && user ? <Suspense fallback={null}><BotSelector guildId={guildId} current={bot} /></Suspense> : null}
          <Prefs lang={lang} />
          {user ? <Link href="/dashboard/subscriptions" className="btn sm gold subs-btn">👑 {t('إدارة الاشتراكات')}</Link> : null}
          {user ? (
            <div className="user">
              <UserMenu name={user.name} avatar={avatar} owner={owner} labels={menuLabels} dailyReady={dailyReady} />
            </div>
          ) : (
            <a href="/api/auth/login" className="btn sm primary">{t('تسجيل الدخول')}</a>
          )}
        </div>
      </div>
    </header>
  );
}
