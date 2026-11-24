import { redirect } from 'next/navigation';
import Bars from '@/components/Bars';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getChannels, getUsers, avatarOf } from '@/lib/discord';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';

const DAYS = 30;
const lastDays = () => Array.from({ length: DAYS }, (_, i) => new Date(Date.now() - (DAYS - 1 - i) * 864e5).toISOString().slice(0, 10));

export default async function StatsPage({ params }) {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!s.guilds.some((g) => g.id === params.id)) redirect('/dashboard');
  await ensure();
  const id = params.id;
  const [daily, topCh, topUsers, bg, chans] = await Promise.all([
    q(`SELECT to_char(day,'YYYY-MM-DD') AS d, messages, joins, leaves, voice_minutes FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - ${DAYS - 1}`, [id]),
    q(`SELECT channel_id, SUM(messages)::int AS m FROM channel_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - ${DAYS - 1} GROUP BY channel_id ORDER BY m DESC LIMIT 8`, [id]),
    q('SELECT user_id, level, xp, vlevel FROM users WHERE guild_id=$1 ORDER BY level DESC, xp DESC LIMIT 6', [id]),
    q('SELECT member_count FROM bot_guilds WHERE guild_id=$1', [id]),
    getChannels(id),
  ]);
  const map = Object.fromEntries(daily.rows.map((r) => [r.d, r]));
  const days = lastDays();
  const series = (k) => days.map((d) => ({ label: d, value: Number(map[d]?.[k] || 0) }));
  const sum = (k, n = DAYS) => series(k).slice(-n).reduce((a, b) => a + b.value, 0);
  const names = await getUsers(topUsers.rows.map((r) => r.user_id));
  const chName = (cid) => (chans || []).find((c) => c.id === cid)?.name || cid;
  const maxCh = Math.max(1, ...topCh.rows.map((r) => r.m));

  const cards = [
    ['👥 الأعضاء الآن', fmt(bg.rows[0]?.member_count)],
    ['💬 رسائل (7 أيام)', fmt(sum('messages', 7))],
    ['💬 رسائل (30 يوم)', fmt(sum('messages'))],
    ['📥 دخول (30 يوم)', fmt(sum('joins'))],
    ['📤 خروج (30 يوم)', fmt(sum('leaves'))],
    ['🎙️ ساعات صوت (30 يوم)', fmt(Math.round(sum('voice_minutes') / 60))],
  ];
  return (
    <div>
      <h1>📈 الإحصائيات</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>نشاط السيرفر آخر 30 يوم (بتبدأ تتجمع من أول تشغيل للنسخة الجديدة).</p>
      <div className="grid g3">{cards.map(([l, v]) => <div key={l} className="card stat"><div className="label">{l}</div><div className="value">{v}</div></div>)}</div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card"><h2>💬 الرسائل يوميًا</h2><Bars data={series('messages')} /></div>
        <div className="card"><h2>🎙️ دقائق الصوت يوميًا</h2><Bars data={series('voice_minutes')} color="var(--accent2)" /></div>
        <div className="card"><h2>📥 الداخلين يوميًا</h2><Bars data={series('joins')} color="var(--green)" /></div>
        <div className="card"><h2>📤 الخارجين يوميًا</h2><Bars data={series('leaves')} color="var(--red)" /></div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>🔥 أنشط الرومات</h2>
          {!topCh.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : topCh.rows.map((r) => (
            <div key={r.channel_id} className="hbar"><span># {chName(r.channel_id)}</span><div className="hbar-t"><div style={{ width: `${(r.m / maxCh) * 100}%` }} /></div><b>{fmt(r.m)}</b></div>
          ))}
        </div>
        <div className="card">
          <h2>🏆 أنشط الأعضاء</h2>
          {!topUsers.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : (
            <div className="table-wrap"><table><tbody>
              {topUsers.rows.map((r, n) => (
                <tr key={r.user_id}><td className="rank">{['🥇', '🥈', '🥉'][n] || n + 1}</td>
                  <td><div className="ucell"><img src={avatarOf(names[r.user_id])} alt="" /><span>{names[r.user_id]?.username || r.user_id}</span></div></td>
                  <td>لفل <b>{r.level}</b></td><td className="muted">🎙️ {r.vlevel || 0}</td></tr>
              ))}
            </tbody></table></div>
          )}
        </div>
      </div>
    </div>
  );
}
