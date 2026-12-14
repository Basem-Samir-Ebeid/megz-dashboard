import CommandsBrowser from '@/components/CommandsBrowser';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import Topbar from '@/components/Topbar';
import { getCommands } from '@/lib/commandsData';

// الصفحة نفسها ديناميكية (Topbar بحالة تسجيل الدخول) فمفيش كاش HTML مشترك؛
// قائمة الأوامر بس بتتكاش 10 دقايق في lib/commandsData.js (unstable_cache).
export const metadata = { title: 'الأوامر | M̷e̷G̷z̷', description: 'كل أوامر M̷e̷G̷z̷ مقسّمة حسب الفئة مع بحث سريع.' };

export default async function CommandsPage() {
  const [s, commands] = await Promise.all([getSession(), getCommands()]);
  return (
    <>
      <Topbar user={s?.user} owner={s ? isOwner(s.user.id) : false} />
      <main className="container">
        <h1 style={{ textAlign: 'center' }}>🕹️ الأوامر</h1>
        <p className="muted" style={{ textAlign: 'center', margin: '4px 0 22px' }}>كل أوامر M̷e̷G̷z̷ في مكان واحد. دوّر بالاسم أو فلتر بالفئة. <b>*</b> معناها خانة مطلوبة.</p>
        <CommandsBrowser commands={commands} />
      </main>
    </>
  );
}
