import { redirect } from 'next/navigation';
import StateControls from '@/components/StateControls';
import { getSession, hasGuild } from '@/lib/session';
import { getStates } from '@/lib/platform';
import { SVC } from '@/lib/schema';
import { cookies } from 'next/headers';
import { BOT_COOKIE, normBot, botOf, serviceInScope } from '@/lib/familyScope';

export const dynamic = 'force-dynamic';

export default async function Commands({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams;
  const botId = normBot(searchParams?.bot || (await cookies()).get(BOT_COOKIE)?.value);
  const bot = botOf(botId);
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'commands')) redirect('/dashboard');
  const states = await getStates(params.id);
  const list = Object.entries(SVC).filter(([key, v]) => serviceInScope(botId, key) && !v.soon && v.commands?.length);
  return (
    <div>
      <h1>⌨️ أوامر {bot.label}</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>فعّل أو عطّل أي أمر في السيرفر، مجمّعة حسب الخدمة.</p>
      {list.map(([key, v]) => {
        const st = states[key];
        const commands = v.commands.map((c) => ({ label: c.replace(/^\//, ''), name: c.replace(/^\//, '').split(' ')[0] }))
          .filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i);
        return (
          <details key={key} className="item">
            <summary>{v.icon} {v.title}</summary>
            <StateControls guildId={params.id} service={key} enabled={st?.enabled !== false} commands={commands} disabledCommands={st?.disabled_commands || []} />
          </details>
        );
      })}
    </div>
  );
}
