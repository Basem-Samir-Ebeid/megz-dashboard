'use client';
import { AxTable } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';

// مراجعة آراء أصحاب السيرفرات: نشر (بموافقة صاحب السيرفر بس) / إخفاء / حذف
export default function TestimonialsAdmin({ rows }) {
  const [list, setList] = useState(rows);
  const [busy, setBusy] = useState(0);
  const [msg, setMsg] = useState('');

  async function act(id, op) {
    setBusy(id); setMsg('');
    const r = await fetch('/api/admin/testimonials', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op, id }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy(0);
    if (!r.ok) { setMsg(r.error || 'حصلت مشكلة'); return; }
    if (op === 'delete') setList((l) => l.filter((x) => x.id !== id));
    else setList((l) => l.map((x) => (x.id === id ? { ...x, status: op === 'publish' ? 'published' : 'hidden' } : x)));
  }

  const statusBadge = (r) => {
    if (r.status === 'published') return <span className="badge green">منشور</span>;
    if (r.status === 'pending') return <span className="badge">بانتظار المراجعة</span>;
    if (r.status === 'no_consent') return <span className="badge red">من غير موافقة نشر</span>;
    return <span className="badge">مخفي</span>;
  };

  if (!list.length) return <AxCard className="card empty">لسه مفيش آراء وصلت. البوت بيسأل أصحاب السيرفرات اللي كملوا 30 يوم مع M̷e̷G̷z̷ تلقائيًا.</AxCard>;
  return (
    <AxCard className="card">
      <h2 style={{ marginTop: 0 }}>⭐ آراء أصحاب السيرفرات <span className="sub" style={{ fontSize: '.8rem', fontWeight: 400 }}>{list.length} رأي</span></h2>
      {msg && <p style={{ color: 'var(--red)' }}>{msg}</p>}
      <div className="table-wrap"><AxTable>
        <thead><tr><th>التقييم</th><th>التعليق</th><th>السيرفر</th><th>الموافقة</th><th>الحالة</th><th>إجراءات</th></tr></thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <td style={{ whiteSpace: 'nowrap' }}>{'⭐'.repeat(r.stars)}</td>
              <td style={{ maxWidth: 340 }}>{r.text || <span className="muted">— من غير تعليق</span>}</td>
              <td>{r.guild_name || r.guild_id}<div className="muted" style={{ fontSize: '.75rem' }}>{r.guild_id}</div></td>
              <td>{r.consent ? '✅ موافق على النشر' : '🔒 رافض النشر'}</td>
              <td>{statusBadge(r)}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {r.consent && r.status !== 'published' && <button type="button" className="btn sm primary" disabled={busy === r.id} onClick={() => act(r.id, 'publish')}>نشر</button>}{' '}
                {r.status === 'published' && <button type="button" className="btn sm" disabled={busy === r.id} onClick={() => act(r.id, 'hide')}>إخفاء</button>}{' '}
                <button type="button" className="btn sm ghost" disabled={busy === r.id} onClick={() => act(r.id, 'delete')}>حذف</button>
              </td>
            </tr>
          ))}
        </tbody>
      </AxTable></div>
      <p className="muted" style={{ fontSize: '.8rem', marginBottom: 0 }}>المنشور بس هو اللي بيظهر في الصفحة الرئيسية، ولازم يكون صاحب السيرفر وافق على النشر صراحةً وقت التقييم.</p>
    </AxCard>
  );
}
