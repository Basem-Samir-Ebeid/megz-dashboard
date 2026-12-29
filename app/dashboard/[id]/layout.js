import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { BOT_COOKIE, normBot, botOf, serviceInScope } from '@/lib/familyScope';
import Topbar from '@/components/Topbar';
import Sidebar from '@/components/Sidebar';
import SubsServicesNotice from '@/components/SubsServicesNotice';
import { getSession } from '@/lib/session';
import { getPlatform, getSub, getStates, isPremium, allowed, isOwner } from '@/lib/platform';
import { SVC, CATEGORIES } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export default async function GuildLayout({ children, params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const me = s.guilds.find((g) => g.id === params.id);
  if (!me) redirect('/dashboard');
  const [p, sub, st] = await Promise.all([getPlatform(), getSub(params.id), getStates(params.id)]);
  const base = `/dashboard/${params.id}`;
  // نطاق البوت المختار من عند البروفايل (كوكي megz_bot): السايد بار يعرض خدماته بس
  const botId = normBot((await cookies()).get(BOT_COOKIE)?.value);
  const bot = botOf(botId);
  const scoped = botId !== 'main';

  const general = [
    { label: 'كل الخدمات', icon: '🧩', path: base, tab: 'services' },
    { label: 'الإعداد السريع', icon: '🚀', path: `${base}/setup` },
    { label: 'معرض القوالب', icon: '🎨', path: `${base}/templates` },
    { label: 'ابني السيرفر بالذكاء الاصطناعي', icon: '🤖', path: '/ai-builder' },
    { label: 'التحليلات ودرجة الصحة', icon: '📊', path: '/analytics' },
    { label: 'نظرة عامة', icon: '📊', path: base, tab: 'overview' },
    { label: 'الإحصائيات', sec: 'stats', icon: '📈', path: `${base}/stats` },
    { label: 'تصدير واستيراد', icon: '📦', path: `${base}/transfer` },
    { label: 'القنوات', icon: '📡', path: base, tab: 'channels' },
    { label: 'فحص الرومات', icon: '🔍', path: base, tab: 'coverage' },
    { label: 'الإعدادات', icon: '⚙️', path: base, tab: 'settings' },
    { label: 'المتصدرين', icon: '🏆', path: base, tab: 'leaderboard' },
    { label: 'التحذيرات', icon: '⚠️', path: base, tab: 'warnings' },
    { label: 'طاقم الداشبورد', icon: '🧑‍💼', path: `${base}/staff`, sec: 'staff' },
    { label: 'إدارة الاقتصاد', sec: 'economy', icon: '💰', path: `${base}/economy` },
    { label: 'متجر النقاط ومحرر الأصناف', icon: '🛒', path: `${base}/shop` },
    { label: 'البث المباشر (Stream)', icon: '🎥', path: `${base}/stream` },
    { label: 'رسائل مجدولة', sec: 'scheduled', icon: '⏰', path: `${base}/scheduled` },
    { label: 'إرسال رسالة', sec: 'send', icon: '📣', path: `${base}/send` },
    { label: 'رسائل الإدارة', sec: 'staffdm', icon: '💬', path: `${base}/staffdm` },
    { label: 'الأوامر', sec: 'commands', icon: '⌨️', path: `${base}/commands` },
    { label: 'ملف العضو', sec: 'members', icon: '🪪', path: `${base}/profile` },
    { label: 'إدارة الأعضاء', sec: 'members', icon: '👥', path: `${base}/members` },
    { label: 'الإشراف والتذاكر', sec: 'moderation', icon: '🛡️', path: `${base}/moderation` },
    { label: 'الأوامر الذكية واستئناف الحظر', sec: 'moderation', icon: '🧠', path: `${base}/smart` },
    { label: 'سجل الأحداث', sec: 'logs', icon: '🧾', path: `${base}/logs` },
    { label: 'سجل نشاط لوحة التحكم', sec: 'activity', icon: '📜', path: `${base}/activity` },
    { label: 'صحة البوت', icon: '🩺', path: `${base}/health` },
  ];
  // 👨‍👩‍👧 عائلة البوتات: زرار في السايد بار للمالك بس (الصفحة نفسها مقفولة على المالك + بوابة الأدمن)
  const ownerNav = isOwner(s.user.id);
  if (ownerNav) general.splice(1, 0, { label: 'عائلة البوتات', icon: '👨‍👩‍👧', path: `${base}/family`, cta: true });
  // 👑 خدمات الاشتراك في السايد بار (اتنقلت من تاب جوه إدارة الاشتراكات)
  general.splice(ownerNav ? 2 : 1, 0, { label: 'خدمات الاشتراك', icon: '👑', path: `${base}/subscription-services`, cta: true });
  let navGeneral = me.staff ? general.filter((it) => it.sec && (me.sections || []).includes(it.sec)) : general;
  // 👑 خدمات الاشتراك ليها صفحة في السايد بار؛ والخدمات نفسها في كاتيجوريها بالتاج والقفل
  const groups0 = CATEGORIES.map(([ck, cl]) => ({
    title: cl,
    items: Object.entries(SVC).filter(([key, v]) => serviceInScope(botId, key) && v.cat === ck && (!v.only || v.only.includes(params.id))).map(([key, v]) => ({
      label: v.title, icon: v.icon, path: `${base}/s/${key}`, soon: !!v.soon,
      dot: v.soon ? null : (p.disabled_services || []).includes(key) ? 'off' : st[key]?.enabled === false ? 'off' : 'on',
      crown: isPremium(p, key), locked: isPremium(p, key) && !allowed(p, sub, key),
    })),
  }));

  const isl = groups0.find((g) => g.title === '🕌 الخدمات الإسلامية');
  if (isl && botId === 'quran') isl.items.unshift({ label: 'إعداد سريع (إنشاء الرومات)', icon: '⚡', path: `${base}/islamic-setup` });
  const groups = me.staff ? [] : groups0;
  const MAIN_N = me.staff ? 0 : ownerNav ? 12 : 11;
  const sidebarGroups = scoped && !me.staff
    ? [
        // بوت بخدمات كتير (Quran): عناوين الكاتيجوري بتفضل؛ خدمة واحدة: قايمة مسطحة
        ...(bot.services?.length > 1
          ? groups.filter((g) => g.items.length).map((g) => ({ title: `${bot.icon} ${bot.label} — ${g.title}`, items: g.items }))
          : [{ title: `${bot.icon} ${bot.label}`, items: groups.flatMap((g) => g.items) }]),
        // صحة البوت المختار نفسه (الصفحة بتقرا كوكي megz_bot) + العيلة للمالك
        { title: 'عام', items: [
          ...(ownerNav ? [{ label: 'عائلة البوتات', icon: '👨‍👩‍👧', path: `${base}/family`, cta: true }] : []),
          { label: 'خدمات الاشتراك', icon: '👑', path: `${base}/subscription-services`, cta: true },
          { label: 'صحة البوت', icon: '🩺', path: `${base}/health` },
        ] },
      ].filter((g) => g.items.length)
    : [{ title: 'عام', items: navGeneral.slice(0, MAIN_N) }, { title: 'أدوات الإدارة', items: navGeneral.slice(MAIN_N) }, ...groups].filter((g) => g.items.length);
  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} guildId={params.id} bot={botId} />
      {p.maintenance_on && <div className="maint-banner">🛠️ {p.maintenance_msg || 'البوت في صيانة حاليًا، هنرجع قريب.'}</div>}
      {scoped && <div style={{ padding: '10px 18px', fontWeight: 800, borderBottom: `3px solid ${bot.color}` }}>{bot.icon} أنت بتتحكم في {bot.label} — خدماته بس اللي ظاهرة في السايد بار</div>}
      <div className="shell">
        <Sidebar general={[]} groups={sidebarGroups} />
<div className="content"><SubsServicesNotice guildId={params.id} />{children}</div>
      </div>
    </>
  );
}
