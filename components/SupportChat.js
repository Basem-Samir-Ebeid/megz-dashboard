'use client';
import { AxTextArea } from './AstryxFields';
import { useEffect, useRef, useState } from 'react';

// شات المستخدم مع الإدارة: تحديث تلقائي كل 5 ثواني (polling، من غير websockets).
export default function SupportChat() {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);

  async function load() {
    try {
      const r = await fetch('/api/support', { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setMessages(j.messages || []);
    } catch { /* هنعيد المحاولة في الدورة الجاية */ }
  }
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 15000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch('/api/support', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || 'حصل خطأ، جرّب تاني.'); return; }
      setText('');
      setMessages((m) => [...m, j.message]);
    } catch { setErr('حصل خطأ في الاتصال، جرّب تاني.'); }
    finally { setBusy(false); }
  }

  const fmt = (d) => new Date(d).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
  return (
    <div className="card" style={{ maxWidth: 760, margin: '0 auto' }}>
      <h2>💬 رسائل الإدارة</h2>
      <p className="muted" style={{ marginTop: 4 }}>ابعت أي حاجة للإدارة هنا — سؤال، مشكلة، اقتراح — وهنرد عليك في نفس المحادثة. رسائل نصية بس، لحد 2000 حرف للرسالة.</p>
      <div ref={boxRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '55vh', overflowY: 'auto', padding: '12px 4px', marginTop: 8 }}>
        {!messages.length && <div className="empty">لسه مفيش رسائل — اكتب أول رسالة تحت 👇</div>}
        {messages.map((m) => (
          <div key={m.id} style={{ alignSelf: m.sender === 'user' ? 'flex-start' : 'flex-end', maxWidth: '85%', background: m.sender === 'user' ? 'rgba(212,175,55,.14)' : 'rgba(127,127,127,.14)', border: '1px solid rgba(212,175,55,.35)', borderRadius: 14, padding: '8px 12px' }}>
            <div style={{ fontSize: '.75rem', opacity: .75, marginBottom: 2 }}>{m.sender === 'user' ? 'إنت' : `👑 الإدارة${m.author_name ? ` (${m.author_name})` : ''}`} · {fmt(m.created_at)}</div>
            <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body}</div>
          </div>
        ))}
      </div>
      {err && <div className="msg err" style={{ marginTop: 8 }}>{err}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <AxTextArea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={2}
          placeholder="اكتب رسالتك للإدارة…" style={{ flex: 1, resize: 'vertical' }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button type="button" className="btn primary" onClick={send} disabled={busy || !text.trim()}>{busy ? '…' : 'إرسال 📩'}</button>
      </div>
      <div className="muted" style={{ fontSize: '.75rem', marginTop: 6 }}>Enter للإرسال، Shift+Enter لسطر جديد.</div>
    </div>
  );
}
