import { redirect } from 'next/navigation';
import ScheduledForm from '@/components/ScheduledForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getChannels } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export default async function Scheduled({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'scheduled')) redirect('/dashboard');
  await ensure();
  const chans = ((await getChannels(params.id)) || []).filter((c) => c.type === 0 || c.type === 5);
  return (
    <div>
      <h1>⏰ الرسائل المجدولة</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>جدول رسالة أو إمبد تتبعت في ميعاد معيّن، مرة واحدة أو يوميًا أو أسبوعيًا.</p>
      <ScheduledForm guildId={params.id} channels={chans.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
