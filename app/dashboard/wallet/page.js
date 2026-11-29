import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import WalletView from '@/components/WalletView';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import { evaluate, getWallet, ledger, CAPS, MIN_MEMBERS, MIN_AGE_DAYS } from '@/lib/coins';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Wallet() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const owned = s.guilds.filter((g) => g.owner && !g.staff).map((g) => g.id);
  await evaluate(s.user.id, owned).catch(() => []);
  const [w, led] = await Promise.all([getWallet(s.user.id), ledger(s.user.id, 40)]);
  const { rows: [d] } = await q("SELECT COALESCE(SUM(amount) FILTER (WHERE kind='general'),0)::int AS g, COALESCE(SUM(amount) FILTER (WHERE kind='games'),0)::int AS gm FROM coin_daily WHERE user_id=$1 AND day=(now() AT TIME ZONE 'Africa/Cairo')::date", [s.user.id]);
  const { rows: [td] } = await q("SELECT ((now() AT TIME ZONE 'Africa/Cairo')::date)::text AS d");
  const checkedToday = w.lc === td.d;
  const info = { balance: w.balance, earned: Number(w.earned), spent: Number(w.spent), streak: w.streak, frozen: w.frozen, checkedToday: !!checkedToday, today: d.g, todayGames: d.gm, caps: CAPS, min: { members: MIN_MEMBERS, days: MIN_AGE_DAYS } };
  const rows = led.map((l) => ({ ...l, created_at: new Date(l.created_at).toISOString() }));
  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <h1>🪙 محفظتي</h1>
        <p className="muted" style={{ margin: '4px 0 12px' }}>العملات بتتكسب باستخدام البوت (مش بتتشرى بفلوس) وبتفتح بيها قوالب الكروت للسيرفرات اللي بتديرها.</p>
        <WalletView info={info} rows={rows} />
      </main>
    </>
  );
}
