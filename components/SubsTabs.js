'use client';
import { useState } from 'react';
import Link from 'next/link';

// تبويبات صفحة اشتراكاتي: إدارة الاشتراكات + سجل المدفوعات
const PSTATE = { pending: ['بانتظار المراجعة', 'amber'], approved: ['مقبول ✅', 'green'], rejected: ['مرفوض', 'red'] };

export default function SubsTabs({ rows, payments, services = [] }) {
  const [tab, setTab] = useState('subs');
  return (
    <div>
      <div className="subtabs">
        <button type="button" className={tab === 'subs' ? 'on' : ''} onClick={() => setTab('subs')}>إدارة الاشتراكات</button>
        <button type="button" className={tab === 'pays' ? 'on' : ''} onClick={() => setTab('pays')}>سجل المدفوعات</button>
        <button type="button" className={tab === 'services' ? 'on' : ''} onClick={() => setTab('services')}>👑 خدمات الاشتراك</button>
      </div>
      {tab === 'services' ? (
        !services.length ? <div className="card empty"><p>مفيش خدمات اشتراك متاحة حاليًا.</p></div> : (
          <div className="grid g3">
            {services.map((sv) => (
              <div key={sv.key} className="card" style={{ padding: 18 }}>
                <h3 style={{ margin: '0 0 6px' }}>{sv.icon} {sv.title} 👑</h3>
                <p className="muted" style={{ margin: '0 0 14px' }}>{sv.desc}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {sv.guilds.map((g) => <Link key={g.id} href={g.href} className="btn sm">{g.name}</Link>)}
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'subs' ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <Link href="/dashboard" className="btn primary sm">➕ اشتراك جديد</Link>
          </div>
          {!rows.length ? (
            <div className="card empty">
              <p>مفيش اشتراكات على سيرفراتك لسه.</p>
              <Link href="/dashboard" className="btn primary sm" style={{ marginTop: 12 }}>اختار سيرفر واشترك</Link>
            </div>
          ) : (
            <div className="grid g2">
              {rows.map((r) => (
                <div key={r.guild_id} className={`card mysub ${r.state}`}>
                  <div className="mysub-head">
                    {r.icon ? <img src={r.icon} alt="" /> : <div className="ph">{r.gname[0]}</div>}
                    <div className="info">
                      <b>{r.gname}</b>
                      <span className="muted">خطة {r.name || '—'}</span>
                    </div>
                    <span className={`badge ${r.state === 'active' ? 'green' : r.state === 'soon' ? 'amber' : 'red'}`}>{r.state === 'active' ? 'فعّال' : r.state === 'soon' ? 'قرب يخلص' : 'منتهي'}</span>
                  </div>
                  <div className="mysub-bar"><span style={{ width: `${r.pct}%` }} /></div>
                  <div className="mysub-meta">
                    <div><span className="muted">بينتهي</span><b>{r.expires}</b></div>
                    <div><span className="muted">{r.left > 0 ? 'باقي' : 'انتهى من'}</span><b>{Math.abs(r.left)} يوم</b></div>
                    {r.price ? <div><span className="muted">سعر التجديد</span><b>{r.price}</b></div> : null}
                  </div>
                  <div className="subcard-actions">
                    {r.pending
                      ? <span className="badge">طلب تجديد بانتظار المراجعة</span>
                      : <Link href={r.renewHref} className={`btn sm ${r.state === 'active' ? '' : 'primary'}`}>🔄 تجديد</Link>}
                    <Link href={r.upgradeHref} className="btn sm subcard-upgrade">⬆️ ترقية</Link>
                    <a href={r.inviteHref} target="_blank" rel="noreferrer" className="btn sm ghost">🤖 دعوة البوت</a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="card">
          {!payments.length ? <p className="muted">مفيش مدفوعات لسه.</p> : (
            <div className="table-wrap"><table>
              <thead><tr><th>التاريخ</th><th>الخطة</th><th>المبلغ</th><th>المدة</th><th>الحالة</th></tr></thead>
              <tbody>{payments.map((x) => (
                <tr key={x.id}>
                  <td className="muted">{x.date}</td>
                  <td>{x.plan}</td>
                  <td>{x.amount}</td>
                  <td className="muted">{x.days} يوم</td>
                  <td><span className={`badge ${PSTATE[x.status]?.[1] || ''}`}>{PSTATE[x.status]?.[0] || x.status}</span>{x.note ? <div className="muted" style={{ fontSize: '.75rem' }}>{x.note}</div> : null}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}
    </div>
  );
}
