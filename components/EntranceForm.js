'use client';
import { AxTextInput, AxFileInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';
import { ask } from './Dialog';
import MemberPicker from './MemberPicker';

const MAX_SECONDS = 180, MAX_BYTES = 12 * 1024 * 1024;

export default function EntranceForm({ guildId }) {
  const [tracks, setTracks] = useState([]);
  const [users, setUsers] = useState([]);
  const [name, setName] = useState('');
  const [file, setFile] = useState(null);
  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);
  const api = `/api/guilds/${guildId}/entrance`;

  async function load() {
    try { const r = await fetch(api); const j = await r.json(); if (r.ok) { setTracks(j.tracks || []); setUsers(j.users || []); } } catch {}
  }
  useEffect(() => { load(); }, []);

  async function post(body, okText) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: okText || 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) await load();
      setBusy(false);
      return r.ok;
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
    return false;
  }

  const duration = (f) => new Promise((res, rej) => {
    const a = new Audio(); const u = URL.createObjectURL(f);
    a.preload = 'metadata'; a.src = u;
    a.onloadedmetadata = () => { URL.revokeObjectURL(u); res(a.duration); };
    a.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad')); };
  });
  const b64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(f); });

  async function add() {
    if (!file || !name.trim()) return;
    if (file.size > MAX_BYTES) { setMsg({ ok: false, t: 'الملف أكبر من 12 ميجا (أقصى حد). جرّب mp3 بجودة أقل.' }); return; }
    let seconds;
    try { seconds = await duration(file); } catch { setMsg({ ok: false, t: 'مقدرتش أقرا الملف. جرّب mp3 أو ogg أو wav.' }); return; }
    if (!Number.isFinite(seconds) || seconds > MAX_SECONDS + 0.5) { setMsg({ ok: false, t: `المقطع ${Math.round(seconds)} ثانية. الحد الأقصى 3 دقايق.` }); return; }
    setBusy(true); setMsg({ ok: true, t: 'بيرفع… 0%' });
    try {
      const call = async (body) => { const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'حصل خطأ'); return j; };
      const st = await call({ op: 'start_track', name: name.trim(), mime: file.type || 'audio/mpeg', size: file.size, seconds });
      const step = st.chunk || 1.5 * 1024 * 1024;
      for (let off = 0; off < file.size; off += step) {
        const data = await b64(file.slice(off, off + step));
        await call({ op: 'track_chunk', track_id: st.id, offset: off, data });
        setMsg({ ok: true, t: `بيرفع… ${Math.min(99, Math.round(((off + step) / file.size) * 100))}%` });
      }
      await call({ op: 'finish_track', track_id: st.id, size: file.size });
      setMsg({ ok: true, t: 'اتضاف المقطع ✅' });
      setName(''); setFile(null); if (fileRef.current) fileRef.current.value = '';
      await load();
    } catch (e) { setMsg({ ok: false, t: e.message || 'حصل خطأ' }); }
    setBusy(false);
  }

  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إضافة مقطع</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">اسم المقطع</label><AxTextInput type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label className="lbl">الملف (mp3 / ogg / m4a / wav، حد أقصى 3 دقايق و12 ميجا)</label>
            <AxFileInput type="file" accept="audio/*" onChange={(e) => setFile(e.target.files?.[0] || null)} /></div>
        </div>
        <button className="btn primary" disabled={busy || !file || !name.trim() || tracks.length >= 20} onClick={add}>➕ إضافة المقطع</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 10 }}>{msg.t}</div>}
      </AxCard>

      <AxCard className="card">
        <h2>المقاطع والأشخاص</h2>
        {!tracks.length ? <div className="empty">مفيش مقاطع لسه. ضيف مقطع الأول.</div> : tracks.map((t) => {
          const mine = users.filter((u) => u.track_id === t.id);
          const sel = picked[t.id] || [];
          return (
            <div key={t.id} style={{ padding: '14px 0', borderBottom: '1px dashed var(--border)' }}>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <b>🎵 {t.name} <span className="muted" style={{ fontWeight: 400 }}>({Number(t.seconds).toFixed(1)} ث)</span></b>
                <button className="btn ghost sm" disabled={busy} onClick={async () => (await ask(`حذف المقطع «${t.name}» وكل الأشخاص المربوطين بيه؟`)) && post({ op: 'delete_track', track_id: t.id }, 'اتحذف')}>🗑️ حذف</button>
              </div>
              <audio controls preload="none" src={`${api}?audio=${t.id}`} style={{ width: '100%', maxWidth: 420, margin: '8px 0' }} />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {!mine.length ? <span className="muted">مفيش أشخاص مربوطين.</span> : mine.map((u) => (
                  <span key={u.user_id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '3px 10px', border: '1px solid var(--border)', borderRadius: 999, fontSize: '.85rem' }}>
                    {u.user_name || u.user_id}
                    <button type="button" aria-label="شيل" disabled={busy} onClick={() => post({ op: 'remove_user', user_id: u.user_id }, 'اتشال')} style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit', padding: 0 }}>✕</button>
                  </span>
                ))}
              </div>
              <MemberPicker guildId={guildId} sec="entrance" multi max={25} value={sel} onChange={(v) => setPicked({ ...picked, [t.id]: v })} placeholder="ضيف أشخاص للمقطع ده…" />
              {sel.length > 0 && <button className="btn primary sm" style={{ marginTop: 8 }} disabled={busy} onClick={async () => { if (await post({ op: 'set_users', track_id: t.id, user_ids: sel.map((x) => x.id) }, `اتربط ${sel.length} ✅`)) setPicked({ ...picked, [t.id]: [] }); }}>حفظ ({sel.length})</button>}
            </div>
          );
        })}
      </AxCard>
    </>
  );
}
