import CommandsBrowser from '@/components/CommandsBrowser';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import Topbar from '@/components/Topbar';
import commands from '@/lib/commands.json';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الأوامر | MeGz', description: 'كل أوامر MeGz مقسّمة حسب الفئة مع بحث سريع.' };

export default async function CommandsPage() {
  const s = await getSession();
  return (
    <>
      <Topbar user={s?.user} owner={s ? isOwner(s.user.id) : false} />
      <main className="container">
        <h1 style={{ textAlign: 'center' }}>🕹️ الأوامر</h1>
        <p className="muted" style={{ textAlign: 'center', margin: '4px 0 22px' }}>كل أوامر MeGz في مكان واحد. دوّر بالاسم أو فلتر بالفئة. <b>*</b> معناها خانة مطلوبة.</p>
        <CommandsBrowser commands={commands} />
      </main>
    </>
  );
}
