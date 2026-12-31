'use client';
import { AxTable } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { useState } from 'react';
import Link from 'next/link';

// تبويبات صفحة اشتراكاتي: إدارة الاشتراكات + سجل المدفوعات
const PSTATE = { pending: ['بانتظار المراجعة', 'amber'], approved: ['مقبول ✅', 'green'], rejected: ['مرفوض', 'red'] };

export default function SubsTabs({ rows, payments }) {
  const [tab, setTab] = useState('subs');
  return (
    <div>
      <div className="subtabs">
        <button type="button" className={tab === 'subs' ? 'on' : ''} onClick={() => setTab('subs')}>إدارة الاشتراكات</button>
        <button type="button" className={tab === 'pays' ? 'on' : ''} onClick={() => setTab('pays')}>سجل المدفوعات</button>
      </div>
      {tab === 'subs' ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <AxButton href="/dashboard" label="➕ اشتراك جديد" variant="primary" size="sm" style={{ minHeight: 40 }} />
          </div>
          {!rows.length ? (
            <AxCard className="card empty">
              <p>مفيش اشتراكات على سيرفراتك لسه.</p>
              <AxButton href="/dashboard" label="اختار سيرفر واشترك" variant="primary" size="sm" style={{ marginTop: 12, minHeight: 40 }} />
            </AxCard>
          ) : (
            <div className="grid g2">
              {rows.map((r) => (
                <AxCard key={r.guild_id} className={`card mysub ${r.state}`}>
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
                      : <AxButton href={r.renewHref} label="🔄 تجديد" variant={r.state === 'active' ? 'secondary' : 'primary'} size="sm" style={{ minHeight: 40 }} />}
                    <AxButton href={r.upgradeHref} label="⬆️ ترقية" variant="secondary" size="sm" className="subcard-upgrade" style={{ minHeight: 40 }} />
                    <AxButton href={r.inviteHref} target="_blank" rel="noreferrer" label="🤖 دعوة البوت" variant="ghost" size="sm" style={{ minHeight: 40 }} />
                  </div>
                </AxCard>
              ))}
            </div>
          )}
        </>
      ) : (
        <AxCard className="card">
          {!payments.length ? <p className="muted">مفيش مدفوعات لسه.</p> : (
            <div className="table-wrap"><AxTable>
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
            </AxTable></div>
          )}
        </AxCard>
      )}
    </div>
  );
}
