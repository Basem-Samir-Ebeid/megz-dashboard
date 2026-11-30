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
  const [sel, setSel] = useState([]);
  const [qy, setQy] = useState('');
  const [found, setFound] = useState([]);
  const [all, setAll] = useState(null);
  const [trunc, setTrunc] = useState(false);
  const [dd, setDd] = useState(false);
  const [res, setRes] = useState(null);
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

  const MAXP = 25;
  async function openDd() {
    setDd(true);
    if (all) return;
    try { const r = await fetch(`/api/guilds/${guildId}/staffdm?list=1`); const j = await r.json(); if (r.ok) { setAll(j.members || []); setTrunc(!!j.truncated); } else { setAll([]); setMsg({ ok: false, t: j.error || 'تعذّر تحميل الأعضاء' }); } } catch { setAll([]); }
  }
  function search(v) {
    setQy(v); clearTimeout(timer.current);
    if (!trunc || v.trim().length < 2) { setFound([]); return; }
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`/api/guilds/${guildId}/staffdm?q=${encodeURIComponent(v.trim())}`); const j = await r.json(); setFound(r.ok ? j.members || [] : []); } catch {}
    }, 350);
  }
  const has = (id) => sel.some((x) => x.id === id);
  function tog(m) {
    if (has(m.id)) setSel(sel.filter((x) => x.id !== m.id));
    else if (sel.length >= MAXP) setMsg({ ok: false, t: `الحد الأقصى ${MAXP} عضو في المرة.` });
    else setSel([...sel, m]);
  }
  const needle = qy.trim().toLowerCase();
  const shown = (() => {
    const base = (all || []).filter((m) => !needle || m.name.toLowerCase().includes(needle) || m.username.toLowerCase().includes(needle) || m.id === needle);
    const extra = found.filter((m) => !base.some((x) => x.id === m.id));
    return [...base, ...extra].slice(0, 300);
  })();
  function selectAll() {
    const add = shown.filter((m) => !has(m.id));
    const room = MAXP - sel.length;
    setSel([...sel, ...add.slice(0, room)]);
    if (add.length > room) setMsg({ ok: false, t: `اتحدد أول ${MAXP} بس (الحد الأقصى).` });
  }

  async function send() {
    setBusy(true); setMsg(null); setRes(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/staffdm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_ids: sel.map((x) => x.id), ...f }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setRes(j.results || []);
        setMsg({ ok: j.failed === 0, t: j.failed ? `اتبعتت لـ ${j.sent} وفشلت لـ ${j.failed}` : `اتبعتت الرسالة لـ ${j.sent} ✅` });
        setF({ ...f, subject: '', message: '' }); setSel((j.results || []).filter((x) => !x.ok).map((x) => sel.find((y) => y.id === x.id)).filter(Boolean)); setQy(''); setFound([]); setPrev(false); load();
      } else { setRes(j.results || null); setMsg({ ok: false, t: j.error || 'حصل خطأ' }); }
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
          <div className="field"><label className="lbl">الأعضاء ({sel.length}/{MAXP})</label>
            {sel.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {sel.map((m) => (
                  <span key={m.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '3px 8px', border: '1px solid var(--border)', borderRadius: 999, fontSize: '.85rem' }}>
                    <img src={m.avatar} alt="" width={18} height={18} style={{ borderRadius: '50%' }} />{m.name}
                    <button type="button" aria-label="شيل" onClick={() => tog(m)} style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit', padding: 0 }}>✕</button>
                  </span>
                ))}
              </div>
            )}
            <input type="text" value={qy} placeholder="اختار أعضاء أو ابحث بالاسم / الـ ID…" onFocus={openDd} onChange={(e) => { if (!dd) openDd(); search(e.target.value); }} />
            {dd && (
              <div style={{ marginTop: 6, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                <div className="row" style={{ padding: '6px 12px', borderBottom: '1px solid var(--border)', gap: 8 }}>
                  <span className="muted">{all === null ? 'بيحمّل…' : `${shown.length} عضو`}{trunc ? ' (أول 5000، اكتب للبحث)' : ''}</span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn ghost sm" onClick={selectAll}>تحديد الكل</button>
                    <button type="button" className="btn ghost sm" onClick={() => setSel([])}>مسح</button>
                    <button type="button" className="btn sm" onClick={() => setDd(false)}>تم</button>
                  </span>
                </div>
                <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                  {all !== null && !shown.length && <div className="empty" style={{ padding: 12 }}>مفيش نتايج.</div>}
                  {shown.map((m) => (
                    <label key={m.id} className="row" style={{ padding: '7px 12px', cursor: 'pointer', borderBottom: '1px dashed var(--border)' }}>
                      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <input type="checkbox" checked={has(m.id)} onChange={() => tog(m)} />
                        <img src={m.avatar} alt="" width={24} height={24} style={{ borderRadius: '50%' }} />{m.name}
                      </span><span className="muted">@{m.username}</span>
                    </label>
                  ))}
                </div>
              </div>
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
            <button className="btn primary" disabled={busy || !sel.length || !f.message.trim() || !info.enabled} onClick={send}>{busy ? 'بيبعت…' : sel.length > 1 ? `إرسال لـ ${sel.length}` : 'إرسال'}</button>
            <button className="btn ghost" onClick={() => setPrev(!prev)}>{prev ? 'إخفاء المعاينة' : 'معاينة'}</button>
          </div>
          {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
          {res && res.length > 1 && (
            <div style={{ marginTop: 8, fontSize: '.85rem' }}>
              {res.map((x) => <div key={x.id} style={{ color: x.ok ? undefined : '#ff5c7a' }}>{x.ok ? '✅' : '❌'} {x.name}{x.ok ? '' : `: ${x.error}`}</div>)}
            </div>
          )}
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
