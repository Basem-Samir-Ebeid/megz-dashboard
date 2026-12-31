'use client';
import { AxSelect, AxTextArea } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';

// باني السيرفر بالذكاء الاصطناعي: اوصف بالمصري، شوف الخطة شجرة، أكّد،
// والبوت بينشئ الناقص بالدمج (مفيش حذف ولا تعديل للموجود، ونسخة أمان قبل البدء).
export default function AiBuilder({ guilds }) {
  const [gid, setGid] = useState(guilds[0]?.id || '');
  const [desc, setDesc] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [left, setLeft] = useState(0);
  const timer = useRef(null);
  useEffect(() => () => clearInterval(timer.current), []);

  async function poll(cmdId) {
    for (let i = 0; i < 45; i += 1) {
      await new Promise((r) => setTimeout(r, 2000));
      const r = await fetch(`/api/guilds/${gid}/ai-builder?cmd=${cmdId}`).then((x) => x.json()).catch(() => ({}));
      const c = r.command;
      if (c && (c.status === 'done' || c.status === 'error')) {
        setMsg(c.status === 'done' ? `✅ ${c.result}` : `❌ ${c.result || 'فشل التنفيذ'}`);
        return;
      }
    }
    setMsg('⏳ الأمر اتسجل ولسه بيتنفّذ — حدّث الصفحة بعد شوية وتابع سجل النشاط.');
  }

  async function generate() {
    if (!gid) { setMsg('سجّل دخولك واختار سيرفر الأول.'); return; }
    setBusy('gen'); setMsg(''); setPreview(null);
    const r = await fetch(`/api/guilds/${gid}/ai-builder`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'generate', description: desc }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل التوليد'); return; }
    setPreview(r);
    setLeft(r.confirm_window_seconds || 600);
    clearInterval(timer.current);
    timer.current = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(timer.current); setPreview(null); setMsg('انتهت مهلة التأكيد — ولّد الخطة من جديد.'); return 0; }
      return s - 1;
    }), 1000);
  }

  async function apply() {
    if (!preview) return;
    setBusy('apply');
    const r = await fetch(`/api/guilds/${gid}/ai-builder`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'apply', token: preview.token }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy('');
    clearInterval(timer.current);
    if (!r.ok) { setMsg(r.error || 'فشل التطبيق'); setPreview(null); return; }
    setPreview(null);
    setMsg('⏳ اتسجل طلب التطبيق — البوت بينشئ الناقص دلوقتي…');
    poll(r.command_id);
  }

  const plan = preview?.plan;
  return (
    <div>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>🤖 ابني سيرفرك بالذكاء الاصطناعي</h2>
        <p className="muted">
          اوصف سيرفرك بالمصري زي ما بتتكلم، والذكاء الاصطناعي هيقترح بنية كاملة
          (تصنيفات ورومات ورتب بصلاحيات آمنة — مفيش رتبة Administrator مولّدة أبدًا).
          هتشوف الخطة الأول وتأكّدها، والتطبيق <b>بالدمج</b>: إنشاء الناقص بس، من غير حذف
          أو تعديل أي حاجة موجودة، ونسخة احتياطية من البنية قبل البدء. التطبيق محتاج
          صلاحية Administrator في السيرفر.
        </p>
        {guilds.length ? (
          <label>السيرفر:{' '}
            <AxSelect value={gid} onChange={(e) => { setGid(e.target.value); setPreview(null); }}>
              {guilds.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </AxSelect>
          </label>
        ) : <p className="muted">سجّل دخولك بحساب ديسكورد عشان تبني سيرفرك.</p>}
        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          <label>وصف السيرفر
            <AxTextArea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={1500} rows={4}
              style={{ width: '100%' }}
              placeholder="مثال: سيرفر كلان ببجي موبايل، عايز أقسام للبطولات والتدريب والشات العام والميمز، ورتب للكابتن والمشرفين والعضو المميز، ورومات صوتية للسكوادات…" />
          </label>
          <div>
            <button type="button" className="btn" onClick={generate} disabled={!gid || busy === 'gen'}>
              {busy === 'gen' ? 'جارٍ التوليد…' : '✨ ولّد الخطة'}
            </button>
          </div>
          {msg && <p>{msg}</p>}
        </div>
      </AxCard>

      {plan && (
        <AxCard className="card" style={{ border: '2px solid #f39c12' }}>
          <h3 style={{ marginTop: 0 }}>🌳 خطة «{plan.title}» — فاضل {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} للتأكيد</h3>
          {plan.summary && <p className="muted">{plan.summary}</p>}
          <p>📁 {plan.counts.categories} تصنيف · 💬 {plan.counts.channels} روم · 🎭 {plan.counts.roles} رتبة</p>
          {!!plan.roles.length && (
            <p><b>الرتب:</b> {plan.roles.map((r) => `${r.name}${r.staff ? ' (إدارة)' : ''}`).join('، ')}</p>
          )}
          {plan.categories.map((c) => (
            <div key={c.name} style={{ marginBottom: 8 }}>
              <b>{c.name}</b>
              <ul style={{ margin: '4px 0', paddingInlineStart: 18 }}>
                {c.channels.map((ch) => (
                  <li key={`${ch.type}:${ch.name}`}>
                    {ch.type === 'v' ? '🔊' : '💬'} {ch.name}
                    {ch.mode === 'staff' ? ' 🔒 إدارة' : ch.mode === 'readonly' ? ' 📖 قراءة فقط' : ''}
                    {ch.topic ? <span className="muted"> — {ch.topic}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="muted">الموجود بنفس الاسم في سيرفرك مش هيتلمس. لو الخطة مش عجباك، عدّل الوصف وولّد من جديد.</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={apply} disabled={busy === 'apply'}>
              {busy === 'apply' ? 'جارٍ التسجيل…' : '✅ أكّد وابنِ بالدمج'}
            </button>
            <button type="button" className="btn sm" onClick={() => { clearInterval(timer.current); setPreview(null); }}>
              إلغاء
            </button>
          </div>
        </AxCard>
      )}
    </div>
  );
}
