import { AxTable } from '../../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getUsers } from '@/lib/discord';
import { fmt, ago } from '@/lib/format';
import WarningsLog from '@/components/WarningsLog';

export const dynamic = 'force-dynamic';

const MOD_KINDS = ['bans', 'unban', 'kick', 'timeout', 'moderation'];
const KIND_L = { bans: 'حظر', unban: 'فك حظر', kick: 'طرد', timeout: 'تايم أوت', moderation: 'إجراء إدارة/حماية' };
const dur = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} د` : m < 1440 ? `${(m / 60).toFixed(1)} س` : `${(m / 1440).toFixed(1)} يوم`; };

export default async function Moderation({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'moderation')) redirect('/dashboard');
  await ensure();
  const id = params.id;
  const safe = (p) => p.catch(() => ({ rows: [] }));
  const [kinds, warns30, topWarned, topMods, tk, tickets, reports, actions, warnList, warnCounts] = await Promise.all([
    safe(q("SELECT kind, COUNT(*)::int AS n FROM event_log WHERE guild_id=$1 AND kind = ANY($2) AND created_at > NOW() - interval '30 days' GROUP BY kind", [id, MOD_KINDS])),
    safe(q("SELECT COUNT(*)::int AS n FROM warnings WHERE guild_id=$1 AND created_at > NOW() - interval '30 days'", [id])),
    safe(q('SELECT user_id, COUNT(*)::int AS n FROM warnings WHERE guild_id=$1 GROUP BY user_id ORDER BY n DESC LIMIT 5', [id])),
    safe(q("SELECT mod_id, COUNT(*)::int AS n FROM warnings WHERE guild_id=$1 AND mod_id IS NOT NULL GROUP BY mod_id ORDER BY n DESC LIMIT 5", [id])),
    safe(q(`SELECT COUNT(*) FILTER (WHERE status='open')::int AS open, COUNT(*) FILTER (WHERE status<>'open')::int AS closed,
            COUNT(*) FILTER (WHERE created_at > NOW() - interval '30 days')::int AS recent,
            AVG(EXTRACT(EPOCH FROM (closed_at - created_at))*1000) FILTER (WHERE closed_at IS NOT NULL)::float AS avg_ms FROM tickets WHERE guild_id=$1`, [id])),
    safe(q('SELECT number, owner_id, claimed_by, reason, status, created_at, closed_at FROM tickets WHERE guild_id=$1 ORDER BY id DESC LIMIT 30', [id])),
    safe(q("SELECT COUNT(*) FILTER (WHERE status='pending')::int AS pending, COUNT(*)::int AS total FROM reports WHERE guild_id=$1", [id])),
    safe(q("SELECT kind, actor_id, target_id, summary, created_at FROM event_log WHERE guild_id=$1 AND kind = ANY($2) ORDER BY id DESC LIMIT 40", [id, MOD_KINDS])),
    safe(q('SELECT id, user_id, mod_id, reason, created_at FROM warnings WHERE guild_id=$1 ORDER BY id DESC LIMIT 100', [id])),
    safe(q('SELECT user_id, COUNT(*)::int AS n FROM warnings WHERE guild_id=$1 GROUP BY user_id', [id])),
  ]);
  const [ratSum, ratStaff, ratRecent] = await Promise.all([
    safe(q('SELECT COUNT(*) FILTER (WHERE stars IS NOT NULL)::int AS n, COUNT(*)::int AS asked, COALESCE(AVG(stars),0)::float AS avg, COUNT(*) FILTER (WHERE stars=5)::int AS s5, COUNT(*) FILTER (WHERE stars=4)::int AS s4, COUNT(*) FILTER (WHERE stars=3)::int AS s3, COUNT(*) FILTER (WHERE stars=2)::int AS s2, COUNT(*) FILTER (WHERE stars=1)::int AS s1 FROM ticket_ratings WHERE guild_id=$1 AND voided IS NOT TRUE', [id])),
    safe(q('SELECT claimed_by, COUNT(*)::int AS n, AVG(stars)::float AS avg FROM ticket_ratings WHERE guild_id=$1 AND stars IS NOT NULL AND claimed_by IS NOT NULL AND voided IS NOT TRUE GROUP BY claimed_by ORDER BY avg DESC, n DESC LIMIT 10', [id])),
    safe(q('SELECT number, user_id, claimed_by, stars, comment, rated_at FROM ticket_ratings WHERE guild_id=$1 AND stars IS NOT NULL AND voided IS NOT TRUE ORDER BY rated_at DESC LIMIT 15', [id])),
  ]);
  const k = Object.fromEntries(kinds.rows.map((r) => [r.kind, r.n]));
  const t = tk.rows[0] || {};
  const r0 = reports.rows[0] || {};
  const ids = [...topWarned.rows.map((r) => r.user_id), ...topMods.rows.map((r) => r.mod_id), ...tickets.rows.flatMap((r) => [r.owner_id, r.claimed_by]), ...ratStaff.rows.map((r) => r.claimed_by), ...ratRecent.rows.flatMap((r) => [r.user_id, r.claimed_by]), ...actions.rows.flatMap((r) => [r.actor_id, r.target_id]), ...warnList.rows.flatMap((r) => [r.user_id, r.mod_id])];
  const names = await getUsers([...new Set(ids.filter(Boolean))].slice(0, 100));
  const who = (x) => (x ? names[x]?.username || x : '—');
  const cards = [
    ['⚠️ تحذيرات (30 يوم)', fmt(warns30.rows[0]?.n || 0)],
    ['🔨 حظر (30 يوم)', fmt(k.bans || 0)],
    ['👢 طرد (30 يوم)', fmt(k.kick || 0)],
    ['⏳ تايم أوت (30 يوم)', fmt(k.timeout || 0)],
    ['🎫 تذاكر مفتوحة', fmt(t.open || 0)],
    ['🚨 بلاغات بانتظار المراجعة', fmt(r0.pending || 0)],
  ];
  return (
    <div>
      <h1>🛡️ الإشراف والتذاكر</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>ملخص نشاط الإشراف والتذاكر. الأحداث بتتسجّل لما تكون خدمة «السجلات» مفعّلة.</p>
      <div className="grid g3">{cards.map(([l, v]) => <AxCard key={l} className="card stat"><div className="label">{l}</div><div className="value">{v}</div></AxCard>)}</div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <AxCard className="card">
          <h2>🎫 التذاكر</h2>
          <p className="muted" style={{ marginBottom: 10 }}>مقفولة: {fmt(t.closed || 0)} · آخر 30 يوم: {fmt(t.recent || 0)} · متوسط وقت الإقفال: {t.avg_ms ? dur(t.avg_ms) : '—'}</p>
          {!tickets.rows.length ? <div className="empty">مفيش تذاكر.</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>#</th><th>صاحبها</th><th>مستلمها</th><th>السبب</th><th>الحالة</th><th>فُتحت</th></tr></thead>
              <tbody>{tickets.rows.map((r) => (
                <tr key={r.number + '-' + r.created_at}><td>{r.number}</td><td>{who(r.owner_id)}</td><td>{who(r.claimed_by)}</td><td>{(r.reason || '').slice(0, 40)}</td>
                  <td><span className={`badge ${r.status === 'open' ? 'green' : ''}`}>{r.status === 'open' ? 'مفتوحة' : 'مقفولة'}</span></td><td className="muted">{ago(r.created_at)}</td></tr>
              ))}</tbody>
            </AxTable></div>
          )}
        </AxCard>
        <AxCard className="card">
          <h2>⚠️ الأكثر تحذيرًا والأنشط إشرافًا</h2>
          <h3 className="sec">أكتر أعضاء عليهم تحذيرات</h3>
          {!topWarned.rows.length ? <div className="empty">مفيش تحذيرات.</div> : topWarned.rows.map((r) => <div key={r.user_id} className="hbar"><span>{who(r.user_id)}</span><div className="hbar-t"><div style={{ width: `${(r.n / topWarned.rows[0].n) * 100}%` }} /></div><b>{r.n}</b></div>)}
          <h3 className="sec" style={{ marginTop: 14 }}>أكتر مشرفين أصدروا تحذيرات</h3>
          {!topMods.rows.length ? <div className="empty">مفيش بيانات.</div> : topMods.rows.map((r) => <div key={r.mod_id} className="hbar"><span>{who(r.mod_id)}</span><div className="hbar-t"><div style={{ width: `${(r.n / topMods.rows[0].n) * 100}%` }} /></div><b>{r.n}</b></div>)}
        </AxCard>
      </div>

      <AxCard className="card" style={{ marginTop: 16 }}>
        <h2>⭐ تقييم الدعم</h2>
        {!(ratSum.rows[0]?.asked) ? <div className="empty">مفيش تقييمات لسه. لما تذكرة تتقفل، صاحبها بيتبعتله طلب تقييم في الخاص (خدمة «تقييم التذاكر»).</div> : (() => {
          const r = ratSum.rows[0];
          return (
            <>
              <p className="muted" style={{ marginBottom: 10 }}>المتوسط: <b>{r.n ? r.avg.toFixed(2) : '—'} / 5</b> · قيّموا {fmt(r.n)} من {fmt(r.asked)} اتسألوا</p>
              {[5, 4, 3, 2, 1].map((n) => <div key={n} className="hbar"><span>{'⭐'.repeat(n)}</span><div className="hbar-t"><div style={{ width: `${r.n ? (r['s' + n] / r.n) * 100 : 0}%` }} /></div><b>{r['s' + n]}</b></div>)}
              <div className="grid g2" style={{ marginTop: 14 }}>
                <div>
                  <h3 className="sec">متوسط كل مستلم تذاكر</h3>
                  {!ratStaff.rows.length ? <div className="empty">مفيش بيانات.</div> : <div className="table-wrap"><AxTable><thead><tr><th>المستلم</th><th>المتوسط</th><th>عدد</th></tr></thead><tbody>{ratStaff.rows.map((x) => <tr key={x.claimed_by}><td>{who(x.claimed_by)}</td><td>{x.avg.toFixed(2)}</td><td>{x.n}</td></tr>)}</tbody></AxTable></div>}
                </div>
                <div>
                  <h3 className="sec">آخر التقييمات</h3>
                  {!ratRecent.rows.length ? <div className="empty">مفيش بيانات.</div> : <div className="table-wrap"><AxTable><thead><tr><th>#</th><th>العضو</th><th>النجوم</th><th>تعليق</th></tr></thead><tbody>{ratRecent.rows.map((x, i) => <tr key={i}><td>{x.number}</td><td>{who(x.user_id)}</td><td>{'⭐'.repeat(x.stars)}</td><td>{(x.comment || '').slice(0, 120)}</td></tr>)}</tbody></AxTable></div>}
                </div>
              </div>
            </>
          );
        })()}
      </AxCard>

      <div className="item-actions" style={{ justifyContent: 'flex-start', margin: '16px 0 0' }}>
        <a className="btn sm ghost" href={`/api/guilds/${id}/export?type=warnings`} download>⬇️ تصدير التحذيرات (CSV)</a>
      </div>
      <WarningsLog guildId={id} counts={Object.fromEntries(warnCounts.rows.map((r) => [r.user_id, r.n]))}
        rows={warnList.rows.map((r) => ({ id: r.id, user_id: r.user_id, user_name: who(r.user_id), mod_name: who(r.mod_id), reason: r.reason, ago: ago(r.created_at) }))} />

      <AxCard className="card" style={{ marginTop: 16 }}>
        <h2>🔨 آخر إجراءات الإشراف</h2>
        {!actions.rows.length ? <div className="empty">مفيش إجراءات مسجّلة.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>النوع</th><th>المنفّذ</th><th>الهدف</th><th>التفاصيل</th><th>الوقت</th></tr></thead>
            <tbody>{actions.rows.map((r, i) => (
              <tr key={i}><td><span className="badge">{KIND_L[r.kind] || r.kind}</span></td><td>{who(r.actor_id)}</td><td>{who(r.target_id)}</td><td>{(r.summary || '').slice(0, 120)}</td><td className="muted">{ago(r.created_at)}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </div>
  );
}
