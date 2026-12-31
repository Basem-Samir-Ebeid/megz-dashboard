import { AxTable } from '../../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import ProfilePicker from '@/components/ProfilePicker';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getMember, getRoles, avatarOf, getUsers } from '@/lib/discord';
import { needXp } from '@/lib/publicpage';

export const dynamic = 'force-dynamic';

const safe = async (p) => { try { return (await p).rows; } catch { return []; } };
const when = (d) => (d ? new Date(d).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }) : '—');
// أول 22 بت من الـ snowflake = وقت إنشاء الحساب
const created = (id) => { try { return new Date(Number((BigInt(id) >> 22n) + 1420070400000n)); } catch { return null; } };

export default async function Profile({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'members')) redirect('/dashboard');
  await ensure();
  const id = params.id;
  const uid = /^\d{17,20}$/.test(String(searchParams?.u || '')) ? String(searchParams.u) : null;
  let body = null;
  if (uid) {
    const [m, roles, urows, warns, dms, ent, tick, ev, names] = await Promise.all([
      getMember(id, uid), getRoles(id),
      safe(q('SELECT xp, level, balance::text AS balance, last_daily FROM users WHERE guild_id=$1 AND user_id=$2', [id, uid])),
      safe(q('SELECT id, mod_id, reason, created_at FROM warnings WHERE guild_id=$1 AND user_id=$2 ORDER BY id DESC LIMIT 20', [id, uid])),
      safe(q('SELECT id, subject, status, created_at FROM staffdm_threads WHERE guild_id=$1 AND user_id=$2 ORDER BY id DESC LIMIT 5', [id, uid])),
      safe(q('SELECT t.name FROM entrance_users u JOIN entrance_tracks t ON t.id=u.track_id WHERE u.guild_id=$1 AND u.user_id=$2', [id, uid])),
      safe(q('SELECT COUNT(*)::int AS n FROM tickets WHERE guild_id=$1 AND owner_id=$2', [id, uid])),
      safe(q('SELECT kind, summary, created_at FROM event_log WHERE guild_id=$1 AND (target_id=$2 OR actor_id=$2) ORDER BY id DESC LIMIT 10', [id, uid])),
      getUsers([uid]),
    ]);
    const u = urows[0] || null;
    let rank = null;
    if (u) { const r = await safe(q('SELECT COUNT(*)::int + 1 AS r FROM users WHERE guild_id=$1 AND (level > $2 OR (level = $2 AND xp > $3))', [id, u.level, u.xp])); rank = r[0]?.r || null; }
    const roleList = Array.isArray(roles) ? roles : (roles?.data || []);
    const inServer = m?.ok && m.data?.user;
    const user = inServer ? m.data.user : names?.[uid] || null;
    const mine = inServer ? (m.data.roles || []).map((rid) => roleList.find((r) => r.id === rid)).filter(Boolean).sort((a, b) => b.position - a.position) : [];
    const modIds = [...new Set(warns.map((w) => w.mod_id).filter(Boolean))];
    const modNames = modIds.length ? await getUsers(modIds) : {};
    body = { uid, u, rank, warns, dms, ent, tickets: tick[0]?.n || 0, ev, inServer, user, mine, nick: inServer ? m.data.nick : null, joined: inServer ? m.data.joined_at : null, boost: inServer ? m.data.premium_since : null, timeout: inServer ? m.data.communication_disabled_until : null, modNames };
  }
  const name = body?.nick || body?.user?.global_name || body?.user?.username || body?.uid;
  return (
    <div>
      <h1>🪪 ملف العضو</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>كل معلومات العضو في مكان واحد: الليفل والرصيد والتحذيرات والرتب والتذاكر ورسائل الإدارة وآخر الأحداث.</p>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <div className="field"><label className="lbl">اختار عضو</label><ProfilePicker guildId={id} /></div>
      </AxCard>
      {!uid && <AxCard className="card empty">اختار عضو من فوق (بالاسم أو الـ ID).</AxCard>}
      {body && (
        <>
          <AxCard className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              {body.user && <img src={avatarOf(body.user)} alt="" width={64} height={64} style={{ borderRadius: '50%' }} />}
              <div>
                <h2 style={{ margin: 0 }}>{name}</h2>
                <div className="muted" dir="ltr" style={{ textAlign: 'start' }}>{body.user?.username ? `@${body.user.username} · ` : ''}{body.uid}</div>
                <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!body.inServer && <span className="badge">مش في السيرفر</span>}
                  {body.timeout && new Date(body.timeout) > new Date() && <span className="badge">⏳ تايم آوت لحد {when(body.timeout)}</span>}
                  {body.boost && <span className="badge">💎 بوستر</span>}
                </div>
              </div>
            </div>
            <div className="item-grid" style={{ marginTop: 14 }}>
              <div><div className="muted">دخل السيرفر</div><b>{when(body.joined)}</b></div>
              <div><div className="muted">الحساب اتعمل</div><b>{when(created(body.uid))}</b></div>
              <div><div className="muted">الليفل</div><b>{body.u ? `${body.u.level} (${body.u.xp}/${needXp(body.u.level)} XP)` : '—'}</b>{body.rank ? <span className="muted"> · ترتيبه #{body.rank}</span> : null}</div>
              <div><div className="muted">الرصيد</div><b>{body.u ? Number(body.u.balance).toLocaleString('en-US') : '—'}</b></div>
              <div><div className="muted">آخر daily</div><b>{when(body.u?.last_daily)}</b></div>
              <div><div className="muted">تذاكر فتحها</div><b>{body.tickets}</b></div>
              {body.ent[0] && <div><div className="muted">صوت الدخول</div><b>🔔 {body.ent[0].name}</b></div>}
            </div>
            <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link className="btn sm" href={`/dashboard/${id}/economy`}>💰 الاقتصاد</Link>
              <Link className="btn sm" href={`/dashboard/${id}/staffdm`}>💬 رسالة رسمية</Link>
              <Link className="btn sm" href={`/dashboard/${id}/members`}>👥 إدارة الأعضاء</Link>
            </div>
          </AxCard>

          <AxCard className="card" style={{ marginBottom: 16 }}>
            <h2>الرتب ({body.mine.length})</h2>
            {!body.mine.length ? <div className="empty">مفيش رتب.</div> : (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {body.mine.map((r) => <span key={r.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', border: '1px solid var(--border)', borderRadius: 999, fontSize: '.85rem' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: r.color ? `#${r.color.toString(16).padStart(6, '0')}` : '#8d8daa' }} />{r.name}</span>)}
              </div>
            )}
          </AxCard>

          <AxCard className="card" style={{ marginBottom: 16 }}>
            <h2>التحذيرات ({body.warns.length})</h2>
            {!body.warns.length ? <div className="empty">مفيش تحذيرات.</div> : (
              <div className="table-wrap"><AxTable>
                <thead><tr><th>السبب</th><th>بواسطة</th><th>الوقت</th></tr></thead>
                <tbody>{body.warns.map((w) => <tr key={w.id}><td>{w.reason}</td><td>{body.modNames[w.mod_id]?.username || w.mod_id || '—'}</td><td className="muted">{when(w.created_at)}</td></tr>)}</tbody>
              </AxTable></div>
            )}
          </AxCard>

          <AxCard className="card" style={{ marginBottom: 16 }}>
            <h2>رسائل الإدارة الرسمية</h2>
            {!body.dms.length ? <div className="empty">مفيش رسائل.</div> : (
              <div className="table-wrap"><AxTable>
                <thead><tr><th>الموضوع</th><th>الحالة</th><th>الوقت</th></tr></thead>
                <tbody>{body.dms.map((d) => <tr key={d.id}><td>{d.subject || `S-${d.id}`}</td><td>{d.status}</td><td className="muted">{when(d.created_at)}</td></tr>)}</tbody>
              </AxTable></div>
            )}
          </AxCard>

          <AxCard className="card">
            <h2>آخر الأحداث</h2>
            {!body.ev.length ? <div className="empty">مفيش أحداث مسجّلة.</div> : (
              <div className="table-wrap"><AxTable>
                <thead><tr><th>النوع</th><th>التفاصيل</th><th>الوقت</th></tr></thead>
                <tbody>{body.ev.map((e, i) => <tr key={i}><td>{e.kind}</td><td>{e.summary}</td><td className="muted">{when(e.created_at)}</td></tr>)}</tbody>
              </AxTable></div>
            )}
          </AxCard>
        </>
      )}
    </div>
  );
}
