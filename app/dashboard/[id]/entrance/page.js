import { redirect } from 'next/navigation';
import EntranceForm from '@/components/EntranceForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Entrance({ params }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  return (
    <div>
      <h1>🔔 صوت الدخول</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>لما شخص تحدده يدخل روم صوتي، البوت يدخل ويشغّل مقطعه القصير ويخرج. شغّل/أوقف الخدمة من «الخدمات» ← صوت الدخول.</p>
      <EntranceForm guildId={params.id} />
    </div>
  );
}
