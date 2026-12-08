import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import DailyClaim from '@/components/DailyClaim';
import { getSession } from '@/lib/session';
import { getWallet } from '@/lib/coins';
import { getPlatform, isOwner } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export default async function DailyPage() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const [w, p] = await Promise.all([getWallet(s.user.id), getPlatform()]);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const amount = Math.max(1, Math.trunc(Number(p.daily_checkin_amount)) || 5);
  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <h1 style={{ textAlign: 'center' }}>🎁 الهدايا اليومية</h1>
        <p className="muted" style={{ textAlign: 'center', margin: '4px 0 22px' }}>هديتك بتتضاف لمحفظتك مباشرة أول ما تستلمه.</p>
        <DailyClaim claimed={w.lc === today} streak={w.streak || 0} balance={w.balance} amount={amount} />
      </main>
    </>
  );
}
