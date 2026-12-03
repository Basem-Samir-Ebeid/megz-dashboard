import { redirect } from 'next/navigation';
import ReactionRolesForm from '@/components/ReactionRolesForm';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getChannels, getRoles } from '@/lib/discord';
import { getPlatform, getSub, allowed } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export default async function ReactionRoles({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const [p, sub] = await Promise.all([getPlatform(), getSub(params.id)]);
  if (!allowed(p, sub, 'reactionroles')) redirect(`/dashboard/${params.id}/subscription`);
  const [chans, roles, { rows }] = await Promise.all([getChannels(params.id), getRoles(params.id), q('SELECT id, channel_id, message_id, emoji, emoji_raw, role_id, mode FROM reaction_roles WHERE guild_id=$1 ORDER BY id DESC', [params.id])]);
  return (
    <div>
      <h1>😀 ريأكشن رولز بالإيموجي</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>رتب تتاخد بالريأكشن على رسالة. لوحات الأزرار موجودة في خدمة «ريأكشن رولز».</p>
      <ReactionRolesForm guildId={params.id}
        channels={(chans || []).filter((c) => c.type === 0 || c.type === 5).map((c) => ({ id: c.id, name: c.name }))}
        roles={(roles || []).filter((r) => r.id !== params.id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name }))}
        items={rows} />
    </div>
  );
}
