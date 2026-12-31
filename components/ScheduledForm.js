'use client';
import { AxSelect, AxTable, AxTextArea, AxTextInput, AxDateTimeInput, AxColorInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';
import MessagePreview from './MessagePreview';

const REP = { none: 'مرة واحدة', daily: 'يوميًا', weekly: 'أسبوعيًا' };
const ST = { active: ['مجدولة', ''], running: ['بتتبعت', ''], done: ['اتبعتت', 'green'], error: ['فشلت', 'red'] };

export default function ScheduledForm({ guildId, channels }) {
  const [f, setF] = useState({ channel_id: channels[0]?.id || '', content: '', title: '', description: '', color: '#6c63ff', when: '', repeat: 'none' });
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const chName = (id) => channels.find((c) => c.id === id)?.name || id;

  async function load() { try { const r = await fetch(`/api/guilds/${guildId}/scheduled`); const j = await r.json(); if (j.items) setList(j.items); } catch {} }
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 60000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  async function post(body) {
    const r = await fetch(`/api/guilds/${guildId}/scheduled`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: r.ok, j: await r.json().catch(() => ({})) };
  }
  async function add() {
    setBusy(true); setMsg(null);
    try {
      if (!f.when) { setMsg({ ok: false, t: 'اختار التاريخ والوقت' }); setBusy(false); return; }
      const { ok, j } = await post({ channel_id: f.channel_id, content: f.content, title: f.title, description: f.description, color: f.color, run_at: new Date(f.when).toISOString(), repeat: f.repeat });
      setMsg(ok ? { ok: true, t: 'اتجدولت ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (ok) { setF({ ...f, content: '', title: '', description: '' }); load(); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>جدولة رسالة جديدة</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الروم</label>
            <AxSelect value={f.channel_id} onChange={(e) => setF({ ...f, channel_id: e.target.value })}>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">التاريخ والوقت (بتوقيت جهازك)</label><AxDateTimeInput type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></div>
          <div className="field"><label className="lbl">التكرار</label>
            <AxSelect value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value })}>{Object.entries(REP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</AxSelect></div>
        </div>
        <div className="field"><label className="lbl">نص الرسالة</label><AxTextArea maxLength={1900} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></div>
        <h3 className="sec">إمبد (اختياري)</h3>
        <div className="item-grid">
          <div className="field"><label className="lbl">العنوان</label><AxTextInput type="text" maxLength={250} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="field"><label className="lbl">اللون</label><AxColorInput type="color" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></div>
        </div>
        <div className="field"><label className="lbl">الوصف</label><AxTextArea maxLength={3500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div className="hint">المنشن (@everyone والرتب) متعطّل. البوت بيفحص كل 20 ثانية تقريبًا، فالإرسال ممكن يتأخر لحد نص دقيقة.</div>
        <MessagePreview content={f.content} title={f.title} description={f.description} color={f.color} channel={chName(f.channel_id)} />
        <button className="btn primary" disabled={busy || !f.channel_id} onClick={add}>{busy ? 'بيحفظ…' : 'جدولة'}</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
      </AxCard>
      <AxCard className="card">
        <h2>الرسائل المجدولة</h2>
        {!list.length ? <div className="empty">مفيش رسائل مجدولة.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الروم</th><th>الرسالة</th><th>الميعاد</th><th>التكرار</th><th>الحالة</th><th /></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id}><td>#{chName(r.channel_id)}</td>
                <td style={{ maxWidth: 260 }}>{(r.content || r.embed?.title || r.embed?.description || '').slice(0, 80)}</td>
                <td>{new Date(r.run_at).toLocaleString('ar-EG')}</td><td>{REP[r.repeat] || r.repeat}</td>
                <td><span className={`badge ${ST[r.status]?.[1] || ''}`}>{ST[r.status]?.[0] || r.status}</span>{r.result && r.status !== 'active' ? <div className="muted" style={{ fontSize: '.75rem' }}>{r.result}</div> : null}</td>
                <td>{r.status === 'active' && <button className="btn sm ghost" onClick={async () => (await ask('إلغاء الرسالة؟')) && post({ action: 'cancel', id: r.id }).then(load)}>🗑️</button>}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}
