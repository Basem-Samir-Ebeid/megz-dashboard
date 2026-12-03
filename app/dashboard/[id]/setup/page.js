import { redirect } from 'next/navigation';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { readValues } from '@/lib/config';
import { getChannels, getRoles } from '@/lib/discord';
import SetupWizard from '@/components/SetupWizard';

export const dynamic = 'force-dynamic';

export default async function Setup({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const g = s.guilds.find((x) => x.id === params.id);
  if (!g || g.staff || !hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [params.id])).rowCount) redirect(`/dashboard/${params.id}`);
  const [chans, roles, w, l, t] = await Promise.all([getChannels(params.id), getRoles(params.id), readValues(params.id, 'welcome'), readValues(params.id, 'logs'), readValues(params.id, 'tickets')]);
  const byPos = (a, b) => a.position - b.position;
  const text = (chans || []).filter((c) => c.type === 0 || c.type === 5).sort(byPos).map((c) => ({ id: c.id, name: `# ${c.name}` }));
  const cats = (chans || []).filter((c) => c.type === 4).sort(byPos).map((c) => ({ id: c.id, name: c.name }));
  const rl = (roles || []).filter((r) => r.id !== params.id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: `@${r.name}` }));
  return (
    <div>
      <h1>🚀 الإعداد السريع</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>أربع خطوات تظبط بيها أساسيات السيرفر الجديد. تقدر تتخطى أي خطوة وترجع لها بعدين.</p>
      <SetupWizard guildId={params.id} text={text} cats={cats} roles={rl}
        current={{ welcome: w.welcome_channel || null, autorole: w.autorole || null, logs: l.log_channel || null, category: t.ticket_category || null, supportRole: t.ticket_role || null }} />
    </div>
  );
}
