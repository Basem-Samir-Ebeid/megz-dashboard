import { redirect } from 'next/navigation';
import MusicControl from '@/components/MusicControl';
import { getSession } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getPlatform, getSub, allowed } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export default async function Music({ params }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!s.guilds.some((g) => g.id === params.id)) redirect('/dashboard');
  await ensure();
  const [p, sub] = await Promise.all([getPlatform(), getSub(params.id)]);
  if (!allowed(p, sub, 'music')) redirect(`/dashboard/${params.id}/subscription`);
  return (
    <div>
      <h1>🎛️ تحكم الموسيقى</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>تحكّم في الموسيقى الشغالة في السيرفر من الداشبورد.</p>
      <MusicControl guildId={params.id} />
    </div>
  );
}
