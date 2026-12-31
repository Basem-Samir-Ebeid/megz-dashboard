'use client';
import { AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from './Dialog';
import MemberPicker from './MemberPicker';

// سجل تحذيرات الأعضاء مع إضافة/حذف (rows: id,user_id,user_name,mod_name,reason,at,counts)
export default function WarningsLog({ guildId, rows, counts }) {
  const router = useRouter();
  const [f, setF] = useState('');
  const [add, setAdd] = useState({ user_id: '', reason: '' });
  const [addName, setAddName] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function call(body, okText) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/warnings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setMsg({ ok: true, t: okText }); router.refresh(); return true; }
      setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    finally { setBusy(false); }
    return false;
  }
  const q = f.trim().toLowerCase();
  const list = q ? rows.filter((r) => `${r.user_id} ${r.user_name} ${r.reason || ''}`.toLowerCase().includes(q)) : rows;
  return (
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h2>📋 سجل التحذيرات</h2>
      <div className="item-grid">
        <div className="field"><label className="lbl">العضو</label>
          {add.user_id && <div className="row" style={{ padding: '4px 0' }}><span>{addName || add.user_id}</span><button type="button" className="btn ghost sm" onClick={() => { setAdd({ ...add, user_id: '' }); setAddName(''); }}>تغيير</button></div>}
          {!add.user_id && <MemberPicker guildId={guildId} sec="moderation" allowId value={[]} onChange={([m]) => { setAdd({ ...add, user_id: m.id }); setAddName(m.name); }} />}</div>
        <div className="field"><label className="lbl">السبب</label><AxTextInput type="text" maxLength={200} value={add.reason} onChange={(e) => setAdd({ ...add, reason: e.target.value })} /></div>
      </div>
      <button className="btn primary" disabled={busy || !add.user_id.trim() || !add.reason.trim()} onClick={async () => { if (await call({ op: 'add', ...add }, 'تم تسجيل التحذير')) setAdd({ user_id: '', reason: '' }); }}>⚠️ سجّل تحذير</button>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
      <div className="field" style={{ marginTop: 14 }}><label className="lbl">بحث (اسم / ID / سبب)</label><AxTextInput type="text" value={f} onChange={(e) => setF(e.target.value)} /></div>
      {!list.length ? <div className="empty">مفيش تحذيرات.</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>العضو</th><th>إجمالي</th><th>السبب</th><th>بواسطة</th><th>الوقت</th><th /></tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.id}>
              <td>{r.user_name}<div className="muted" dir="ltr" style={{ fontSize: '.72rem', textAlign: 'start' }}>{r.user_id}</div></td>
              <td><span className="badge">{counts[r.user_id] || 1}</span></td>
              <td>{r.reason}</td><td>{r.mod_name}</td><td className="muted">{r.ago}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="btn sm ghost" disabled={busy} onClick={async () => (await ask('حذف التحذير ده؟')) && call({ op: 'delete', id: r.id }, 'اتحذف')}>🗑️</button>{' '}
                <button className="btn sm ghost" disabled={busy} onClick={async () => (await ask('مسح كل تحذيرات العضو ده؟')) && call({ op: 'clear', user_id: r.user_id }, 'اتمسحت تحذيرات العضو')}>مسح الكل</button>
              </td>
            </tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </AxCard>
  );
}
