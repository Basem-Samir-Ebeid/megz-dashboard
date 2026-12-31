import { AxTable } from '../../../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import BackupRestore from '@/components/BackupRestore';
import CreateRoomsForm from '@/components/CreateRoomsForm';
import MusicControl from '@/components/MusicControl';
import BadgesStats from '@/components/BadgesStats';
import BadgeGrant from '@/components/BadgeGrant';
import EntranceForm from '@/components/EntranceForm';
import EntranceRemote from '@/components/EntranceRemote';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { BOT_COOKIE, normBot, serviceInScope, ownerBotOf } from '@/lib/familyScope';
import ServiceForm from '@/components/ServiceForm';
import StateControls from '@/components/StateControls';
import FCard from '@/components/FCard';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { SVC } from '@/lib/schema';
import { readValues } from '@/lib/config';
import { getChannels, getRoles, getUsers, botRaw, isRiskyRole } from '@/lib/discord';
import { getUnlocks } from '@/lib/coins';
import { getPlatform, getSub, getStates, isPremium, allowed } from '@/lib/platform';
import { ago } from '@/lib/format';

export const dynamic = 'force-dynamic';

async function Backups({ id }) {
  const { rows } = await q('SELECT id, kind, created_at FROM backups WHERE guild_id=$1 ORDER BY id DESC LIMIT 15', [id]);
  return (
    <FCard icon="📦" title="النسخ المحفوظة" style={{ marginTop: 16 }}>
      {!rows.length ? <div className="empty">مفيش نسخ لسه.</div> : (
        <div className="table-wrap"><AxTable><tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>#{r.id}</td><td><span className="badge">{r.kind === 'auto' ? 'تلقائية' : 'يدوية'}</span></td><td className="muted">{ago(r.created_at)}</td>
              <td><a className="btn sm" href={`/api/guilds/${id}/backups/${r.id}`}>تحميل JSON</a></td></tr>
          ))}
        </tbody></AxTable></div>
      )}
    </FCard>
  );
}

async function BackupRestoreBox({ id, guildName }) {
  const { rows } = await q('SELECT id, created_at, code FROM backups WHERE guild_id=$1 ORDER BY id DESC LIMIT 10', [id]);
  return <BackupRestore guildId={id} guildName={guildName} backups={rows.map((r) => ({ id: r.id, code: r.code || null, created_at: r.created_at.toISOString ? r.created_at.toISOString() : r.created_at }))} />;
}

async function CreateRooms({ id }) {
  const chans = await getChannels(id);
  const categories = (chans || []).filter((c) => c.type === 4).sort((a, b) => a.position - b.position)
    .map((c) => ({ id: c.id, name: c.name }));
  return <CreateRoomsForm guildId={id} categories={categories} />;
}

async function Giveaways({ id }) {
  const { rows } = await q('SELECT id, prize, ends_at, ended FROM giveaways WHERE guild_id=$1 ORDER BY id DESC LIMIT 10', [id]);
  return (
    <FCard icon="🎁" title="آخر السحوبات" style={{ marginTop: 16 }}>
      {!rows.length ? <div className="empty">مفيش سحوبات لسه.</div> : (
        <div className="table-wrap"><AxTable><tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>#{r.id}</td><td>{r.prize}</td><td><span className={`badge ${r.ended ? '' : 'green'}`}>{r.ended ? 'انتهى' : 'شغال'}</span></td></tr>
          ))}
        </tbody></AxTable></div>
      )}
    </FCard>
  );
}

