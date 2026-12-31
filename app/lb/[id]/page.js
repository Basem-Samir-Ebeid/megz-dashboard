import { AxTable } from '../../../components/AstryxFields';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import { getUsers, avatarOf, iconUrl } from '@/lib/discord';
import { publicGuild } from '@/lib/publicpage';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  params = await params; // Next 15: params is a Promise
  const g = await publicGuild(params.id);
  return { title: g ? `المتصدرين — ${g.name}` : 'M̷e̷G̷z̷', description: g ? `قائمة المتصدرين في ${g.name}` : '' };
}
const TABS = [['level', '⭐ المستويات'], ['games', '🎮 الألعاب'], ['money', '💰 الاقتصاد']];
const PERIODS = [['all', 'الكل'], ['week', 'الأسبوع ده'], ['month', 'الشهر ده']];
const TRACKS = [['text', '✍️ كتابي'], ['voice', '🎙️ صوتي']];

export default async function PublicBoard({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  const g = await publicGuild(params.id);
  if (!g) notFound();
  const by = TABS.some(([k]) => k === searchParams?.by) ? searchParams.by : 'level';
  const period = PERIODS.some(([k]) => k === searchParams?.period) ? searchParams.period : 'all';
  const track = TRACKS.some(([k]) => k === searchParams?.track) ? searchParams.track : 'text';
  let rows;
  if (by === 'level' && period !== 'all') {
    // أسبوع/شهر من xp_events (نفس مصدر /leaderboard) — الجدول ممكن ميكونش اتعمل لسه لو البوت مشتغلش بالمستويات
    try {
      rows = (await q(`SELECT user_id, SUM(amount)::int AS gained FROM xp_events
        WHERE guild_id=$1 AND track=$2 AND kind <> 'admin' AND amount > 0 AND created_at >= date_trunc($3, NOW())
        GROUP BY user_id ORDER BY gained DESC LIMIT 50`, [g.id, track, period])).rows;
    } catch { rows = []; }
  } else if (by === 'level' && track === 'voice') {
    rows = (await q('SELECT user_id, vlevel AS level, vxp AS xp FROM users WHERE guild_id=$1 AND (vlevel>0 OR vxp>0) ORDER BY vlevel DESC, vxp DESC LIMIT 50', [g.id])).rows;
  } else {
    rows = (by === 'level'
      ? await q('SELECT user_id, level, xp FROM users WHERE guild_id=$1 AND (level>0 OR xp>0) ORDER BY level DESC, xp DESC LIMIT 50', [g.id])
      : by === 'games'
        ? await q('SELECT user_id, points FROM game_points WHERE guild_id=$1 AND points>0 ORDER BY points DESC LIMIT 50', [g.id])
        : await q('SELECT user_id, balance::text AS balance FROM users WHERE guild_id=$1 AND balance>0 ORDER BY balance DESC LIMIT 50', [g.id])).rows;
  }
  const names = await getUsers(rows.map((r) => r.user_id));
  const medal = (n) => ['🥇', '🥈', '🥉'][n] || n + 1;
  const icon = iconUrl(g.id, g.icon, 128);
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '24px 14px' }}>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        {icon && <img src={icon} alt="" style={{ width: 56, height: 56, borderRadius: 16 }} />}
        <div><h1 style={{ fontSize: '1.4rem' }}>{g.name}</h1><div className="muted">قائمة المتصدرين</div></div>
      </div>
      <div className="tp-tabs" style={{ marginBottom: 12 }}>
        {TABS.map(([k, l]) => <Link key={k} href={`/lb/${g.slug || g.id}?by=${k}`} className={`tp-tab ${by === k ? 'on' : ''}`}>{l}</Link>)}
      </div>
      {by === 'level' && (
        <div className="tp-tabs" style={{ marginBottom: 12 }}>
          {PERIODS.map(([k, l]) => <Link key={k} href={`/lb/${g.slug || g.id}?by=level&period=${k}&track=${track}`} className={`tp-tab ${period === k ? 'on' : ''}`}>{l}</Link>)}
          {TRACKS.map(([k, l]) => <Link key={k} href={`/lb/${g.slug || g.id}?by=level&period=${period}&track=${k}`} className={`tp-tab ${track === k ? 'on' : ''}`}>{l}</Link>)}
        </div>
      )}
      <div className="card">
        {!rows.length ? <div className="empty">لسه مفيش نشاط.</div> : (
          <div className="table-wrap"><AxTable><tbody>
            {rows.map((r, n) => (
              <tr key={r.user_id}>
                <td className="rank">{medal(n)}</td>
                <td><Link href={`/lb/${g.slug || g.id}/${r.user_id}`} className="ucell"><img src={avatarOf(names[r.user_id])} alt="" /><span>{names[r.user_id]?.username || r.user_id}</span></Link></td>
                <td>{by === 'level' && period !== 'all' ? <><b>{fmt(r.gained)}</b> XP</> : by === 'level' ? <>لفل <b>{r.level}</b></> : by === 'games' ? <b>{fmt(r.points)} نقطة</b> : <b>{fmt(r.balance)}</b>}</td>
                {by === 'level' && period === 'all' && <td className="muted">{fmt(r.xp)} XP</td>}
                <td><Link href={`/profile/${g.id}/${r.user_id}`} className="muted">الملف ↗</Link></td>
              </tr>
            ))}
          </tbody></AxTable></div>
        )}
      </div>
      <div className="hint" style={{ textAlign: 'center', marginTop: 12 }}>صفحة عامة من بوت M̷e̷G̷z̷</div>
    </div>
  );
}
