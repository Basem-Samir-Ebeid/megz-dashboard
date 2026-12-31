'use client';
import { AxNumberInput, AxSelect, AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

const ST = { pending: 'بانتظار البوت…', running: 'بيتنفّذ…', done: 'تم', error: 'فشل' };

export default function GiveawaysForm({ guildId, channels }) {
  const [f, setF] = useState({ channel_id: channels[0]?.id || '', prize: '', value: 1, unit: 1440, winners: 1, mode: 'button' });
  const [items, setItems] = useState([]);
  const [last, setLast] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const chName = (id) => channels.find((c) => c.id === id)?.name || id;

  async function load() { try { const r = await fetch(`/api/guilds/${guildId}/giveaways`); const j = await r.json(); if (r.ok) { setItems(j.items); setLast(j.last); } } catch {} }
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 30000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  async function post(body) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/giveaways`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'اتبعت للبوت ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) setTimeout(load, 2500);
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  const create = () => post({ channel_id: f.channel_id, prize: f.prize, minutes: Number(f.value) * Number(f.unit), winners: f.winners, mode: f.mode });
  const state = (g) => (g.cancelled ? ['اتلغى', ''] : g.ended ? ['انتهى', ''] : ['شغال', 'green']);

  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إنشاء قيف أواي</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الجائزة</label><AxTextInput type="text" maxLength={200} value={f.prize} onChange={(e) => setF({ ...f, prize: e.target.value })} /></div>
          <div className="field"><label className="lbl">الروم</label>
            <AxSelect value={f.channel_id} onChange={(e) => setF({ ...f, channel_id: e.target.value })}>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">المدة</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <AxNumberInput type="number" min="1" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
              <AxSelect value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}><option value={1}>دقيقة</option><option value={60}>ساعة</option><option value={1440}>يوم</option></AxSelect>
            </div></div>
          <div className="field"><label className="lbl">عدد الفايزين (حتى 20)</label><AxNumberInput type="number" min="1" max="20" value={f.winners} onChange={(e) => setF({ ...f, winners: e.target.value })} /></div>
          <div className="field"><label className="lbl">طريقة المشاركة</label>
            <AxSelect value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="button">زر «دخول / انسحاب»</option><option value="reaction">ريأكشن 🎉</option></AxSelect></div>
        </div>
        <div className="hint">السحب بيخلص تلقائيًا في الميعاد والبوت بيختار فايزين عشوائيين وبيعلن في الروم. رسائل البدء والانتهاء المخصصة من خدمة «قيف اواي» بتتطبق. ريأكشن 🎉 محتاج تحديث index.js على البوت.</div>
        <button className="btn primary" disabled={busy || !f.prize || !f.channel_id} onClick={create}>إنشاء</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
        {last && <div className={`msg ${last.status === 'error' ? 'err' : 'ok'}`} style={{ marginTop: 8 }}>آخر أمر: {ST[last.status] || last.status}{last.result ? ` · ${last.result}` : ''}</div>}
      </AxCard>
      <AxCard className="card">
        <h2>السحوبات</h2>
        {!items.length ? <div className="empty">مفيش سحوبات.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>الجائزة</th><th>الروم</th><th>مشاركين</th><th>الفايزين</th><th>الحالة</th><th /></tr></thead>
            <tbody>{items.map((g) => (
              <tr key={g.id}><td>{g.id}</td><td>{g.prize}</td><td>#{chName(g.channel_id)}</td><td>{g.entries}</td><td>{g.winners}</td>
                <td><span className={`badge ${state(g)[1]}`}>{state(g)[0]}</span><div className="muted" style={{ fontSize: '.75rem' }}>{g.ended ? (g.winners_list || '') : new Date(g.ends_at).toLocaleString('ar-EG')}</div></td>
                <td><div className="item-actions" style={{ marginTop: 0 }}>
                  {!g.ended && <button className="btn sm primary" disabled={busy} onClick={async () => (await ask('إنهاء السحب واختيار الفايزين دلوقتي؟')) && post({ action: 'end', id: g.id })}>إنهاء الآن</button>}
                  {!g.ended && <button className="btn sm ghost" disabled={busy} onClick={async () => (await ask('إلغاء السحب من غير فايزين؟')) && post({ action: 'cancel', id: g.id })}>إلغاء</button>}
                  {g.ended && !g.cancelled && <button className="btn sm" disabled={busy} onClick={() => post({ action: 'reroll', id: g.id })}>🔄 فايز جديد</button>}
                </div></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}
