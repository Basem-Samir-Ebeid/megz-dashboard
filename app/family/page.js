import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import Link from 'next/link';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import { getFamily } from '@/lib/family';

// صفحة العيلة العامة: وجهة زرار «أضف العيلة لسيرفرك» في كل الموقع.
// كارت لكل بوت من العيلة الستة (الرئيسي + Pop/Rock/Jazz/Quran/Voice)
// وزرار «إضافة للسيرفر» تحت كل كارت. روابط الإضافة من lib/family.js
// (permissions=8 Administrator وscope=bot applications.commands لكل بوت).
// force-dynamic لأنها بتقرأ حالة العيلة والـclient_id من قاعدة البيانات + جلسة المستخدم للشريط العلوي.
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'عيلة بوتات M̷e̷G̷z̷',
  description: 'أضف عيلة بوتات M̷e̷G̷z̷ لسيرفرك: البوت الرئيسي وMeGz Pop وMeGz Rock وMeGz Jazz وMeGz Islamic وMeGz Voice — كل بوت بزرار إضافة لوحده.',
  alternates: { canonical: '/family' },
};

const BOTS = {
  main: { icon: '👑', name: 'M̷e̷G̷z̷', desc: 'البوت الرئيسي — إشراف وإدارة وحماية وتذاكر ومستويات واقتصاد وموسيقى، وكل الخدمات من لوحة التحكم.' },
  pop: { icon: '🎤', name: 'MeGz Pop', desc: 'موسيقى في روم لوحدها — مجاني، وبيشتغل من غير ما يفصل باقي العيلة.' },
  rock: { icon: '🎸', name: 'MeGz Rock', desc: 'موسيقى في روم تانية في نفس الوقت — للمشتركين 👑' },
  jazz: { icon: '🎷', name: 'MeGz Jazz', desc: 'موسيقى في روم تالتة في نفس الوقت — للمشتركين 👑' },
  quran: { icon: '📖', name: 'MeGz Islamic', desc: 'إذاعة قرآن شغالة طول الوقت في رومها، من غير ما الموسيقى تفصلها.' },
  voice: { icon: '🛡️', name: 'MeGz Voice', desc: 'حارس صوت شغال دايمًا على الرومات الصوتية في سيرفرك.' },
};

export default async function FamilyPage() {
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const [session, family] = await Promise.all([
    getSession().catch(() => null),
    getFamily().catch(() => []),
  ]);
  return (
    <>
      <Topbar user={session?.user} />
      <main className="container" style={{ paddingTop: 36, paddingBottom: 48 }}>
        <h1 style={{ textAlign: 'center', margin: '0 0 10px' }}>{t('👨‍👩‍👧 عيلة بوتات M̷e̷G̷z̷')}</h1>
        <p className="muted" style={{ textAlign: 'center', maxWidth: 760, margin: '0 auto 8px' }}>
          {t('عيلة واحدة تدير سيرفرك: ضيف البوت الرئيسي وباقي بوتات العيلة اللي محتاجها، كل بوت بيتضاف لوحده من زرار «إضافة للسيرفر» تحت كارته، وكل واحد شغال لوحده من غير ما يفصل التاني.')}
        </p>
        <p className="muted" style={{ textAlign: 'center', maxWidth: 760, margin: '0 auto 24px', fontSize: '.9rem' }}>
          {t('لازم يكون عندك صلاحية «إدارة السيرفر» في السيرفر اللي هتضيف له، وكل بوت بيطلب صلاحية Administrator في شاشة Discord وانت بتوافق عليها هناك.')}
        </p>
        <div className="grid family-grid">
          {family.map((b) => {
            const info = BOTS[b.bot_id] || { icon: '🤖', name: b.name, desc: '' };
            return (
              <AxCard key={b.bot_id} className="card" style={{ textAlign: 'center', padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ fontSize: '2.2rem', lineHeight: 1.2 }} aria-hidden="true">{info.icon}</div>
                <h2 style={{ margin: '8px 0 6px', fontSize: '1.25rem' }}>{info.name}</h2>
                <p className="muted" style={{ margin: '0 0 16px', flex: 1 }}>{t(info.desc)}</p>
                {b.invite
                  ? <AxButton href={b.invite} target="_blank" rel="noopener noreferrer" label={t('إضافة للسيرفر')} variant="primary" size="lg" style={{ width: '100%', minHeight: 48 }} />
                  : <span className="muted">{t('قريبًا')}</span>}
              </AxCard>
            );
          })}
        </div>
        <div className="cta" style={{ justifyContent: 'center', marginTop: 28 }}>
          <AxButton href="/dashboard" label={t('افتح لوحة التحكم')} variant="ghost" size="lg" style={{ minHeight: 48 }} />
          <AxButton href="/" label={t('الرئيسية')} variant="ghost" size="lg" style={{ minHeight: 48 }} />
        </div>
      </main>
    </>
  );
}
