'use client';
import { AxSelect, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';

// صفحة تفعيل الرمز المستقلة: كود + اختيار السيرفر + زر التفعيل
export default function ActivateForm({ guilds }) {
  const [code, setCode] = useState('');
  const [gid, setGid] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function submit() {
    setMsg(null);
    if (!code.trim()) { setMsg({ ok: false, t: 'اكتب الكود الأول' }); return; }
    if (!gid) { setMsg({ ok: false, t: 'اختار السيرفر اللي هيتفعّل عليه الاشتراك' }); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/guilds/${gid}/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: j.message || 'تم التفعيل 🎉' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) setCode('');
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <AxCard className="card daily-card">
      <div className="daily-gift">🔑</div>
      <h2 style={{ margin: '6px 0' }}>تفعيل الرمز</h2>
      <p className="muted">أدخل الرمز الخاص بك لتفعيل اشتراكك.</p>
      <div className="field" style={{ textAlign: 'start', marginTop: 12 }}>
        <AxTextInput type="text" dir="ltr" style={{ textAlign: 'center', letterSpacing: '1px', fontWeight: 700 }} placeholder="MEGZ-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      </div>
      <div className="field" style={{ textAlign: 'start' }}>
        <label className="lbl">اختار السيرفر اللي عايز تحط فيه النسخة المدفوعة</label>
        <AxSelect value={gid} onChange={(e) => { setGid(e.target.value); setMsg(null); }} className={msg && !msg.ok && !gid ? 'input-err' : ''}>
          <option value="">— قائمة الاختيار —</option>
          {guilds.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </AxSelect>
      </div>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 10 }}>{msg.t}</div>}
      <button className="btn primary daily-btn" disabled={busy} onClick={submit}>{busy ? 'بنفعّل...' : 'تفعيل'}</button>
    </AxCard>
  );
}
