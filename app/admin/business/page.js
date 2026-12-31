import { AxTable } from '../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';
import { SVC } from '@/lib/schema';
import AdminLogin from '@/components/AdminLogin';
import { fmt } from '@/lib/format';
import { trialFunnel } from '@/lib/adminExtra';

export const dynamic = 'force-dynamic';

// صفحة «الأعمال»: نظرة تشغيلية سريعة على الاشتراكات والإيرادات والنمو — قراءة بس.
export default async function Business() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!isOwner(s.user.id)) {
    return <main className="container"><AxCard className="card empty">🔒 الصفحة دي لمالك البوت بس.</AxCard></main>;
  }
  if (!(await gateOk(s.id))) {
    return <main className="container"><AdminLogin /></main>;
  }
  await ensure();
  const cairoMonth = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7);
  const nowM = cairoMonth(new Date());
  const prevM = cairoMonth(new Date(Date.now() - 32 * 864e5));
  const [byPlan, revenue, expiring, newGuilds, topServices, freeCount, totalGuilds] = await Promise.all([
    q(`SELECT p.name, COUNT(*)::int AS n FROM subscriptions s JOIN plans p ON p.id = s.plan_id
       WHERE s.expires_at > NOW() GROUP BY p.name ORDER BY n DESC`),
    q(`SELECT to_char(decided_at AT TIME ZONE 'Africa/Cairo','YYYY-MM') AS m,
              COALESCE(SUM(amount_num),0)::float AS total, COUNT(*)::int AS n
       FROM payment_requests WHERE status='approved' AND decided_at IS NOT NULL GROUP BY 1`),
    q(`SELECT s.guild_id, g.name AS guild_name, p.name AS plan_name, s.expires_at
       FROM subscriptions s LEFT JOIN plans p ON p.id = s.plan_id LEFT JOIN bot_guilds g ON g.guild_id = s.guild_id
       WHERE s.expires_at > NOW() AND s.expires_at <= NOW() + INTERVAL '7 days' ORDER BY s.expires_at`),
    q(`SELECT COUNT(*)::int AS n FROM bot_guilds
       WHERE first_seen >= date_trunc('month', NOW() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo'`),
    q(`SELECT service, COUNT(DISTINCT guild_id)::int AS n FROM (
         SELECT service, guild_id FROM service_state WHERE enabled = TRUE
         UNION
         SELECT service, guild_id FROM service_config
       ) x GROUP BY service ORDER BY n DESC LIMIT 10`),
    q(`SELECT COUNT(*)::int AS n FROM bot_guilds g
       WHERE NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.guild_id = g.guild_id AND s.expires_at > NOW())`),
    q('SELECT COUNT(*)::int AS n FROM bot_guilds'),
  ]);
  const revMap = Object.fromEntries(revenue.rows.map((r) => [r.m, r]));
  const revNow = revMap[nowM] || { total: 0, n: 0 };
  const revPrev = revMap[prevM] || { total: 0, n: 0 };
  const activeTotal = byPlan.rows.reduce((a, r) => a + r.n, 0);
  const funnel = await trialFunnel();

  return (
    <main className="container">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0 }}>📊 الأعمال</h1>
        <Link href="/admin" className="btn ghost sm">→ لوحة المالك</Link>
        <Link href="/admin/testimonials" className="btn ghost sm">⭐ آراء المستخدمين</Link>
      </div>

      <div className="grid g3">
        <AxCard className="card stat"><div className="label">✅ اشتراكات نشطة</div><div className="value">{fmt(activeTotal)}</div>
          <div className="sub">{byPlan.rows.map((r) => `${r.name}: ${fmt(r.n)}`).join(' · ') || '—'}</div></AxCard>
        <AxCard className="card stat"><div className="label">💰 إيراد الشهر ده</div><div className="value">{fmt(Math.round(revNow.total))} جنيه</div>
          <div className="sub">{fmt(revNow.n)} عملية · الشهر اللي فات: {fmt(Math.round(revPrev.total))} جنيه ({fmt(revPrev.n)} عملية)</div></AxCard>
        <AxCard className="card stat"><div className="label">🆕 سيرفرات جديدة الشهر ده</div><div className="value">{fmt(newGuilds.rows[0].n)}</div>
          <div className="sub">إجمالي السيرفرات: {fmt(totalGuilds.rows[0].n)}</div></AxCard>
        <AxCard className="card stat"><div className="label">🆓 سيرفرات على الخطة المجانية</div><div className="value">{fmt(freeCount.rows[0].n)}</div>
          <div className="sub">من غير اشتراك نشط حاليًا</div></AxCard>
      </div>

      {funnel && (
        <AxCard className="card" style={{ marginTop: 16 }}>
          <h2 style={{ marginTop: 0 }}>🎯 قمع التجريبي ← المدفوع</h2>
          <div className="grid g3">
            <AxCard className="card stat"><div className="label">أكواد تجريبية</div><div className="value">{fmt(funnel.trialCodes)}</div><div className="sub">اتفعّل منها {fmt(funnel.trialUsed)}</div></AxCard>
            <AxCard className="card stat"><div className="label">سيرفرات جرّبت</div><div className="value">{fmt(funnel.trialGuilds)}</div><div className="sub">سيرفرات فريدة استخدمت تجريبي</div></AxCard>
            <AxCard className="card stat"><div className="label">اتحوّلوا لمدفوع</div><div className="value">{fmt(funnel.converted)}</div><div className="sub">نسبة التحويل {funnel.rate}%</div></AxCard>
          </div>
          <div style={{ height: 10, borderRadius: 5, background: 'var(--card2, rgba(127,127,127,.15))', marginTop: 12 }}>
            <div style={{ height: '100%', borderRadius: 5, background: 'var(--accent)', width: `${Math.min(100, funnel.rate)}%` }} />
          </div>
        </AxCard>
      )}

      <div className="grid g2" style={{ marginTop: 16 }}>
        <AxCard className="card">
          <h2 style={{ marginTop: 0 }}>⏰ اشتراكات بتنتهي خلال 7 أيام</h2>
          {!expiring.rows.length ? <div className="empty">مفيش اشتراكات بتنتهي قريب 🎉</div> : (
            <div className="table-wrap"><AxTable><tbody>
              {expiring.rows.map((r) => (
                <tr key={r.guild_id}>
                  <td>{r.guild_name || r.guild_id}</td>
                  <td>{r.plan_name || '—'}</td>
                  <td className="muted">{new Date(r.expires_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', timeZone: 'Africa/Cairo' })}</td>
                  <td><span className="badge">باقي {Math.max(0, Math.ceil((new Date(r.expires_at) - Date.now()) / 864e5))} يوم</span></td>
                </tr>
              ))}
            </tbody></AxTable></div>
          )}
        </AxCard>
        <AxCard className="card">
          <h2 style={{ marginTop: 0 }}>🏆 أكتر 10 خدمات تفعيلًا</h2>
          {!topServices.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : (
            <div className="table-wrap"><AxTable><tbody>
              {topServices.rows.map((r) => (
                <tr key={r.service}>
                  <td>{SVC[r.service]?.icon || '🧩'} {SVC[r.service]?.title || r.service}</td>
                  <td><b>{fmt(r.n)}</b> <span className="muted">سيرفر</span></td>
                </tr>
              ))}
            </tbody></AxTable></div>
          )}
          <p className="muted" style={{ fontSize: '.8rem', marginBottom: 0 }}>بتتحسب من السيرفرات اللي فعّلت الخدمة من مفتاح التفعيل أو حفظت إعداداتها.</p>
        </AxCard>
      </div>
    </main>
  );
}
