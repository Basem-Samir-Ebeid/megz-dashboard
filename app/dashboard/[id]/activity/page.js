import { AxTable } from '../../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { ago } from '@/lib/format';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export default async function Activity({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'activity')) redirect('/dashboard');
  await ensure();
  const { rows } = await q('SELECT * FROM audit_log WHERE guild_id=$1 ORDER BY id DESC LIMIT 100', [params.id]);
  return (
    <div>
      <h1>📜 سجل نشاط لوحة التحكم</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>مين غيّر إيه ومتى.</p>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 14 }}>
        <a className="btn sm ghost" href={`/api/guilds/${params.id}/export?type=activity`} download>⬇️ تصدير السجل (CSV)</a>
      </div>
      <AxCard className="card">
        {!rows.length ? <div className="empty">مفيش نشاط لسه.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>المستخدم</th><th>الخدمة</th><th>الإجراء</th><th>الوقت</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{r.user_name || r.user_id || '—'}</td><td>{SVC[r.service] ? `${SVC[r.service].icon} ${SVC[r.service].title}` : r.service || '—'}</td><td>{r.action}</td><td className="muted">{ago(r.created_at)}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </div>
  );
}
