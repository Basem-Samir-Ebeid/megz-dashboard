import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import { getUsers, avatarOf } from '@/lib/discord';
import { publicGuild, okId, needXp } from '@/lib/publicpage';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  params = await params; // Next 15: params is a Promise
  const g = await publicGuild(params.id);
  return { title: g ? `بروفايل عضو — ${g.name}` : 'M̷e̷G̷z̷' };
}

export default async function PublicProfile({ params }) {
  params = await params; // Next 15: params is a Promise
  const g = await publicGuild(params.id);
  if (!g || !okId(params.uid)) notFound();
  const { rows: [u] } = await q('SELECT level, xp, balance::text AS balance FROM users WHERE guild_id=$1 AND user_id=$2', [g.id, params.uid]);
  if (!u) notFound();
  const [{ rows: [rk] }, { rows: [gp] }, { rows: [gr] }, names] = await Promise.all([
    q('SELECT COUNT(*)::int + 1 AS pos FROM users WHERE guild_id=$1 AND (level > $2 OR (level = $2 AND xp > $3))', [g.id, u.level, u.xp]),
    q('SELECT points FROM game_points WHERE guild_id=$1 AND user_id=$2', [g.id, params.uid]),
    q('SELECT COUNT(*)::int + 1 AS pos FROM game_points WHERE guild_id=$1 AND points > COALESCE((SELECT points FROM game_points WHERE guild_id=$1 AND user_id=$2), 0)', [g.id, params.uid]),
    getUsers([params.uid]),
  ]);
  const user = names[params.uid];
  const need = needXp(u.level), pct = Math.min(100, Math.round((u.xp / need) * 100));
  const stat = (label, val) => <div className="card" style={{ textAlign: 'center' }}><div className="muted" style={{ fontSize: '.85rem' }}>{label}</div><div style={{ fontSize: '1.5rem', fontWeight: 900 }}>{val}</div></div>;
  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: '24px 14px' }}>
      <Link href={`/lb/${g.id}`} className="muted">← المتصدرين في {g.name}</Link>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '12px 0' }}>
        <img src={avatarOf(user)} alt="" style={{ width: 84, height: 84, borderRadius: '50%' }} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.4rem' }}>{user?.username || params.uid}</h1>
          <div className="muted">المركز #{rk.pos} في المستويات</div>
          <div style={{ marginTop: 10, height: 10, borderRadius: 6, background: 'rgba(127,127,127,.25)', overflow: 'hidden' }}><div style={{ width: `${pct}%`, height: '100%', background: 'var(--primary, #7c5cff)' }} /></div>
          <div className="muted" style={{ fontSize: '.8rem', marginTop: 4 }}>{fmt(u.xp)} / {fmt(need)} XP للفل القادم</div>
        </div>
      </div>
      <div className="grid g2">
        {stat('المستوى', u.level)}
        {stat('الاقتصاد', fmt(u.balance))}
        {stat('نقاط الألعاب', fmt(gp?.points || 0))}
        {stat('مركز الألعاب', (gp?.points || 0) > 0 ? `#${gr.pos}` : '-')}
      </div>
    </div>
  );
}
