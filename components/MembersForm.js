'use client';
import { AxNumberInput, AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { ask } from './Dialog';
import MemberPicker from './MemberPicker';
import BansList from './BansList';

export default function MembersForm({ guildId }) {
  const [qy, setQy] = useState('');
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [mins, setMins] = useState(60);
  const [hours, setHours] = useState(24);

  async function search(e, over, soft) {
    e?.preventDefault?.(); setMsg(null); setBusy(true);
    const id = (over || qy).trim();
    const known = list?.find((x) => x.id === id);
    try {
      const get = async (q) => { const r = await fetch(`/api/guilds/${guildId}/members?q=${encodeURIComponent(q)}`); return { r, j: await r.json().catch(() => ({})) }; };
      let { r, j } = await get(id);
      // احتياطي: لو البحث بالـ ID فشل لعضو اتختار من القايمة، نبحث باسمه ونطابق الـ ID
      if (!r.ok && known && known.username && known.username.length >= 2) {
        const b = await get(known.username);
        const f = b.r.ok ? (b.j.members || []).find((x) => x.id === id) : null;
        if (f) { r = b.r; j = { members: [f] }; }
        else { setBusy(false); return; } // الصف المختار فاضل ظاهر
      }
      if (!r.ok) { if (!soft) { setMsg({ ok: false, t: j.error || 'حصل خطأ' }); setList([]); } } else setList(j.members || []);
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  async function act(m, action, text) {
    if (!(await ask(`${text} «${m.name}»؟`))) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/members`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, user_id: m.id, reason, minutes: mins, hours }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) search();
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  const until = (m) => (m.timeout_until && new Date(m.timeout_until) > new Date() ? new Date(m.timeout_until).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : null);
  return (
    <>
      <form className="card" onSubmit={search} style={{ marginBottom: 16 }}>
        <div className="item-grid">
          <div className="field"><label className="lbl">اختار عضو</label><MemberPicker guildId={guildId} sec="members" value={[]} onChange={([m]) => { if (!m) return; setMsg(null); setQy(m.id); setList([{ ...m, bot: false }]); search(null, m.id, true); }} /></div>
          <div className="field"><label className="lbl">السبب (اختياري)</label><AxTextInput type="text" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></div>
          <div className="field"><label className="lbl">مدة التايم آوت (دقايق)</label><AxNumberInput type="number" min="1" max="40320" value={mins} onChange={(e) => setMins(e.target.value)} /></div>
          <div className="field"><label className="lbl">مدة الحظر المؤقت (ساعات)</label><AxNumberInput type="number" min="1" max="8760" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
        </div>
        <button className="btn primary" disabled={busy || !qy.trim()}>🔄 تحديث</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 12 }}>{msg.t}</div>}
      </form>
      {list && (!list.length ? <AxCard className="card empty">مفيش نتايج.</AxCard> : (
        <AxCard className="card"><div className="table-wrap"><AxTable>
          <thead><tr><th>العضو</th><th>دخل في</th><th>إجراءات</th></tr></thead>
          <tbody>{list.map((m) => (
            <tr key={m.id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><img src={m.avatar} alt="" width="32" height="32" style={{ borderRadius: '50%' }} /><div><b>{m.name}</b>{m.bot ? ' 🤖' : ''}<div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{m.username} · {m.id}</div></div></div>{until(m) && <div className="badge red" style={{ marginTop: 4 }}>تايم آوت لحد {until(m)}</div>}</td>
              <td className="muted">{m.joined_at ? new Date(m.joined_at).toLocaleDateString('ar-EG') : '—'}</td>
              <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <a className="btn sm ghost" href={`/dashboard/${guildId}/profile?u=${m.id}`}>🪪 الملف</a>
                <button className="btn sm ghost" disabled={busy} onClick={() => act(m, 'timeout', `تايم آوت ${mins} دقيقة لـ`)}>⏳ تايم آوت</button>
                {until(m) && <button className="btn sm ghost" disabled={busy} onClick={() => act(m, 'untimeout', 'فك التايم آوت عن')}>🔓 فك</button>}
                <button className="btn sm ghost" disabled={busy} onClick={() => act(m, 'kick', 'طرد')}>👢 طرد</button>
                <button className="btn sm ghost" disabled={busy} onClick={() => act(m, 'tempban', `حظر مؤقت ${hours} ساعة لـ`)}>⏱️ حظر مؤقت</button>
                <button className="btn sm ghost" disabled={busy} onClick={() => act(m, 'ban', '⚠️ حظر')}>🔨 حظر</button>
              </div></td>
            </tr>))}</tbody>
        </AxTable></div></AxCard>
      ))}
      <BansList guildId={guildId} />
    </>
  );
}
