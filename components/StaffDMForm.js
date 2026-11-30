'use client';
import { useEffect, useRef, useState } from 'react';

const ST = {
  waiting: ['مستني رد', '#f0b232'], replied: ['رد', '#2ecc71'], expired: ['انتهت', '#8d8daa'], closed: ['مقفولة', '#8d8daa'], failed: ['الخاص مقفول', '#ff5c7a'],
};
const HOURS = [[24, '24 ساعة'], [48, '48 ساعة'], [72, '72 ساعة'], [168, 'أسبوع']];

export default function StaffDMForm({ guildId }) {
  const [info, setInfo] = useState({ enabled: true, default_hours: 48, display_name: 'فريق الإدارة' });
  const [threads, setThreads] = useState([]);
  const [f, setF] = useState({ subject: '', message: '', hours: 48, display: '' });
  const [picked, setPicked] = useState(null);
  const [qy, setQy] = useState('');
  const [found, setFound] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [prev, setPrev] = useState(false);
  const [open, setOpen] = useState(null);
  const [convo, setConvo] = useState([]);
  const timer = useRef(null);
  const inited = useRef(false);

  async function load() {
    try {
      const r = await fetch(`/api/guilds/${guildId}/staffdm`); const j = await r.json();
      if (r.ok) {
        setThreads(j.threads || []);
        setInfo({ enabled: j.enabled, default_hours: j.default_hours, display_name: j.display_name });
        if (!inited.current) { inited.current = true; setF((x) => ({ ...x, hours: j.default_hours || 48 })); }
      }
    } catch {}
  }
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);

  function search(v) {
    setQy(v); setPicked(null); clearTimeout(timer.current);
    if (v.trim().length < 2) { setFound([]); return; }
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`/api/guilds/${guildId}/staffdm?q=${encodeURIComponent(v.trim())}`); const j = await r.json(); setFound(r.ok ? j.members || [] : []); if (!r.ok) setMsg({ ok: false, t: j.error || 'البحث فشل' }); } catch {}
    }, 350);
  }

  async function send() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/staffdm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: picked?.id, ...f }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setMsg({ ok: true, t: `اتبعتت الرسالة S-${j.id} ✅` }); setF({ ...f, subject: '', message: '' }); setPicked(null); setQy(''); setFound([]); setPrev(false); load(); }
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  async function toggle(t) {
    if (open === t.id) { setOpen(null); return; }
    setOpen(t.id); setConvo([]);
    try { const r = await fetch(`/api/guilds/${guildId}/staffdm?thread=${t.id}`); const j = await r.json(); if (r.ok) setConvo(j.messages || []); } catch {}
  }

  const dn = f.display.trim() || info.display_name;
  return (
    <>
      {!info.enabled && (
        <div className="card" style={{ marginBottom: 16, borderColor: '#f0b232' }}>
          الخدمة مش متفعّلة أو روم الإدارة مش متحدد. <a href={`/dashboard/${guildId}/s/staffdm`} style={{ textDecoration: 'underline' }}>افتح إعدادات الخدمة</a> وفعّلها وحدد الروم.
        </div>
      )}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div className="card" style={{ flex: '1.2 1 360px' }}>
          <h2>رسالة جديدة</h2>
          <div className="field"><label className="lbl">العضو</label>
            {picked ? (
              <div className="row" style={{ padding: '6px 0' }}>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><img src={picked.avatar} alt="" width={28} height={28} style={{ borderRadius: '50%' }} /><b>{picked.name}</b><span className="muted">@{picked.username}</span></span>
                <button className="btn ghost sm" onClick={() => { setPicked(null); setQy(''); }}>تغيير</button>
              </div>
            ) : (
              <>
                <input type="text" value={qy} placeholder="ابحث بالاسم أو الـ ID…" onChange={(e) => search(e.target.value)} />
                {found.length > 0 && (
                  <div style={{ marginTop: 6, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                    {found.map((m) => (
                      <div key={m.id} className="row" style={{ padding: '8px 12px', cursor: 'pointer', borderBottom: '1px dashed var(--border)' }} onClick={() => { setPicked(m); setFound([]); }}>
                        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><img src={m.avatar} alt="" width={24} height={24} style={{ borderRadius: '50%' }} />{m.name}</span><span className="muted">@{m.username}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          <div className="field"><label className="lbl">الموضوع (اختياري)</label><input type="text" maxLength={100} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div>
          <div className="field"><label className="lbl">الرسالة</label><textarea maxLength={1800} rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
          <div className="item-grid">
            <div className="field"><label className="lbl">مدة الرد</label>
              <select value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })}>
                {HOURS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                {!HOURS.some(([v]) => v === f.hours) && <option value={f.hours}>{f.hours} ساعة</option>}
              </select></div>
            <div className="field"><label className="lbl">الاسم الظاهر</label><input type="text" maxLength={60} value={f.display} placeholder={info.display_name} onChange={(e) => setF({ ...f, display: e.target.value })} /></div>
          </div>
          {prev && (
            <div style={{ background: '#2b2d31', borderRight: '4px solid #5865f2', borderRadius: 6, padding: '12px 14px', margin: '10px 0', color: '#dbdee1', fontSize: 14, lineHeight: 1.6 }}>
              <div style={{ fontSize: 11, letterSpacing: 2, opacity: .7 }}>OFFICIAL STAFF MESSAGE</div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 16, margin: '4px 0' }}>{f.subject ? `موضوع: ${f.subject}` : 'رسالة من الإدارة | Message from staff'}</div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{f.message || '…'}</div>
              <div style={{ display: 'flex', gap: 28, margin: '10px 0', fontSize: 13 }}><div><b>من | From</b><br />{dn}</div><div><b>الرد متاح حتى | Reply until</b><br />بعد {f.hours} ساعة</div></div>
              <div style={{ fontSize: 12 }}>🟢 اتبعتت · Sent ▬ 🟡 مستني ردك ▬ ⚪ اتقفلت</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><span style={{ background: '#5865f2', color: '#fff', padding: '6px 14px', borderRadius: 4, fontSize: 13 }}>رد على الإدارة | Reply</span><span style={{ background: '#4e5058', color: '#fff', padding: '6px 14px', borderRadius: 4, fontSize: 13 }}>تم، مفيش رد</span></div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="btn primary" disabled={busy || !picked || !f.message.trim() || !info.enabled} onClick={send}>{busy ? 'بيبعت…' : 'إرسال'}</button>
            <button className="btn ghost" onClick={() => setPrev(!prev)}>{prev ? 'إخفاء المعاينة' : 'معاينة'}</button>
          </div>
          {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
        </div>

        <div className="card" style={{ flex: '1 1 320px' }}>
          <h2>آخر الرسائل</h2>
          {!threads.length ? <div className="empty">مفيش رسائل لسه.</div> : threads.map((t) => {
            const s = ST[t.shown] || [t.shown, '#8d8daa'];
            return (
              <div key={t.id} style={{ borderBottom: '1px dashed var(--border)' }}>
                <div className="row" style={{ cursor: 'pointer' }} onClick={() => toggle(t)}>
                  <span><b>S-{t.id}</b> {t.user_name || t.user_id}{t.subject ? <span className="muted"> · {t.subject}</span> : null}</span>
                  <span style={{ color: s[1], fontWeight: 700, fontSize: '.85rem' }}>{s[0]}</span>
                </div>
                {open === t.id && (
                  <div style={{ padding: '4px 0 12px' }}>
                    <div className="muted" style={{ fontSize: '.8rem', marginBottom: 6 }}>من {t.staff_name || '-'} · {new Date(t.created_at).toLocaleString('ar-EG')}</div>
                    {convo.map((m, i) => (
                      <div key={i} style={{ margin: '6px 0', padding: '8px 10px', borderRadius: 8, background: m.dir === 'out' ? 'rgba(88,101,242,.16)' : 'rgba(46,204,113,.12)', fontSize: '.9rem', whiteSpace: 'pre-wrap' }}>
                        <div className="muted" style={{ fontSize: '.75rem' }}>{m.dir === 'out' ? 'الإدارة' : 'العضو'} · {m.author_name}</div>{m.content}
                      </div>
                    ))}
                    {!convo.length && <div className="muted">…</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