async function Reports({ id }) {
  const { rows } = await q('SELECT id, reporter_id, target_id, status, created_at FROM reports WHERE guild_id=$1 ORDER BY id DESC LIMIT 20', [id]);
  const names = await getUsers(rows.flatMap((r) => [r.reporter_id, r.target_id]));
  const label = { pending: ['بانتظار المراجعة', ''], accepted: ['مقبول', 'green'], rejected: ['مرفوض', 'red'] };
  return (
    <FCard icon="🚨" title="آخر البلاغات" style={{ marginTop: 16 }}>
      {!rows.length ? <div className="empty">مفيش بلاغات لسه.</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>#</th><th>المُبلِّغ</th><th>المُبلَّغ عنه</th><th>الحالة</th><th>الوقت</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td>{r.id}</td><td>{names[r.reporter_id]?.username || r.reporter_id}</td><td>{names[r.target_id]?.username || r.target_id}</td>
              <td><span className={`badge ${label[r.status]?.[1] || ''}`}>{label[r.status]?.[0] || r.status}</span></td><td className="muted">{ago(r.created_at)}</td></tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </FCard>
  );
}

export default async function ServicePage({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams;
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const g = s.guilds.find((x) => x.id === params.id);
  if (!g || g.staff) redirect('/dashboard');
  const svc = SVC[params.service];
  // الخدمة بتتعرض في لوحة صاحبها بس: رابط مباشر لخدمة بره نطاق البوت المختار
  // بيحوّل تلقائيًا للوحة البوت الصح (?bot=) بدل ما يعرضها تحت اسم غلط.
  if (svc) {
    const botId = normBot(searchParams?.bot || (await cookies()).get(BOT_COOKIE)?.value);
    if (!serviceInScope(botId, params.service)) redirect(`/dashboard/${params.id}/s/${params.service}?bot=${ownerBotOf(params.service)}`);
  }
  if (svc?.only && !svc.only.includes(params.id)) notFound();
  if (!svc || svc.soon) notFound();
  await ensure();
  const { rowCount } = await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [g.id]);
  if (!rowCount) redirect(`/dashboard/${g.id}`);

  const [plat, sub, states] = await Promise.all([getPlatform(), getSub(g.id), getStates(g.id)]);
  const premium = isPremium(plat, params.service);
  const locked = premium && !allowed(plat, sub, params.service);
  const platformOff = (plat.disabled_services || []).includes(params.service);
  const st = states[params.service];

  const needsDiscord = !locked && (svc.fields.some((f) => /channel|voice|category|role|list/.test(f.type)) || (svc.actions || []).length > 0);
  const [initial, chans, roles] = await Promise.all([
    locked ? {} : readValues(g.id, params.service),
    needsDiscord ? getChannels(g.id) : [],
    needsDiscord ? getRoles(g.id) : [],
  ]);
  const byPos = (a, b) => a.position - b.position;
  let botTop = null;
  if (needsDiscord && svc.fields.some((f) => f.safe) && Array.isArray(roles)) {
    try {
      const me = await botRaw('GET', `/guilds/${g.id}/members/${process.env.DISCORD_CLIENT_ID}`);
      if (me.ok) botTop = Math.max(0, ...roles.filter((r) => (me.data?.roles || []).includes(r.id)).map((r) => r.position));
    } catch { /* ignore */ }
  }
  const ctx = {
    text: (chans || []).filter((c) => c.type === 0 || c.type === 5).sort(byPos).map((c) => ({ id: c.id, name: `# ${c.name}` })),
    voice: (chans || []).filter((c) => c.type === 2 || c.type === 13).sort(byPos).map((c) => ({ id: c.id, name: `🔊 ${c.name}` })),
    categories: (chans || []).filter((c) => c.type === 4).sort(byPos).map((c) => ({ id: c.id, name: c.name })),
    roles: (roles || []).filter((r) => r.id !== g.id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name, risky: isRiskyRole(r), high: botTop != null && r.position >= botTop })),
    guildName: g.name,
    guildId: g.id,
    unlocked: svc.fields.some((f) => f.type === 'template') ? await getUnlocks(g.id).catch(() => []) : [],
  };
  const commands = (svc.commands || []).map((c) => ({ label: c.replace(/^\//, ''), name: c.replace(/^\//, '').split(' ')[0] }))
    .filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i);

  return (
    <div>
      <div className="guild-head">
        <div className="svc-ico big">{svc.icon}</div>
        <div><h1>{svc.title} {premium && '👑'}</h1><span className="muted">{svc.desc}</span></div>
        <Link href={`/dashboard/${g.id}?tab=services`} className="btn ghost sm">→ كل الخدمات</Link>
      </div>

      {platformOff ? (
        <AxCard className="card empty">
          <div style={{ fontSize: '2.2rem' }}>⛔</div>
          <h2 style={{ marginTop: 8 }}>الخدمة دي معطّلة مؤقتاً من إدارة المنصة</h2>
          <p className="muted">هترجع قريب. إعداداتك محفوظة زي ما هي.</p>
        </AxCard>
      ) : locked ? (
        <AxCard className="card empty">
          <div style={{ fontSize: '2.2rem' }}>🔒</div>
          <h2 style={{ marginTop: 8 }}>الخدمة دي للمشتركين</h2>
          <p className="muted" style={{ marginBottom: 14 }}>فعّل اشتراك على السيرفر عشان تفتح «{svc.title}» وباقي الخدمات المميزة.</p>
          <Link href={`/dashboard/${g.id}/subscription`} className="btn primary">عرض الخطط والاشتراك</Link>
        </AxCard>
      ) : (
        <>
          {needsDiscord && !chans && <AxCard className="card" style={{ marginBottom: 16, borderColor: 'var(--red)' }}>مقدرتش أجيب الرومات والرتب — اتأكد من DISCORD_BOT_TOKEN في Vercel.</AxCard>}
          {svc.note && <AxCard className="card" style={{ marginBottom: 16 }}>ℹ️ {svc.note}</AxCard>}
          <StateControls guildId={g.id} service={params.service} enabled={st?.enabled !== false} commands={commands} disabledCommands={st?.disabled_commands || []} />
          <ServiceForm guildId={g.id} service={params.service} svc={svc} initial={initial} ctx={ctx} />
          {svc.extra === 'createrooms' && <CreateRooms id={g.id} />}
          {svc.extra === 'backups' && <><Backups id={g.id} /><BackupRestoreBox id={g.id} guildName={g.name} /></>}
          {svc.extra === 'giveaways' && <Giveaways id={g.id} />}
          {svc.extra === 'reports' && <Reports id={g.id} />}
          {svc.extra === 'musiccontrol' && <MusicControl guildId={g.id} />}
          {svc.extra === 'badges' && <><BadgeGrant guildId={g.id} /><BadgesStats guildId={g.id} /></>}
          {svc.extra === 'entrance' && <><EntranceForm guildId={g.id} /><EntranceRemote guildId={g.id} /></>}
          {svc.extra === 'eventlog' && <FCard icon="🧾" title="سجل الأحداث" sub="جدول بكل الأحداث المسجّلة (آخر 30 يوم) مع بحث وفلتر." style={{ marginTop: 16 }}><Link href={`/dashboard/${g.id}/logs`} className="btn primary" style={{ marginBottom: 14 }}>فتح سجل الأحداث</Link></FCard>}
        </>
      )}
    </div>
  );
}
