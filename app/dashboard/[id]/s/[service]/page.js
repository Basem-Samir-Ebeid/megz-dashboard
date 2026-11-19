import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import Topbar from '@/components/Topbar';
import ServiceForm from '@/components/ServiceForm';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { SVC } from '@/lib/schema';
import { readValues } from '@/lib/config';
import { getChannels, getRoles } from '@/lib/discord';
import { ago } from '@/lib/format';

export const dynamic = 'force-dynamic';

async function Backups({ id }) {
  const { rows } = await q('SELECT id, kind, created_at FROM backups WHERE guild_id=$1 ORDER BY id DESC LIMIT 15', [id]);
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>📦 النسخ المحفوظة</h2>
      {!rows.length ? <div className="empty">مفيش نسخ لسه.</div> : (
        <div className="table-wrap"><table><tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>#{r.id}</td><td><span className="badge">{r.kind === 'auto' ? 'تلقائية' : 'يدوية'}</span></td><td className="muted">{ago(r.created_at)}</td>
              <td><a className="btn sm" href={`/api/guilds/${id}/backups/${r.id}`}>تحميل JSON</a></td></tr>
          ))}
        </tbody></table></div>
      )}
    </div>
  );
}

async function Giveaways({ id }) {
  const { rows } = await q('SELECT id, prize, ends_at, ended FROM giveaways WHERE guild_id=$1 ORDER BY id DESC LIMIT 10', [id]);
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>🎁 آخر السحوبات</h2>
      {!rows.length ? <div className="empty">مفيش سحوبات لسه.</div> : (
        <div className="table-wrap"><table><tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>#{r.id}</td><td>{r.prize}</td><td><span className={`badge ${r.ended ? '' : 'green'}`}>{r.ended ? 'انتهى' : 'شغال'}</span></td></tr>
          ))}
        </tbody></table></div>
      )}
    </div>
  );
}

export default async function ServicePage({ params }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const g = s.guilds.find((x) => x.id === params.id);
  if (!g) redirect('/dashboard');
  const svc = SVC[params.service];
  if (!svc || svc.soon) notFound();
  await ensure();
  const { rowCount } = await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [g.id]);
  if (!rowCount) redirect(`/dashboard/${g.id}`);

  const needsDiscord = svc.fields.some((f) => /channel|voice|category|role|list/.test(f.type)) || (svc.actions || []).length > 0;
  const [initial, chans, roles] = await Promise.all([
    readValues(g.id, params.service),
    needsDiscord ? getChannels(g.id) : [],
    needsDiscord ? getRoles(g.id) : [],
  ]);
  const byPos = (a, b) => a.position - b.position;
  const ctx = {
    text: (chans || []).filter((c) => c.type === 0 || c.type === 5).sort(byPos).map((c) => ({ id: c.id, name: `# ${c.name}` })),
    voice: (chans || []).filter((c) => c.type === 2 || c.type === 13).sort(byPos).map((c) => ({ id: c.id, name: `🔊 ${c.name}` })),
    categories: (chans || []).filter((c) => c.type === 4).sort(byPos).map((c) => ({ id: c.id, name: c.name })),
    roles: (roles || []).filter((r) => r.id !== g.id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name })),
  };

  return (
    <>
      <Topbar user={s.user} />
      <main className="container">
        <div className="guild-head">
          <div className="svc-ico big">{svc.icon}</div>
          <div><h1>{svc.title}</h1><span className="muted">{svc.desc}</span></div>
          <Link href={`/dashboard/${g.id}`} className="btn ghost sm">→ كل الخدمات</Link>
        </div>
        {needsDiscord && !chans && <div className="card" style={{ marginBottom: 16, borderColor: 'var(--red)' }}>مقدرتش أجيب الرومات والرتب — اتأكد من DISCORD_BOT_TOKEN في Vercel.</div>}
        {svc.note && <div className="card" style={{ marginBottom: 16 }}>ℹ️ {svc.note}</div>}
        {svc.commands && (
          <div className="card" style={{ marginBottom: 16 }}>
            <h2>الأوامر</h2>
            <div className="chips">{svc.commands.map((c) => <code key={c} className="chip on">{c}</code>)}</div>
            <p className="muted" style={{ fontSize: '.85rem', marginTop: 10 }}>تقدر تحدد الرومات اللي الخدمة دي تشتغل فيها من تبويب «📡 القنوات».</p>
          </div>
        )}
        <ServiceForm guildId={g.id} service={params.service} svc={svc} initial={initial} ctx={ctx} />
        {svc.extra === 'backups' && <Backups id={g.id} />}
        {svc.extra === 'giveaways' && <Giveaways id={g.id} />}
      </main>
    </>
  );
}
