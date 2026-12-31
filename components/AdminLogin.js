'use client';
import { AxTextInput } from './AstryxFields';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

// مفتاح Turnstile العام (مش سر — بيتبني في الواجهة). لو مش مضبوط، نموذج الدخول بيشتغل زي ما هو من غير تحقق.
const TS_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

export default function AdminLogin() {
  const router = useRouter();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [tsToken, setTsToken] = useState('');
  const tsBox = useRef(null);
  const tsWidget = useRef(null);

  useEffect(() => {
    if (!TS_KEY || !tsBox.current) return;
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.turnstile || tsWidget.current !== null) return;
      tsWidget.current = window.turnstile.render(tsBox.current, {
        sitekey: TS_KEY,
        callback: (t) => setTsToken(t),
        'expired-callback': () => setTsToken(''),
        'error-callback': () => setTsToken(''),
      });
    };
    if (window.turnstile) render();
    else {
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      sc.async = true; sc.defer = true; sc.onload = render;
      document.head.appendChild(sc);
    }
    return () => { cancelled = true; };
  }, []);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: p, turnstileToken: tsToken }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) router.refresh();
      else {
        setErr(j.error || 'حصل خطأ');
        // توكن Turnstile بيتصلّح مرة واحدة — جدّده لأي محاولة تانية
        if (window.turnstile && tsWidget.current !== null) { try { window.turnstile.reset(tsWidget.current); } catch { /* */ } setTsToken(''); }
      }
    } catch { setErr('مشكلة في الاتصال'); }
    setBusy(false);
  }
  return (
    <form className="card gate" onSubmit={submit}>
      <div className="dlg-ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 15v2" /></svg></div>
      <h2>Admin</h2>
      <p className="muted">سجّل دخولك عشان تفتح اللوحة.</p>
      <div className="field"><label className="lbl">اسم المستخدم</label>
        <AxTextInput type="text" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} autoFocus required /></div>
      <div className="field"><label className="lbl">كلمة السر</label>
        <AxTextInput type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} required /></div>
      {TS_KEY && <div ref={tsBox} style={{ marginBottom: 10 }} />}
      {err && <div className="msg err" style={{ marginBottom: 10 }}>{err}</div>}
      <AxButton type="submit" label={busy ? 'بيتحقق…' : 'دخول'} variant="primary" isDisabled={busy || (!!TS_KEY && !tsToken)} style={{ width: '100%', minHeight: 44 }} />
    </form>
  );
}
