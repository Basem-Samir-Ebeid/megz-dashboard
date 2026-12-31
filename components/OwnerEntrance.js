'use client';
import { AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';
import { ask } from './Dialog';

const MAX_SECONDS = 180, MAX_BYTES = 12 * 1024 * 1024;
const API = '/api/admin/owner-entrance';

// دخلة المالك العالمية: مقطع واحد للمالك، بيشتغل لما يدخل أي روم صوتي في أي سيرفر
// البوت موجود فيه — حتى لو مش مالك السيرفر ده وخدمة صوت الدخول مقفولة فيه.
export default function OwnerEntrance() {
  const [st, setSt] = useState(null);
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);

  async function load() {
    try { const r = await fetch(API); const j = await r.json(); if (r.ok) setSt(j); } catch {}
  }
  useEffect(() => { load(); }, []);

  async function post(body, okText) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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

  async function upload() {
    if (!file) return;
    if (file.size > MAX_BYTES) { setMsg({ ok: false, t: 'الملف أكبر من 12 ميجا (أقصى حد). جرّب mp3 بجودة أقل.' }); return; }
    let seconds;
    try { seconds = await duration(file); } catch { setMsg({ ok: false, t: 'مقدرتش أقرا الملف. جرّب mp3 أو ogg أو wav.' }); return; }
    if (!Number.isFinite(seconds) || seconds > MAX_SECONDS + 0.5) { setMsg({ ok: false, t: `المقطع ${Math.round(seconds)} ثانية. الحد الأقصى 3 دقايق.` }); return; }
    const clipName = name.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'دخلة المالك';
    setBusy(true); setMsg({ ok: true, t: 'بيرفع… 0%' });
    try {
      const call = async (body) => { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'حصل خطأ'); return j; };
      const s0 = await call({ op: 'start', name: clipName, mime: file.type || 'audio/mpeg', size: file.size, seconds });
      const step = s0.chunk || 1.5 * 1024 * 1024;
      for (let off = 0; off < file.size; off += step) {
        const data = await b64(file.slice(off, off + step));
        await call({ op: 'chunk', offset: off, data });
        setMsg({ ok: true, t: `بيرفع… ${Math.min(99, Math.round(((off + step) / file.size) * 100))}%` });
      }
      await call({ op: 'finish', size: file.size });
      setMsg({ ok: true, t: st?.has_clip ? 'اتبدّل المقطع ✅' : 'اترفع المقطع ✅' });
      setFile(null); setName(''); if (fileRef.current) fileRef.current.value = '';
      await load();
    } catch (e) { setMsg({ ok: false, t: e.message || 'حصل خطأ' }); }
    setBusy(false);
  }

  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🎙️ دخلة المالك العالمية</h2>
      <p className="muted" style={{ marginBottom: 10 }}>
        مقطع واحد خاص بيك إنت كمالك للبوت: لما تدخل أي روم صوتي في أي سيرفر البوت موجود فيه، البوت هيدخل ويشغّله مرة واحدة ويخرج —
        حتى لو إنت مش صاحب السيرفر ده، وبغض النظر عن إعدادات خدمة «صوت الدخول» فيه. لو فيه موسيقى شغالة في السيرفر أو البوت مشغول، الدخلة بتتخطى.
      </p>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 10 }}>{msg.t}</div>}
      {!st ? <div className="empty">بنحمّل…</div> : (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <div>
              <b>تفعيل الدخلة العالمية</b>
              <div className="hint muted" style={{ fontSize: '.8rem' }}>{st.has_clip ? 'مقطعك جاهز وبيتطبق في كل السيرفرات.' : 'ارفع مقطع الأول وبعدين فعّل.'}</div>
            </div>
            <label className="switch"><input type="checkbox" disabled={busy || !st.has_clip} checked={!!st.enabled} onChange={(e) => post({ op: 'set_enabled', enabled: e.target.checked }, e.target.checked ? 'اتفعّلت الدخلة ✅' : 'اتوقّفت الدخلة')} /><span /></label>
          </div>
          {st.has_clip ? (
            <div style={{ padding: '10px 0', borderTop: '1px dashed var(--border)' }}>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <b>🎵 {st.name} <span className="muted" style={{ fontWeight: 400 }}>({st.seconds != null ? `${Number(st.seconds).toFixed(1)} ث` : ''}{st.size ? ` · ${(st.size / 1048576).toFixed(2)} ميجا` : ''})</span></b>
                <button className="btn ghost sm" disabled={busy} onClick={async () => (await ask(`حذف مقطع الدخلة العالمية «${st.name}»؟ الدخلة هتتوقف في كل السيرفرات.`)) && post({ op: 'delete' }, 'اتحذف المقطع')}>🗑️ حذف</button>
              </div>
              <audio controls preload="none" src={`${API}?audio=1`} style={{ width: '100%', maxWidth: 420, margin: '8px 0' }} />
            </div>
          ) : <div className="empty" style={{ marginBottom: 10 }}>مفيش مقطع مرفوع لسه.</div>}
          <div style={{ paddingTop: 10, borderTop: '1px dashed var(--border)' }}>
            <div className="item-grid">
              <div className="field"><label className="lbl">اسم المقطع (اختياري)</label><AxTextInput type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="هيتاخد من اسم الملف لو سبته فاضي" /></div>
              <div className="field"><label className="lbl">{st.has_clip ? 'استبدال المقطع' : 'الملف'} (mp3 / ogg / m4a / wav، حد أقصى 3 دقايق و12 ميجا)</label>
                <input ref={fileRef} type="file" accept="audio/*" onChange={(e) => setFile(e.target.files?.[0] || null)} /></div>
            </div>
            <button className="btn primary" disabled={busy || !file} onClick={upload}>{busy ? 'جارٍ الرفع…' : st.has_clip ? '🔁 رفع واستبدال' : '➕ رفع المقطع'}</button>
          </div>
        </>
      )}
    </AxCard>
  );
}
