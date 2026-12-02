import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import Sidebar from '@/components/Sidebar';
import { getSession } from '@/lib/session';
import { getPlatform, getSub, getStates, isPremium, allowed, isOwner } from '@/lib/platform';
import { SVC, CATEGORIES } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export default async function GuildLayout({ children, params }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const me = s.guilds.find((g) => g.id === params.id);
  if (!me) redirect('/dashboard');
  const [p, sub, st] = await Promise.all([getPlatform(), getSub(params.id), getStates(params.id)]);
  const base = `/dashboard/${params.id}`;

  const general = [
    { label: 'كل الخدمات', icon: '🧩', path: base, tab: 'services' },
    { label: 'الإعداد السريع', icon: '🚀', path: `${base}/setup` },
    { label: 'معرض القوالب', icon: '🎨', path: `${base}/templates` },
    { label: 'نظرة عامة', icon: '📊', path: base, tab: 'overview' },
    { label: 'الإحصائيات', sec: 'stats', icon: '📈', path: `${base}/stats` },
    { label: 'تصدير واستيراد', icon: '📦', path: `${base}/transfer` },
    { label: 'إدارة الاشتراك', icon: '👑', path: `${base}/subscription`, crown: true },
    { label: 'القنوات', icon: '📡', path: base, tab: 'channels' },
    { label: 'الإعدادات', icon: '⚙️', path: base, tab: 'settings' },
    { label: 'المتصدرين', icon: '🏆', path: base, tab: 'leaderboard' },
    { label: 'التحذيرات', icon: '⚠️', path: base, tab: 'warnings' },
    { label: 'تحكم الموسيقى', sec: 'music', icon: '🎛️', path: `${base}/music`, crown: isPremium(p, 'music'), locked: isPremium(p, 'music') && !allowed(p, sub, 'music') },
    { label: 'طاقم الداشبورد', icon: '🧑‍💼', path: `${base}/staff`, sec: 'staff' },
    { label: 'ريأكشن رولز (إيموجي)', icon: '😀', path: `${base}/reactionroles` },
    { label: 'السحوبات (قيف أواي)', sec: 'giveaways', icon: '🎁', path: `${base}/giveaways` },
    { label: 'إدارة الاقتصاد', sec: 'economy', icon: '💰', path: `${base}/economy` },
    { label: 'متجر النقاط', icon: '🛒', path: `${base}/shop` },
    { label: 'رسائل مجدولة', sec: 'scheduled', icon: '⏰', path: `${base}/scheduled` },
    { label: 'إرسال رسالة', sec: 'send', icon: '📣', path: `${base}/send` },
    { label: 'صوت الدخول', icon: '🔔', path: `${base}/entrance` },
    { label: 'رسائل الإدارة', sec: 'staffdm', icon: '💬', path: `${base}/staffdm` },
    { label: 'الأوامر', sec: 'commands', icon: '⌨️', path: `${base}/commands` },
    { label: 'ملف العضو', sec: 'members', icon: '🪪', path: `${base}/profile` },
    { label: 'إدارة الأعضاء', sec: 'members', icon: '👥', path: `${base}/members` },
    { label: 'الأوسمة', sec: 'members', icon: '🏅', path: `${base}/badges` },
    { label: 'الإشراف والتذاكر', sec: 'moderation', icon: '🛡️', path: `${base}/moderation` },
    { label: 'سجل الأحداث', sec: 'logs', icon: '🧾', path: `${base}/logs` },
    { label: 'سجل نشاط لوحة التحكم', sec: 'activity', icon: '📜', path: `${base}/activity` },
    { label: 'صحة البوت', icon: '🩺', path: `${base}/health` },
  ];
  let navGeneral = me.staff ? general.filter((it) => it.sec && (me.sections || []).includes(it.sec)) : general.filter((it) => it.sec !== 'staff' || true);
  const PREMIUM_CAT = ['premium', '👑 خدمات الاشتراك'];
  const groups0 = [...CATEGORIES, PREMIUM_CAT].map(([ck, cl]) => ({
    title: cl,
    items: Object.entries(SVC).filter(([key, v]) => (ck === 'premium' ? isPremium(p, key) && !v.soon : v.cat === ck && !isPremium(p, key)) && (!v.only || v.only.includes(params.id))).map(([key, v]) => ({
      label: v.title, icon: v.icon, path: `${base}/s/${key}`, soon: !!v.soon,
      dot: v.soon ? null : st[key]?.enabled === false ? 'off' : 'on',
      crown: isPremium(p, key), locked: isPremium(p, key) && !allowed(p, sub, key),
    })),
  }));

  const isl = groups0.find((g) => g.title === '🕌 الخدمات الإسلامية');
  if (isl) isl.items.unshift({ label: 'إعداد سريع (إنشاء الرومات)', icon: '⚡', path: `${base}/islamic-setup` });
  const groups = me.staff ? [] : groups0;
  const MAIN_N = me.staff ? 0 : 8;
  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} guildId={params.id} />
      <div className="shell">
        <Sidebar general={[]} groups={[{ title: 'عام', items: navGeneral.slice(0, MAIN_N) }, { title: 'أدوات الإدارة', items: navGeneral.slice(MAIN_N) }, ...groups].filter((g) => g.items.length)} />
        <div className="content">{children}</div>
      </div>
    </>
  );
}
