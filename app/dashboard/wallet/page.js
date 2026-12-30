import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import Topbar from '@/components/Topbar';
import WalletView from '@/components/WalletView';
import TemplateStudio from '@/components/TemplateStudio';
import { getSession, hasGuild } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import { evaluate, getWallet, ledger, getUnlocks, CAPS, MIN_MEMBERS, MIN_AGE_DAYS } from '@/lib/coins';
import { readValues } from '@/lib/config';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Wallet({ searchParams }) {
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

  // قسم القوالب بالعملات: معرض القوالب جوه المحفظة، الشراء بالكوينز والتطبيق على سيرفر بتديره.
  const sp = await searchParams;
  const managed = s.guilds.filter((g) => !g.staff && hasGuild(s, g.id));
  const gid = managed.some((g) => g.id === sp?.guild) ? sp.guild : managed[0]?.id;
  let studio = null;
  if (gid) {
    await ensure();
    const [wv, b, l] = await Promise.all(['welcome', 'boosts', 'levels'].map((k) => readValues(gid, k)));
    const unlocked = await getUnlocks(gid).catch(() => []);
    const cur = {
      welcome: { t: Number(wv.image_template), on: !!wv.image_enabled }, leave: { t: Number(wv.leave_image_template), on: !!wv.leave_image_enabled },
      boost: { t: Number(b.image_template), on: !!b.image_enabled }, rank: { t: Number(l.image_template), on: !!l.image_enabled },
      info: { t: Number(wv.info_image_template), on: !!wv.info_image_enabled },
    };
    const gname = managed.find((g) => g.id === gid)?.name || '';
    studio = <TemplateStudio guildId={gid} guildName={gname} current={cur} unlocked={unlocked} balance={w.balance} />;
  }

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <h1>🪙 محفظتي</h1>
        <p className="muted" style={{ margin: '4px 0 12px' }}>العملات بتتكسب باستخدام البوت (مش بتتشرى بفلوس) وبتفتح بيها قوالب الكروت للسيرفرات اللي بتديرها.</p>
        <WalletView info={info} rows={rows} />
        <section style={{ marginTop: 28 }}>
          <h2>🎨 قوالب الكروت بالعملات</h2>
          <p className="muted" style={{ margin: '4px 0 12px' }}>القوالب المجانية مفتوحة على طول، والمدفوعة بتتفتح بالكوينز من رصيدك (قياسي 200 · مميز 600 · حصري 1500) وبعدين تطبّقها على الكارت. قالب «MeGz vip» بتاع الاشتراك زي ما هو.</p>
          {managed.length > 1 && (
            <nav className="srv-quick" aria-label="guild" style={{ marginBottom: 12 }}>
              {managed.map((g) => (
                <AxButton key={g.id} href={`/dashboard/wallet?guild=${g.id}`} label={g.name} variant={g.id === gid ? 'primary' : 'secondary'} size="sm" style={{ minHeight: 40 }} />
              ))}
            </nav>
          )}
          {studio || <AxCard className="card empty"><p>مفيش سيرفر بصلاحية إدارة على حسابك عشان تفتحله قوالب.</p></AxCard>}
        </section>
      </main>
    </>
  );
}
