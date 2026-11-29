import Link from 'next/link';
import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { iconUrl } from '@/lib/discord';
import { isOwner } from '@/lib/platform';

export const dynamic = 'force-dynamic';

// اشتراكاتي: كل سيرفراتك اللي عليها اشتراك، مع تاريخ الانتهاء وزر تجديد (بيفتح نفس صفحة الدفع بـ InstaPay).
export default async function MySubscriptions() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  await ensure();
  const mine = s.guilds.filter((g) => !g.staff);
  const ids = mine.map((g) => g.id);
  const [{ rows: subs }, { rows: pend }] = await Promise.all([
    q(`SELECT s.guild_id, s.expires_at, s.plan_id, p.name, p.price, p.duration_days FROM subscriptions s LEFT JOIN plans p ON p.id=s.plan_id WHERE s.guild_id = ANY($1::text[]) ORDER BY s.expires_at`, [ids]),
    q("SELECT guild_id FROM payment_requests WHERE status='pending' AND guild_id = ANY($1::text[])", [ids]),
  ]);
  const pending = new Set(pend.map((r) => r.guild_id));
  const byId = new Map(mine.map((g) => [g.id, g]));
  const now = Date.now();
  const rows = subs.map((r) => {
    const g = byId.get(r.guild_id);
    const left = Math.ceil((new Date(r.expires_at) - now) / 864e5);
    const total = r.duration_days || 30;
    const state = left <= 0 ? 'expired' : left <= 7 ? 'soon' : 'active';
    return { ...r, g, left, state, pct: left <= 0 ? 0 : Math.min(100, Math.round((left / total) * 100)) };
  }).filter((r) => r.g);
  const active = rows.filter((r) => r.state !== 'expired').length;

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <h1>👑 اشتراكاتي</h1>
        <p className="muted" style={{ margin: '4px 0 22px' }}>كل سيرفراتك اللي عليها اشتراك. التجديد بيفتح صفحة الدفع بـ InstaPay بنفس الخطة.</p>
        {!rows.length ? (
          <div className="card empty">
            <p>مفيش اشتراكات على سيرفراتك لسه.</p>
            <Link href="/dashboard" className="btn primary sm" style={{ marginTop: 12 }}>اختار سيرفر واشترك</Link>
          </div>
        ) : (
          <>
            <p className="muted" style={{ marginBottom: 12 }}>{active} فعّال من {rows.length}</p>
            <div className="grid g2">
              {rows.map((r) => {
                const icon = iconUrl(r.g.id, r.g.icon, 96);
                const href = `/dashboard/${r.g.id}/subscription?renew=${r.plan_id || ''}#pay`;
                return (
                  <div key={r.guild_id} className={`card mysub ${r.state}`}>
                    <div className="mysub-head">
                      {icon ? <img src={icon} alt="" /> : <div className="ph">{r.g.name[0]}</div>}
                      <div className="info">
                        <b>{r.g.name}</b>
                        <span className="muted">خطة {r.name || '—'}</span>
                      </div>
                      <span className={`badge ${r.state === 'active' ? 'green' : r.state === 'soon' ? 'amber' : 'red'}`}>{r.state === 'active' ? 'فعّال' : r.state === 'soon' ? 'قرب يخلص' : 'منتهي'}</span>
                    </div>
                    <div className="mysub-bar"><span style={{ width: `${r.pct}%` }} /></div>
                    <div className="mysub-meta">
                      <div><span className="muted">بينتهي</span><b>{new Date(r.expires_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}</b></div>
                      <div><span className="muted">{r.left > 0 ? 'باقي' : 'انتهى من'}</span><b>{r.left > 0 ? `${r.left} يوم` : `${Math.abs(r.left)} يوم`}</b></div>
                      {r.price ? <div><span className="muted">سعر التجديد</span><b>{r.price}</b></div> : null}
                    </div>
                    {pending.has(r.guild_id)
                      ? <span className="badge">طلب تجديد بانتظار المراجعة</span>
                      : <Link href={href} className={`btn sm ${r.state === 'active' ? '' : 'primary'}`}>🔄 تجديد</Link>}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </>
  );
}
