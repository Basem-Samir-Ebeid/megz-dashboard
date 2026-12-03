import { redirect } from 'next/navigation';
import TemplateStudio from '@/components/TemplateStudio';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';
import { readValues } from '@/lib/config';
import { q } from '@/lib/db';
import { getUnlocks, getBalance } from '@/lib/coins';

export const dynamic = 'force-dynamic';

export default async function Templates({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const [w, b, l] = await Promise.all(['welcome', 'boosts', 'levels'].map((k) => readValues(params.id, k)));
  const [unlocked, balance] = await Promise.all([getUnlocks(params.id).catch(() => []), getBalance(s.user.id)]);
  const { rows: [bg] } = await q('SELECT name FROM bot_guilds WHERE guild_id=$1', [params.id]);
  const cur = {
    welcome: { t: Number(w.image_template), on: !!w.image_enabled }, leave: { t: Number(w.leave_image_template), on: !!w.leave_image_enabled },
    boost: { t: Number(b.image_template), on: !!b.image_enabled }, rank: { t: Number(l.image_template), on: !!l.image_enabled },
    info: { t: Number(w.info_image_template), on: !!w.info_image_enabled },
  };
  return (
    <div>
      <h1>🎨 معرض القوالب</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>اختار قالب وشوف شكله، وبعدين طبّقه على كارت الترحيب أو المغادرة أو البوست أو الترقية.</p>
      <TemplateStudio guildId={params.id} guildName={bg?.name || ''} current={cur} unlocked={unlocked} balance={balance ?? 0} />
    </div>
  );
}
