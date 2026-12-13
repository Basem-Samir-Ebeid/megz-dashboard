import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q, ensure } from '@/lib/db';
import { getUsers, avatarOf } from '@/lib/discord';
import { needXp, okId } from '@/lib/publicpage';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';

// صفحة بروفايل عضو عامة قابلة للمشاركة: /profile/<guildId>/<userId>
// (مستقلة عن صفحة /lb الداخلية، وبتشتغل لأي سيرفر البوت فيه وعضو له نشاط)
export async function generateMetadata({ params }) {
  params = await params;
  const { guildId, userId } = params;
  let title = 'بروفايل عضو — M̷e̷G̷z̷';
  let description = 'بروفايل عضو في سيرفر على M̷e̷G̷z̷: المستوى والخبرة والرصيد والمركز.';
  try {
    await ensure();
    const { rows: [g] } = await q('SELECT name FROM bot_guilds WHERE guild_id=$1', [guildId]);
    const names = await getUsers([userId]).catch(() => ({}));
    const uname = names[userId]?.username;
    if (g) {
      title = `${uname || 'عضو'} في ${g.name} — M̷e̷G̷z̷`;
      description = `بروفايل ${uname || 'عضو'} في سيرفر ${g.name}: المستوى والخبرة والرصيد ومركزه بين الأعضاء.`;
    }
  } catch { /* ميتا افتراضية */ }
  return {
    title,
    description,
    openGraph: { title, description, type: 'profile' },
    twitter: { card: 'summary', title, description },
  };
}

export default async function MemberProfile({ params }) {
  const { guildId, userId } = params;
  if (!okId(guildId) || !okId(userId)) notFound();
  await ensure();
  const { rows: [g] } = await q('SELECT name, icon, first_seen FROM bot_guilds WHERE guild_id=$1', [guildId]);
  if (!g) notFound();
  const { rows: [u] } = await q(
    'SELECT level, xp, vlevel, vxp, balance::text AS balance FROM users WHERE guild_id=$1 AND user_id=$2', [guildId, userId]);
  if (!u) notFound();
  const [{ rows: [rk] }, { rows: [du] }, names] = await Promise.all([
    q('SELECT COUNT(*)::int + 1 AS pos, (SELECT COUNT(*)::int FROM users WHERE guild_id=$1) AS total FROM users WHERE guild_id=$1 AND (level > $2 OR (level = $2 AND xp > $3))', [guildId, u.level, u.xp]),
    q('SELECT first_seen FROM dashboard_users WHERE user_id=$1', [userId]).catch(() => ({ rows: [] })),
    getUsers([userId]).catch(() => ({})),
  ]);
  const user = names[userId];
  const need = needXp(u.level), pct = Math.min(100, Math.round((u.xp / need) * 100));
  const firstSeen = du?.first_seen || g.first_seen;
  const stat = (label, val) => (
    <div className="card" style={{ textAlign: 'center' }}>
      <div className="muted" style={{ fontSize: '.85rem' }}>{label}</div>
      <div style={{ fontSize: '1.5rem', fontWeight: 900 }}>{val}</div>
    </div>
  );
  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: '24px 14px' }}>
      <Link href={`/lb/${guildId}`} className="muted">← المتصدرين في {g.name}</Link>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '12px 0' }}>
        <img src={avatarOf(user)} alt="" style={{ width: 84, height: 84, borderRadius: '50%' }} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.4rem' }}>{user?.username || userId}</h1>
          <div className="muted">المركز #{rk.pos} من {rk.total} في مستويات {g.name}</div>
          <div style={{ marginTop: 10, height: 10, borderRadius: 6, background: 'rgba(127,127,127,.25)', overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--primary, #7c5cff)' }} />
          </div>
          <div className="muted" style={{ fontSize: '.8rem', marginTop: 4 }}>{fmt(u.xp)} / {fmt(need)} XP للفل القادم</div>
        </div>
      </div>
      <div className="grid g2">
        {stat('المستوى', u.level)}
        {stat('الرصيد', fmt(u.balance))}
        {stat('مستوى الصوت', u.vlevel || 0)}
        {firstSeen && stat('أول ظهور', new Date(firstSeen).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }))}
      </div>
      <div className="hint" style={{ textAlign: 'center', marginTop: 12 }}>صفحة عامة من بوت M̷e̷G̷z̷ — شارك الرابط في أي مكان</div>
    </div>
  );
}
