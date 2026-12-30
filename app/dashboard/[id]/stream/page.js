import { redirect } from 'next/navigation';
import StreamPanel from '@/components/StreamPanel';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getChannels, getRoles, isRiskyRole } from '@/lib/discord';

export const dynamic = 'force-dynamic';

// خدمة البث المباشر (Kick + YouTube) — للمديرين بس (Manage Server)،
// زي صفحة المتجر: مفيش قسم طاقم مخصص لها لحد دلوقتي.
export default async function StreamPage({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const [chans, roles] = await Promise.all([getChannels(params.id), getRoles(params.id)]);
  return (
    <div>
      <h1>🎥 البث المباشر (Stream)</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>
        اربط قناة Kick و/أو YouTube بسيرفرك: نقاط مشاهدة ومستويات، تنبيهات OBS، طلبات أغاني، توقعات، وقائمة لعب مع المشاهدين.
      </p>
      <StreamPanel
        guildId={params.id}
        channels={(chans || []).filter((c) => c.type === 0 || c.type === 5).map((c) => ({ id: c.id, name: c.name }))}
        roles={(roles || []).filter((r) => r.id !== params.id)
          .sort((a, b) => b.position - a.position)
          .map((r) => ({ id: r.id, name: r.name, managed: !!r.managed, risky: isRiskyRole(r) }))}
      />
    </div>
  );
}
