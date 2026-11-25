import { redirect } from 'next/navigation';
import SendForm from '@/components/SendForm';
import { getSession } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getChannels } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export default async function Send({ params }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!s.guilds.some((g) => g.id === params.id)) redirect('/dashboard');
  await ensure();
  const chans = ((await getChannels(params.id)) || []).filter((c) => c.type === 0 || c.type === 5);
  return (
    <div>
      <h1>📣 إرسال رسالة</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>ابعت رسالة أو إمبد في أي روم عن طريق البوت من غير ما تفتح ديسكورد.</p>
      <SendForm guildId={params.id} channels={chans.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
