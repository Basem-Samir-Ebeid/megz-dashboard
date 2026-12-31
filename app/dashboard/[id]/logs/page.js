import { AxSelect, AxTable, AxTextInput } from '../../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getUsers } from '@/lib/discord';
import { ago } from '@/lib/format';
import { LOG_GROUPS } from '@/lib/schema';

export const dynamic = 'force-dynamic';

const KINDS = Object.fromEntries(LOG_GROUPS.flatMap(([, evs]) => evs));

export default async function Logs({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'logs')) redirect('/dashboard');
  await ensure();
  const kind = KINDS[searchParams.kind] ? searchParams.kind : null;
  const term = String(searchParams.q || '').slice(0, 60);
  const { rows } = await q(
    `SELECT * FROM event_log WHERE guild_id=$1 AND ($2::text IS NULL OR kind=$2) AND ($3::text = '' OR summary ILIKE $4)
     ORDER BY id DESC LIMIT 150`, [params.id, kind, term, `%${term}%`]);
  const names = await getUsers(rows.slice(0, 40).flatMap((r) => [r.actor_id, r.target_id]));
  const who = (id) => (id ? names[id]?.username || id : '—');

  return (
    <div>
      <h1>🧾 سجل الأحداث</h1>
      <p className="muted" style={{ margin: '4px 0 16px' }}>آخر 30 يوم من الأحداث المسجّلة (الأحداث المفعّلة في «السجلات»).</p>
      <form method="get" className="card item-actions" style={{ justifyContent: 'flex-start', marginBottom: 16, marginTop: 0 }}>
        <AxTextInput type="text" name="q" defaultValue={term} placeholder="🔎 بحث في التفاصيل…" style={{ maxWidth: 280 }} />
        <AxSelect name="kind" defaultValue={kind || ''} style={{ width: 'auto', minWidth: 180 }}>
          <option value="">كل الأنواع</option>
          {LOG_GROUPS.map(([t, evs]) => <optgroup key={t} label={t}>{evs.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</optgroup>)}
        </AxSelect>
        <button className="btn primary sm" type="submit">تطبيق</button>
      </form>
      <AxCard className="card">
        {!rows.length ? <div className="empty">مفيش أحداث مسجّلة.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>النوع</th><th>المنفّذ</th><th>الهدف</th><th>التفاصيل</th><th>الوقت</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td><span className="badge">{KINDS[r.kind] || r.kind}</span></td><td>{who(r.actor_id)}</td><td>{who(r.target_id)}</td><td>{r.summary}</td><td className="muted">{ago(r.created_at)}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </div>
  );
}
