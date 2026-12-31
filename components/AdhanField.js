'use client';
import { AxFileInput } from './AstryxFields';
import { useEffect, useRef, useState } from 'react';

const MAX_SECONDS = 300, MAX_BYTES = 12 * 1024 * 1024;

// زرار «ارفع أذان من جهازك» جوه مواعيد الصلاة: بيرفع ملف صوتي على أجزاء وبيخزن الـ ID في الإعداد (adhan_audio)
export default function AdhanField({ guildId, f, value, onChange }) {
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);
  const api = `/api/guilds/${guildId}/adhan`;
  const cur = files.find((x) => String(x.id) === String(value || ''));

  async function load() {
    try { const r = await fetch(api); const j = await r.json(); if (r.ok) setFiles(j.files || []); } catch {}
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  async function call(body) {
    const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'حصل خطأ');
    return j;
  }
  const duration = (fl) => new Promise((res, rej) => {
    const a = new Audio(); const u = URL.createObjectURL(fl);
    a.preload = 'metadata'; a.src = u;
    a.onloadedmetadata = () => { URL.revokeObjectURL(u); res(a.duration); };
    a.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad')); };
  });
  const b64 = (fl) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(fl); });

  async function up(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BYTES) { setMsg({ ok: false, t: 'الملف أكبر من 12 ميجا (أقصى حد). جرّب mp3 بجودة أقل.' }); return; }
    let seconds;
    try { seconds = await duration(file); } catch { setMsg({ ok: false, t: 'مقدرتش أقرا الملف. جرّب mp3 أو ogg أو wav.' }); return; }
    if (!Number.isFinite(seconds) || seconds > MAX_SECONDS + 0.5) { setMsg({ ok: false, t: `الأذان ${Math.round(seconds)} ثانية. الحد الأقصى 5 دقايق.` }); return; }
    setBusy(true); setMsg({ ok: true, t: 'بيرفع… 0%' });
    try {
      const st = await call({ op: 'start_track', name: file.name.slice(0, 60), mime: file.type || 'audio/mpeg', size: file.size, seconds });
      const step = st.chunk || 1.5 * 1024 * 1024;
      for (let off = 0; off < file.size; off += step) {
        const data = await b64(file.slice(off, off + step));
        await call({ op: 'track_chunk', track_id: st.id, offset: off, data });
        setMsg({ ok: true, t: `بيرفع… ${Math.min(99, Math.round(((off + step) / file.size) * 100))}%` });
      }
      const fin = await call({ op: 'finish_track', track_id: st.id, size: file.size });
      onChange(String(fin.id));
      setMsg({ ok: true, t: 'اترفع الأذان ✅ متنساش «حفظ التغييرات»' });
      await load();
    } catch (err) { setMsg({ ok: false, t: err.message || 'حصل خطأ' }); }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function remove() {
    setBusy(true); setMsg(null);
    try { await call({ op: 'delete', track_id: Number(value) || 0 }); onChange(null); setMsg({ ok: true, t: 'اتحذف' }); await load(); }
    catch (err) { setMsg({ ok: false, t: err.message || 'حصل خطأ' }); }
    setBusy(false);
  }

  return (
    <div className="field">
      <label className="lbl">{f.label}</label>
      {cur ? (
        <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <b>🎵 {cur.name} <span className="muted" style={{ fontWeight: 400 }}>({Number(cur.seconds).toFixed(1)} ث)</span></b>
            <button type="button" className="btn ghost sm" disabled={busy} onClick={remove}>🗑️ حذف</button>
          </div>
          <audio controls preload="metadata" src={`${api}?audio=${cur.id}`} style={{ width: '100%', maxWidth: 420, margin: '8px 0 0' }} />
        </div>
      ) : (
        <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
          <AxFileInput type="file" accept="audio/*" disabled={busy} onChange={up} />
        </div>
      )}
      {value && !cur && !busy && <div className="muted" style={{ fontSize: '.8rem' }}>الملف المربوط مش موجود، ارفع ملف جديد.</div>}
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
      {f.hint && <div className="hint">{f.hint}</div>}
    </div>
  );
}
