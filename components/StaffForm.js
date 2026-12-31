'use client';
import { AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from './Dialog';
import MemberPicker from './MemberPicker';

export default function StaffForm({ guildId, sections, staff }) {
  const router = useRouter();
  const [f, setF] = useState({ user_id: '', note: '', sections: ['stats'] });
  const [fName, setFName] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const label = Object.fromEntries(sections);
  const toggle = (k) => setF((p) => ({ ...p, sections: p.sections.includes(k) ? p.sections.filter((x) => x !== k) : [...p.sections, k] }));

  async function call(body) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/staff`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) { router.refresh(); if (body.action !== 'remove') setF({ user_id: '', note: '', sections: ['stats'] }); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إضافة عضو طاقم</h2>
        <p className="muted" style={{ marginBottom: 10 }}>الطاقم يدخل الأقسام اللي إنت تحددها بس (من غير ما يكون عنده Manage Server). مش هيقدر يغيّر إعدادات الخدمات أو الاشتراك أو النسخ الاحتياطية. الصلاحيات بتسري فورًا.</p>
        <div className="item-grid">
          <div className="field"><label className="lbl">المستخدم</label>
            {f.user_id && <div className="row" style={{ padding: '4px 0' }}><span>{fName || staff.find((x) => x.user_id === f.user_id)?.name || f.user_id}</span><button type="button" className="btn ghost sm" onClick={() => { setF({ ...f, user_id: '' }); setFName(''); }}>تغيير</button></div>}
            {!f.user_id && <MemberPicker guildId={guildId} sec="manager" allowId value={[]} onChange={([m]) => { setF({ ...f, user_id: m.id }); setFName(m.name); }} />}</div>
          <div className="field"><label className="lbl">ملاحظة (اختياري)</label><AxTextInput type="text" maxLength={80} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
        </div>
        <div className="field"><label className="lbl">الأقسام المسموحة</label>
          <div className="chips">{sections.map(([k, l]) => <label key={k} className={`chip ${f.sections.includes(k) ? 'on' : ''}`}><input type="checkbox" checked={f.sections.includes(k)} onChange={() => toggle(k)} />{l}</label>)}</div></div>
        <div className="hint">تحذير: «إرسال رسالة» و«رسائل مجدولة» و«تحكم الموسيقى» بتخلّي الشخص يتصرف بالبوت في السيرفر، فاديهم لحد تثق فيه.</div>
        <button className="btn primary" disabled={busy || !f.user_id} onClick={() => call(f)}>حفظ</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
      </AxCard>
      <AxCard className="card">
        <h2>الطاقم الحالي</h2>
        {!staff.length ? <div className="empty">مفيش طاقم.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>المستخدم</th><th>الأقسام</th><th /></tr></thead>
            <tbody>{staff.map((s) => (
              <tr key={s.user_id}><td>{s.name || s.user_id}{s.note ? <div className="muted" style={{ fontSize: '.75rem' }}>{s.note}</div> : null}</td>
                <td>{(s.sections || []).map((k) => label[k] || k).join('، ')}</td>
                <td><div className="item-actions" style={{ marginTop: 0 }}>
                  <button className="btn sm" onClick={() => setF({ user_id: s.user_id, note: s.note || '', sections: s.sections || [] })}>تعديل</button>
                  <button className="btn sm ghost" disabled={busy} onClick={async () => (await ask('إزالة الصلاحيات؟')) && call({ action: 'remove', user_id: s.user_id })}>إزالة</button></div></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}
