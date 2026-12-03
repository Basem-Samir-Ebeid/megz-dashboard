import { redirect } from 'next/navigation';
import ShopAdmin from '@/components/ShopAdmin';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getChannels, getRoles, isRiskyRole } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export default async function Shop({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const [chans, roles] = await Promise.all([getChannels(params.id), getRoles(params.id)]);
  return (
    <div>
      <h1>🛒 متجر النقاط</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>الأعضاء يشتروا رتب أو مميزات بنقاط التفاعل (XP الكتابة والصوت).</p>
      <ShopAdmin guildId={params.id}
        channels={(chans || []).filter((c) => c.type === 0 || c.type === 5).map((c) => ({ id: c.id, name: c.name }))}
        roles={(roles || []).filter((r) => r.id !== params.id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name, risky: isRiskyRole(r) }))} />
    </div>
  );
}
