'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLogin() {
  const router = useRouter();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: p }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) router.refresh(); else setErr(j.error || 'حصل خطأ');
    } catch { setErr('مشكلة في الاتصال'); }
    setBusy(false);
  }
  return (
    <form className="card gate" onSubmit={submit}>
      <div className="dlg-ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 15v2" /></svg></div>
      <h2>لوحة المالك</h2>
      <p className="muted">سجّل دخولك عشان تفتح اللوحة.</p>
      <div className="field"><label className="lbl">اسم المستخدم</label>
        <input type="text" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} autoFocus required /></div>
      <div className="field"><label className="lbl">كلمة السر</label>
        <input type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} required /></div>
      {err && <div className="msg err" style={{ marginBottom: 10 }}>{err}</div>}
      <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>{busy ? 'بيتحقق…' : 'دخول'}</button>
    </form>
  );
}
