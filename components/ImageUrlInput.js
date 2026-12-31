'use client';
import { AxTextInput, AxHiddenFileInput } from './AstryxFields';
import { useRef, useState } from 'react';

const MAX_SIDE = 1024;

// بيصغّر الصورة في المتصفح (إلا الـ GIF عشان الحركة) ويرجّع data URL
async function prepare(file) {
  if (!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) throw new Error('الصورة لازم تكون PNG أو JPG أو GIF أو WEBP.');
  const read = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(blob); });
  if (file.type === 'image/gif') {
    if (file.size > 1.5 * 1024 * 1024) throw new Error('الـ GIF أكبر من 1.5MB.');
    return read(file);
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('معرفتش أقرا الصورة.')); i.src = url; });
    const r = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * r)); c.height = Math.max(1, Math.round(img.height * r));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.88));
    if (!blob) throw new Error('فشل تصغير الصورة.');
    if (blob.size > 1.8 * 1024 * 1024) throw new Error('الصورة كبيرة حتى بعد التصغير.');
    return read(blob);
  } finally { URL.revokeObjectURL(url); }
}

export default function ImageUrlInput({ guildId, value, onChange, placeholder, label, hint }) {
  const file = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr(''); setBusy(true);
    try {
      const dataUrl = await prepare(f);
      const r = await fetch(`/api/guilds/${guildId}/upload`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.error || 'فشل الرفع.');
      onChange(j.url);
    } catch (ex) { setErr(ex.message || 'فشل الرفع.'); }
    setBusy(false);
  }

  return (
    <div className="field">
      {label && <label className="lbl">{label}</label>}
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, flexWrap: 'wrap' }}>
        <AxTextInput type="text" maxLength={500} placeholder={placeholder || 'رابط صورة (https)'} value={value || ''} onChange={(e) => onChange(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
        <button type="button" className="btn sm" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'بيرفع…' : '📁 اختيار من الجهاز'}</button>
        {value && <button type="button" className="btn sm ghost" onClick={() => onChange('')}>إزالة</button>}
        <AxHiddenFileInput ref={file} accept="image/png,image/jpeg,image/gif,image/webp" onChange={onFile} aria-label="اختيار صورة من الجهاز" />
      </div>
      {/^https?:\/\//.test(value || '') && <img src={value} alt="" className="img-prev" style={{ maxHeight: 120, marginTop: 6 }} />}
      {hint && <div className="hint">{hint}</div>}
      {err && <div className="msg err">{err}</div>}
    </div>
  );
}
