import { redirect } from 'next/navigation';
import GiveawaysForm from '@/components/GiveawaysForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getChannels } from '@/lib/discord';
import { getPlatform, getSub, allowed } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export default async function Giveaways({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'giveaways')) redirect('/dashboard');
  await ensure();
  const [p, sub] = await Promise.all([getPlatform(), getSub(params.id)]);
  if (!allowed(p, sub, 'giveaways')) redirect(`/dashboard/${params.id}/subscription`);
  const chans = ((await getChannels(params.id)) || []).filter((c) => c.type === 0 || c.type === 5);
  return (
    <div>
      <h1>🎁 السحوبات (قيف أواي)</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>أنشئ سحب وتابعه وأنهيه من الداشبورد.</p>
      <GiveawaysForm guildId={params.id} channels={chans.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
