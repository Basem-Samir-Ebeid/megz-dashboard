import { AxTable } from '../../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import Bars from '@/components/Bars';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getChannels, getUsers, avatarOf } from '@/lib/discord';
import Link from 'next/link';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';

const lastDays = (DAYS) => Array.from({ length: DAYS }, (_, i) => new Date(Date.now() - (DAYS - 1 - i) * 864e5).toISOString().slice(0, 10));

export default async function StatsPage({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  const DAYS = [7, 30, 90].includes(Number(searchParams?.range)) ? Number(searchParams.range) : 30;
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'stats')) redirect('/dashboard');
  await ensure();
  const id = params.id;
  const [daily, topCh, topUsers, bg, chans, cmdDaily, cmdTop] = await Promise.all([
    q(`SELECT to_char(day,'YYYY-MM-DD') AS d, messages, joins, leaves, voice_minutes FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - ${DAYS * 2 - 1}`, [id]),
    q(`SELECT channel_id, SUM(messages)::int AS m FROM channel_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - ${DAYS - 1} GROUP BY channel_id ORDER BY m DESC LIMIT 8`, [id]),
    q('SELECT user_id, level, xp, vlevel FROM users WHERE guild_id=$1 ORDER BY level DESC, xp DESC LIMIT 6', [id]),
    q('SELECT member_count FROM bot_guilds WHERE guild_id=$1', [id]),
    getChannels(id),
    q(`SELECT to_char(day,'YYYY-MM-DD') AS d, SUM(uses)::int AS n FROM command_usage WHERE guild_id=$1 AND day >= CURRENT_DATE - ${DAYS - 1} GROUP BY day`, [id]),
    q(`SELECT command, SUM(uses)::int AS n FROM command_usage WHERE guild_id=$1 AND day >= CURRENT_DATE - ${DAYS - 1} GROUP BY command ORDER BY n DESC LIMIT 10`, [id]),
  ]);
  const map = Object.fromEntries(daily.rows.map((r) => [r.d, r]));
  const days = lastDays(DAYS);
  const prevDays = Array.from({ length: DAYS }, (_, i) => new Date(Date.now() - (2 * DAYS - 1 - i) * 864e5).toISOString().slice(0, 10));
  const prevSum = (k) => prevDays.reduce((a, d) => a + Number(map[d]?.[k] || 0), 0);
  const delta = (k) => { const c = sum(k), p0 = prevSum(k); if (!p0) return c ? 'جديد' : '—'; const x = Math.round(((c - p0) / p0) * 100); return `${x > 0 ? '▲' : x < 0 ? '▼' : ''} ${Math.abs(x)}% عن الفترة اللي قبلها`; };
  const wd = [0, 0, 0, 0, 0, 0, 0]; days.forEach((d) => { wd[new Date(d + 'T12:00:00Z').getUTCDay()] += Number(map[d]?.messages || 0); });
  const WD = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  const best = wd.indexOf(Math.max(...wd));
  const csv = 'data:text/csv;charset=utf-8,' + encodeURIComponent('date,messages,joins,leaves,voice_minutes\n' + days.map((d) => [d, map[d]?.messages || 0, map[d]?.joins || 0, map[d]?.leaves || 0, map[d]?.voice_minutes || 0].join(',')).join('\n'));
  const series = (k) => days.map((d) => ({ label: d, value: Number(map[d]?.[k] || 0) }));
  const sum = (k, n = DAYS) => series(k).slice(-n).reduce((a, b) => a + b.value, 0);
  const names = await getUsers(topUsers.rows.map((r) => r.user_id));
  const chName = (cid) => (chans || []).find((c) => c.id === cid)?.name || cid;
  const cmdMap = Object.fromEntries(cmdDaily.rows.map((r) => [r.d, r.n]));
  const cmdSeries = days.map((d) => ({ label: d, value: Number(cmdMap[d] || 0) }));
  const cmdTotal = cmdSeries.reduce((a, b) => a + b.value, 0);
  const maxCmd = Math.max(1, ...cmdTop.rows.map((r) => r.n));
  const maxCh = Math.max(1, ...topCh.rows.map((r) => r.m));

  const cards = [
    ['👥 الأعضاء الآن', fmt(bg.rows[0]?.member_count)],
    [`💬 رسائل (${DAYS} يوم)`, fmt(sum('messages')), delta('messages')],
    ['📊 متوسط الرسائل يوميًا', fmt(Math.round(sum('messages') / DAYS)), wd[best] ? `أنشط يوم: ${WD[best]}` : ''],
    [`📥 دخول (${DAYS} يوم)`, fmt(sum('joins')), delta('joins')],
    [`📤 خروج (${DAYS} يوم)`, fmt(sum('leaves')), delta('leaves')],
    ['📈 صافي النمو', `${sum('joins') - sum('leaves') > 0 ? '+' : ''}${fmt(sum('joins') - sum('leaves'))}`, `خلال ${DAYS} يوم`],
    [`🎙️ ساعات صوت (${DAYS} يوم)`, fmt(Math.round(sum('voice_minutes') / 60)), delta('voice_minutes')],
  ];
  return (
    <div>
      <h1>📈 الإحصائيات</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>نشاط السيرفر (بتبدأ تتجمع من أول تشغيل للنسخة الجديدة).</p>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 14 }}>
        {[7, 30, 90].map((n) => <Link key={n} href={`?range=${n}`} className={`btn sm ${DAYS === n ? 'primary' : 'ghost'}`}>{n} يوم</Link>)}
        <a className="btn sm ghost" href={csv} download={`stats-${id}-${DAYS}d.csv`}>⬇️ تصدير CSV</a>
      </div>
      <div className="grid g3">{cards.map(([l, v, sub]) => <AxCard key={l} className="card stat"><div className="label">{l}</div><div className="value">{v}</div>{sub ? <div className="sub">{sub}</div> : null}</AxCard>)}</div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <AxCard className="card"><h2>💬 الرسائل يوميًا</h2><Bars data={series('messages')} /></AxCard>
        <AxCard className="card"><h2>🎙️ دقائق الصوت يوميًا</h2><Bars data={series('voice_minutes')} color="var(--accent2)" /></AxCard>
        <AxCard className="card"><h2>📥 الداخلين يوميًا</h2><Bars data={series('joins')} color="var(--green)" /></AxCard>
        <AxCard className="card"><h2>📤 الخارجين يوميًا</h2><Bars data={series('leaves')} color="var(--red)" /></AxCard>
        <AxCard className="card"><h2>📅 الرسائل حسب يوم الأسبوع</h2>{wd.map((v, i) => <div key={i} className="hbar"><span>{WD[i]}</span><div className="hbar-t"><div style={{ width: `${(v / Math.max(1, ...wd)) * 100}%` }} /></div><b>{fmt(v)}</b></div>)}</AxCard>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <AxCard className="card"><h2>⌨️ استخدام الأوامر يوميًا</h2>{!cmdTotal ? <div className="empty">لسه مفيش بيانات (بتبدأ تتسجل بعد تشغيل ملف إحصائيات الأوامر في البوت).</div> : <><div className="muted" style={{ marginBottom: 6 }}>إجمالي {DAYS} يوم: <b>{fmt(cmdTotal)}</b> استخدام</div><Bars data={cmdSeries} color="var(--accent2)" /></>}</AxCard>
        <AxCard className="card">
          <h2>🏅 أكتر الأوامر استخدامًا</h2>
          {!cmdTop.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : cmdTop.rows.map((r) => (
            <div key={r.command} className="hbar"><span>/{r.command}</span><div className="hbar-t"><div style={{ width: `${(r.n / maxCmd) * 100}%` }} /></div><b>{fmt(r.n)}</b></div>
          ))}
        </AxCard>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <AxCard className="card">
          <h2>🔥 أنشط الرومات</h2>
          {!topCh.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : topCh.rows.map((r) => (
            <div key={r.channel_id} className="hbar"><span># {chName(r.channel_id)}</span><div className="hbar-t"><div style={{ width: `${(r.m / maxCh) * 100}%` }} /></div><b>{fmt(r.m)}</b></div>
          ))}
        </AxCard>
        <AxCard className="card">
          <h2>🏆 أنشط الأعضاء</h2>
          {!topUsers.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : (
            <div className="table-wrap"><AxTable><tbody>
              {topUsers.rows.map((r, n) => (
                <tr key={r.user_id}><td className="rank">{['🥇', '🥈', '🥉'][n] || n + 1}</td>
                  <td><div className="ucell"><img src={avatarOf(names[r.user_id])} alt="" /><span>{names[r.user_id]?.username || r.user_id}</span></div></td>
                  <td>لفل <b>{r.level}</b></td><td className="muted">🎙️ {r.vlevel || 0}</td></tr>
              ))}
            </tbody></AxTable></div>
          )}
        </AxCard>
      </div>
    </div>
  );
}
