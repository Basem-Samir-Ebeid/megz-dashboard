import Link from 'next/link';
import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { iconUrl } from '@/lib/discord';
import { isOwner } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export default async function Servers() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  await ensure();
  const { rows } = await q('SELECT guild_id FROM bot_guilds WHERE guild_id = ANY($1::text[])', [s.guilds.map((g) => g.id)]);
  const has = new Set(rows.map((r) => r.guild_id));
  const list = [...s.guilds].sort((a, b) => Number(has.has(b.id)) - Number(has.has(a.id)));

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><h1>سيرفراتك</h1><Link href="/dashboard/subscriptions" className="btn sm">👑 اشتراكاتي</Link></div>
        <p className="muted" style={{ margin: '4px 0 22px' }}>السيرفرات اللي عندك فيها صلاحية «إدارة السيرفر».</p>
        {!list.length ? (
          <div className="card empty">مفيش سيرفرات بصلاحية إدارة على حسابك.</div>
        ) : (
          <div className="grid g2">
            {list.map((g) => {
              const icon = iconUrl(g.id, g.icon, 96);
              const inGuild = has.has(g.id);
              return (
                <div key={g.id} className="card server">
                  {icon ? <img src={icon} alt="" /> : <div className="ph">{g.name[0]}</div>}
                  <div className="info">
                    <b>{g.name}</b>
                    <span className={`badge ${inGuild ? 'green' : ''}`}>{inGuild ? 'البوت موجود' : 'البوت مش موجود'}</span>
                  </div>
                  {inGuild
                    ? <Link href={`/dashboard/${g.id}`} className="btn primary sm">إدارة</Link>
                    : <a href={`/invite?guild_id=${g.id}`} className="btn sm">إضافة البوت</a>}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
