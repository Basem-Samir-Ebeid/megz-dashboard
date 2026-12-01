import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import ActivateForm from '@/components/ActivateForm';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export default async function RedeemPage() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const guilds = s.guilds.filter((g) => !g.staff).map((g) => ({ id: g.id, name: g.name }));
  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <h1 style={{ textAlign: 'center' }}>🔑 تفعيل الرمز</h1>
        <p className="muted" style={{ textAlign: 'center', margin: '4px 0 22px' }}>عندك كود اشتراك؟ فعّله هنا على أي سيرفر من سيرفراتك.</p>
        <ActivateForm guilds={guilds} />
      </main>
    </>
  );
}
