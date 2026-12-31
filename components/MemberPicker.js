'use client';
import { AxCheckbox, AxTextInput } from './AstryxFields';
import { useRef, useState } from 'react';

// اختيار عضو/أعضاء بالاسم مع صورة. multi=true: شيك بوكس + تحديد الكل + مسح + شيبس.
// value: [{id,name,username,avatar}] | onChange(newValue). في الوضع الفردي onChange بيتنادى بعضو واحد ويقفل القايمة.
export default function MemberPicker({ guildId, sec = 'manager', multi = false, max = 25, value = [], onChange, placeholder, allowId = false }) {
  const [qy, setQy] = useState('');
  const [all, setAll] = useState(null);
  const [trunc, setTrunc] = useState(false);
  const [found, setFound] = useState([]);
  const [dd, setDd] = useState(false);
  const [err, setErr] = useState('');
  const timer = useRef(null);
  const base = `/api/guilds/${guildId}/memberlist?sec=${sec}`;

  async function openDd() {
    setDd(true);
    if (all) return;
    try {
      const r = await fetch(`${base}`); const j = await r.json();
      if (r.ok) { setAll(j.members || []); setTrunc(!!j.truncated); setErr(''); } else { setAll([]); setErr(j.error || 'تعذّر تحميل الأعضاء'); }
    } catch { setAll([]); setErr('مشكلة في الاتصال'); }
  }
  function search(v) {
    setQy(v); clearTimeout(timer.current);
    const t = v.trim();
    const isId = /^\d{17,20}$/.test(t);
    if (!(trunc || isId) || (t.length < 2 && !isId)) { setFound([]); return; }
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`${base}&q=${encodeURIComponent(t)}`); const j = await r.json(); setFound(r.ok ? j.members || [] : []); } catch {}
    }, 350);
  }
  const has = (id) => value.some((x) => x.id === id);
  function pick(m) {
    if (!multi) { onChange([m]); setDd(false); setQy(''); setFound([]); return; }
    if (has(m.id)) onChange(value.filter((x) => x.id !== m.id));
    else if (value.length >= max) setErr(`الحد الأقصى ${max} عضو.`);
    else { setErr(''); onChange([...value, m]); }
  }
  const needle = qy.trim().toLowerCase();
  const base0 = (all || []).filter((m) => !needle || m.name.toLowerCase().includes(needle) || m.username.toLowerCase().includes(needle) || m.id === needle);
  const shown = [...base0, ...found.filter((m) => !base0.some((x) => x.id === m.id))].slice(0, 300);
  const idRow = allowId && /^\d{17,20}$/.test(qy.trim()) && !shown.some((m) => m.id === qy.trim()) ? { id: qy.trim(), name: qy.trim(), username: 'ID', avatar: '' } : null;
  function selectAll() {
    const add = shown.filter((m) => !has(m.id));
    const room = max - value.length;
    onChange([...value, ...add.slice(0, room)]);
    if (add.length > room) setErr(`اتحدد أول ${max} بس (الحد الأقصى).`);
  }
  return (
    <div>
      {multi && value.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {value.map((m) => (
            <span key={m.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '3px 8px', border: '1px solid var(--border)', borderRadius: 999, fontSize: '.85rem' }}>
              {m.avatar ? <img src={m.avatar} alt="" width={18} height={18} style={{ borderRadius: '50%' }} /> : null}{m.name}
              <button type="button" aria-label="شيل" onClick={() => pick(m)} style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit', padding: 0 }}>✕</button>
            </span>
          ))}
        </div>
      )}
      <AxTextInput type="text" value={qy} placeholder={placeholder || (multi ? 'اختار أعضاء أو ابحث بالاسم / الـ ID…' : 'اختار عضو أو ابحث بالاسم / الـ ID…')} onFocus={openDd} onChange={(e) => { if (!dd) openDd(); search(e.target.value); }} />
      {dd && (
        <div style={{ marginTop: 6, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
          <div className="row" style={{ padding: '6px 12px', borderBottom: '1px solid var(--border)', gap: 8 }}>
            <span className="muted">{all === null ? 'بيحمّل…' : `${shown.length} عضو`}{trunc ? ' (أول 5000، اكتب للبحث)' : ''}</span>
            <span style={{ display: 'flex', gap: 6 }}>
              {multi && <button type="button" className="btn ghost sm" onClick={selectAll}>تحديد الكل</button>}
              {multi && <button type="button" className="btn ghost sm" onClick={() => onChange([])}>مسح</button>}
              <button type="button" className="btn sm" onClick={() => setDd(false)}>{multi ? 'تم' : 'قفل'}</button>
            </span>
          </div>
          {err && <div className="msg err" style={{ margin: 8 }}>{err}</div>}
          <div style={{ maxHeight: 280, overflowY: 'auto' }}>
            {all !== null && !shown.length && !idRow && <div className="empty" style={{ padding: 12 }}>مفيش نتايج.</div>}
            {[...(idRow ? [idRow] : []), ...shown].map((m) => (
              <label key={m.id} className="row" onClick={multi ? undefined : (e) => { e.preventDefault(); pick(m); }} style={{ padding: '7px 12px', cursor: 'pointer', borderBottom: '1px dashed var(--border)' }}>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {multi && <AxCheckbox type="checkbox" checked={has(m.id)} onChange={() => pick(m)} />}
                  {m.avatar ? <img src={m.avatar} alt="" width={24} height={24} style={{ borderRadius: '50%' }} /> : <span style={{ width: 24 }} />}
                  <span>{m.name}{m.username === 'ID' ? ' (استخدم الـ ID)' : ''}</span>
                </span><span className="muted">@{m.username}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
