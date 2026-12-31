'use client';
import { AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';

// تبويب «رسائل الإدارة» في لوحة الأدمن: قائمة محادثات (غير المقروء الأول) + فتح محادثة والرد.
// المشاهد (viewer) بيشوف بس؛ الرد للمالك والمشرف (الفحص الحقيقي على السيرفر).
export default function AdminChat({ role = 'owner', onUnread }) {
  const [convs, setConvs] = useState([]);
  const [sel, setSel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [canned, setCanned] = useState([]);
  const [cannedTitle, setCannedTitle] = useState('');
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('');
  const boxRef = useRef(null);
  const selRef = useRef(null);
  selRef.current = sel;

  async function loadList() {
    try {
      const r = await fetch('/api/admin/chat', { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setConvs(j.conversations || []);
        if (j.canned) setCanned(j.canned);
        if (j.stats) setStats(j.stats);
        onUnread?.((j.conversations || []).reduce((a, c) => a + (c.unread || 0), 0));
      }
    } catch { /* الدورة الجاية */ }
  }
  async function loadThread(uid) {
    try {
      const r = await fetch(`/api/admin/chat?user_id=${uid}`, { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (r.ok && selRef.current === uid) setMessages(j.messages || []);
    } catch { /* الدورة الجاية */ }
  }
  useEffect(() => {
    const tick = () => { loadList(); if (selRef.current) loadThread(selRef.current); };
    tick();
    const t = setInterval(() => { if (!document.hidden) tick(); }, 15000);
    const onVis = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, sel]);

  function open(uid) { setSel(uid); setMessages([]); setErr(null); loadThread(uid); }

  async function send() {
    const body = text.trim();
    if (!body || !sel || busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch('/api/admin/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: sel, body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || 'حصل خطأ، جرّب تاني.'); return; }
      setText('');
      setMessages((m) => [...m, j.message]);
      loadList();
    } catch { setErr('حصل خطأ في الاتصال، جرّب تاني.'); }
    finally { setBusy(false); }
  }

  async function cannedAction(payload) {
    try {
      const r = await fetch('/api/admin/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || 'حصل خطأ'); return null; }
      return j;
    } catch { setErr('حصل خطأ في الاتصال، جرّب تاني.'); return null; }
  }
  async function addCanned() {
    const title = cannedTitle.trim(); const body = text.trim();
    if (!title || !body) { setErr('اكتب عنوان الرد الجاهز ونصه في خانة الرد الأول'); return; }
    const j = await cannedAction({ action: 'canned_add', title, body });
    if (j?.canned) { setCanned((c) => [...c, j.canned]); setCannedTitle(''); setErr(null); }
  }
  async function delCanned(id) {
    const j = await cannedAction({ action: 'canned_delete', id });
    if (j) setCanned((c) => c.filter((x) => x.id !== id));
  }

  async function setStatus(uid, action) {
    const j = await cannedAction({ action, user_id: uid });
    if (j) loadList();
  }

  const fmt = (d) => new Date(d).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
  const selConv = convs.find((c) => c.user_id === sel);
  return (
    <AxCard className="card">
      <h2>💬 رسائل الإدارة</h2>
      <p className="muted" style={{ marginTop: 4 }}>رسائل المستخدمين للإدارة من صفحة «رسائل الإدارة». غير المقروء بيظهر الأول.</p>
      {stats && (
        <p className="muted" style={{ marginTop: 6 }}>
          📂 مفتوحة: <b>{stats.open}</b> · ✅ محلولة: <b>{stats.resolved}</b>
          {stats.avgFirstResponseMin != null && <> · ⏱️ متوسط أول رد: <b>{stats.avgFirstResponseMin >= 60 ? `${Math.round(stats.avgFirstResponseMin / 60 * 10) / 10} ساعة` : `${stats.avgFirstResponseMin} دقيقة`}</b></>}
        </p>
      )}
      <div style={{ marginTop: 10 }}>
        <AxTextInput type="text" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="🔎 فلترة المحادثات بالاسم أو نص آخر رسالة…" style={{ width: '100%' }} />
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
        <div style={{ flex: '1 1 260px', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: '60vh', overflowY: 'auto' }}>
          {!convs.length && <div className="empty">مفيش محادثات لسه.</div>}
          {convs.filter((c) => !filter || `${c.user_name || ''} ${c.last_body || ''} ${c.user_id}`.toLowerCase().includes(filter.toLowerCase())).map((c) => (
            <button key={c.user_id} type="button" onClick={() => open(c.user_id)}
              style={{ textAlign: 'start', border: `1px solid ${sel === c.user_id ? 'rgba(212,175,55,.8)' : 'rgba(127,127,127,.3)'}`, borderRadius: 10, padding: '8px 10px', background: 'transparent', color: 'inherit', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b>{c.user_name || c.user_id}</b>
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <span className={`badge ${c.status === 'resolved' ? 'green' : ''}`}>{c.status === 'resolved' ? '✅ محلولة' : '📂 مفتوحة'}</span>
                  {c.unread > 0 && <span className="adm-badge">{c.unread}</span>}
                </span>
              </div>
              <div className="muted" style={{ fontSize: '.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {c.last_sender === 'admin' ? '👑 ' : ''}{c.last_body}
              </div>
              <div className="muted" style={{ fontSize: '.72rem' }}>{fmt(c.last_at)}{c.first_response_min != null && Number(c.first_response_min) >= 0 ? ` · أول رد بعد ${Math.round(Number(c.first_response_min))} دقيقة` : ''}</div>
            </button>
          ))}
        </div>
        <div style={{ flex: '2 1 320px', display: 'flex', flexDirection: 'column' }}>
          {!sel ? <div className="empty">اختار محادثة من القائمة عشان تقراها وترد.</div> : (
            <>
              <div style={{ marginBottom: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <b>{selConv?.user_name || sel}</b> <span className="muted" style={{ fontSize: '.8rem' }}>({sel})</span>
                <span className={`badge ${selConv?.status === 'resolved' ? 'green' : ''}`}>{selConv?.status === 'resolved' ? '✅ محلولة' : '📂 مفتوحة'}</span>
                {role !== 'viewer' && (selConv?.status === 'resolved'
                  ? <button type="button" className="btn sm ghost" onClick={() => setStatus(sel, 'reopen')}>📂 إعادة فتح</button>
                  : <button type="button" className="btn sm ghost" onClick={() => setStatus(sel, 'resolve')}>✅ تعليم كمحلولة</button>)}
              </div>
              <div ref={boxRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '50vh', overflowY: 'auto', padding: '8px 4px' }}>
                {messages.map((m) => (
                  <div key={m.id} style={{ alignSelf: m.sender === 'admin' ? 'flex-start' : 'flex-end', maxWidth: '85%', background: m.sender === 'admin' ? 'rgba(212,175,55,.14)' : 'rgba(127,127,127,.14)', border: '1px solid rgba(212,175,55,.35)', borderRadius: 14, padding: '8px 12px' }}>
                    <div style={{ fontSize: '.75rem', opacity: .75, marginBottom: 2 }}>{m.sender === 'admin' ? `👑 الإدارة${m.author_name ? ` (${m.author_name})` : ''}` : 'المستخدم'} · {fmt(m.created_at)}</div>
                    <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body}</div>
                  </div>
                ))}
              </div>
              {err && <div className="msg err" style={{ marginTop: 8 }}>{err}</div>}
              {role !== 'viewer' && canned.length > 0 && (
                <div className="chips" style={{ marginTop: 12 }}>
                  {canned.map((c) => (
                    <span key={c.id} className="chip" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                      <button type="button" onClick={() => setText(c.body)} title={c.body} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', font: 'inherit', padding: 0 }}>⚡ {c.title}</button>
                      <button type="button" onClick={() => delCanned(c.id)} title="حذف الرد الجاهز" style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0 }}>✕</button>
                    </span>
                  ))}
                </div>
              )}
              {role === 'viewer' ? (
                <div className="muted" style={{ marginTop: 12 }}>صلاحيتك (مشاهد) للعرض بس — الرد للمالك والمشرف.</div>
              ) : (
                <>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <AxTextArea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={2}
                    placeholder="اكتب الرد…" style={{ flex: 1, resize: 'vertical' }}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                  <button type="button" className="btn primary" onClick={send} disabled={busy || !text.trim()}>{busy ? '…' : 'رد 📩'}</button>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <AxTextInput type="text" value={cannedTitle} onChange={(e) => setCannedTitle(e.target.value)} maxLength={80}
                    placeholder="عنوان رد جاهز جديد (النص من خانة الرد)" style={{ flex: '1 1 220px' }} />
                  <button type="button" className="btn sm ghost" onClick={addCanned} disabled={!cannedTitle.trim() || !text.trim()}>💾 حفظ كرَد جاهز</button>
                </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </AxCard>
  );
}
