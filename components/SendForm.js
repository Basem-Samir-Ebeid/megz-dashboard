'use client';
import { AxSelect, AxTable, AxTextArea, AxTextInput, AxColorInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import MessagePreview from './MessagePreview';

const ST = { pending: ['بانتظار البوت', ''], running: ['بيتنفّذ', ''], done: ['اتنفّذ', 'green'], error: ['فشل', 'red'] };
const KIND = { send_message: 'رسالة' };

export default function SendForm({ guildId, channels }) {
  const [f, setF] = useState({ channel_id: channels[0]?.id || '', content: '', title: '', description: '', color: '#6c63ff' });
  const [msg, setMsg] = useState(null);
  const chName = (id) => channels.find((c) => c.id === id)?.name || '';
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState([]);

  async function load() {
    try { const r = await fetch(`/api/guilds/${guildId}/send`); const j = await r.json(); if (j.commands) setList(j.commands); } catch {}
  }
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 30000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  async function watch(id) {
    for (let i = 0; i < 25; i++) {
      await new Promise((res) => setTimeout(res, 1000));
      try {
        const r = await fetch(`/api/guilds/${guildId}/send`); const j = await r.json();
        if (j.commands) setList(j.commands);
        const c = (j.commands || []).find((x) => x.id === id);
        if (c && c.status === 'done') { setMsg({ ok: true, t: `${c.result || 'اتبعت'} ✅` }); return; }
        if (c && c.status === 'error') { setMsg({ ok: false, t: `فشل الإرسال: ${c.result || 'سبب غير معروف'}` }); return; }
      } catch {}
    }
    setMsg({ ok: false, t: 'البوت لسه مخدش الأمر. تأكد إنه شغال (صحة البوت) وإن ملف الجسر متثبت.' });
  }

  async function send() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel_id: f.channel_id, content: f.content, embed: { title: f.title, description: f.description, color: f.color } }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'اتبعت للبوت، بستنى التنفيذ…' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) { setF({ ...f, content: '', title: '', description: '' }); load(); watch(j.id); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إرسال رسالة من البوت</h2>
        <div className="field"><label className="lbl">الروم</label>
          <AxSelect value={f.channel_id} onChange={(e) => setF({ ...f, channel_id: e.target.value })}>
            {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
          </AxSelect></div>
        <div className="field"><label className="lbl">نص الرسالة</label>
          <AxTextArea maxLength={1900} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></div>
        <h3 className="sec">إمبد (اختياري)</h3>
        <div className="item-grid">
          <div className="field"><label className="lbl">العنوان</label><AxTextInput type="text" maxLength={250} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="field"><label className="lbl">اللون</label><AxColorInput type="color" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></div>
        </div>
        <div className="field"><label className="lbl">الوصف</label>
          <AxTextArea maxLength={3500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div className="hint">المنشن (@everyone و@here والرتب) بيتعطّل في الرسايل دي.</div>
        <MessagePreview content={f.content} title={f.title} description={f.description} color={f.color} channel={chName(f.channel_id)} />
        <button className="btn primary" disabled={busy || !f.channel_id} onClick={send}>{busy ? 'بيبعت…' : 'إرسال'}</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
      </AxCard>
      <AxCard className="card">
        <h2>آخر الأوامر</h2>
        {!list.length ? <div className="empty">مفيش أوامر لسه.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>النوع</th><th>الحالة</th><th>النتيجة</th><th>الوقت</th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}><td>{c.id}</td><td>{KIND[c.kind] || c.kind}</td>
                <td><span className={`badge ${ST[c.status]?.[1] || ''}`}>{ST[c.status]?.[0] || c.status}</span></td>
                <td>{c.result}</td><td>{new Date(c.created_at).toLocaleString('ar-EG')}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}
