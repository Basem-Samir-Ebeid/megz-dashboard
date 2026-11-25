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
  if (!s.guilds.some((g) => g.id === params.id)) redirect('/dashboard');
  const [p, sub, st] = await Promise.all([getPlatform(), getSub(params.id), getStates(params.id)]);
  const base = `/dashboard/${params.id}`;

  const general = [
    { label: 'كل الخدمات', icon: '🧩', path: base, tab: 'services' },
    { label: 'نظرة عامة', icon: '📊', path: base, tab: 'overview' },
    { label: 'الإحصائيات', icon: '📈', path: `${base}/stats` },
    { label: 'إدارة الاشتراك', icon: '👑', path: `${base}/subscription`, crown: true },
    { label: 'القنوات', icon: '📡', path: base, tab: 'channels' },
    { label: 'المتصدرين', icon: '🏆', path: base, tab: 'leaderboard' },
    { label: 'التحذيرات', icon: '⚠️', path: base, tab: 'warnings' },
    { label: 'تحكم الموسيقى', icon: '🎛️', path: `${base}/music`, crown: isPremium(p, 'music'), locked: isPremium(p, 'music') && !allowed(p, sub, 'music') },
    { label: 'رسائل مجدولة', icon: '⏰', path: `${base}/scheduled` },
    { label: 'إرسال رسالة', icon: '📣', path: `${base}/send` },
    { label: 'الأوامر', icon: '⌨️', path: `${base}/commands` },
    { label: 'الإشراف والتذاكر', icon: '🛡️', path: `${base}/moderation` },
    { label: 'سجل الأحداث', icon: '🧾', path: `${base}/logs` },
    { label: 'سجل نشاط لوحة التحكم', icon: '📜', path: `${base}/activity` },
  ];
  const groups = CATEGORIES.map(([ck, cl]) => ({
    title: cl,
    items: Object.entries(SVC).filter(([, v]) => v.cat === ck).map(([key, v]) => ({
      label: v.title, icon: v.icon, path: `${base}/s/${key}`, soon: !!v.soon,
      dot: v.soon ? null : st[key]?.enabled === false ? 'off' : 'on',
      crown: isPremium(p, key), locked: isPremium(p, key) && !allowed(p, sub, key),
    })),
  }));

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <div className="shell">
        <Sidebar general={general} groups={groups} />
        <div className="content">{children}</div>
      </div>
    </>
  );
}
