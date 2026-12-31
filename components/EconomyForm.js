'use client';
import { AxNumberInput, AxTable } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';
import MemberPicker from './MemberPicker';

export default function EconomyForm({ guildId }) {
  const [qy, setQy] = useState('');
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [vals, setVals] = useState({});

  async function load(query = qy) {
    setBusy(true);
    try {
      const r = await fetch(`/api/guilds/${guildId}/economy?q=${encodeURIComponent(query.trim())}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, t: j.error || 'حصل خطأ' }); setList([]); } else { setList(j.people || []); setMsg(null); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  useEffect(() => { load(''); }, []);

  async function save(p, field, mode, text, kmode) {
    const key = `${p.id}:${field}:${kmode || mode}`;
    const value = vals[key];
    if (value === undefined || value === '') { setMsg({ ok: false, t: 'اكتب رقم الأول' }); return; }
    if (!(await ask(`${text} (${value}) لـ «${p.name}»؟`))) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/guilds/${guildId}/economy`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: p.id, field, mode, value }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) { setVals({}); await load(); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  const inp = (p, field, mode, ph) => (
    <AxNumberInput type="number" placeholder={ph} value={vals[`${p.id}:${field}:${mode}`] ?? ''} onChange={(e) => setVals({ ...vals, [`${p.id}:${field}:${mode}`]: e.target.value })} style={{ width: 110 }} />
  );
  return (
    <>
      <form className="card" onSubmit={(e) => { e.preventDefault(); load(); }} style={{ marginBottom: 16 }}>
        <div className="field"><label className="lbl">اختار عضو (أو سيبه فاضي لعرض أغنى 25)</label>
          <MemberPicker guildId={guildId} sec="economy" value={[]} onChange={([m]) => { setQy(m.id); load(m.id); }} /></div>
        <button className="btn primary" disabled={busy} onClick={(e) => { e.preventDefault(); setQy(''); load(''); }}>🏆 أغنى 25</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 12 }}>{msg.t}</div>}
      </form>
      {list && (!list.length ? <AxCard className="card empty">مفيش نتايج.</AxCard> : (
        <AxCard className="card"><div className="table-wrap"><AxTable>
          <thead><tr><th>العضو</th><th>الرصيد</th><th>اللفل</th><th>تعديل الرصيد</th><th>تعديل اللفل</th><th>تعديل الـ XP</th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><img src={p.avatar} alt="" width="28" height="28" style={{ borderRadius: '50%' }} /><div><b>{p.name}</b><div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{p.id}</div></div></div></td>
              <td>{Number(p.balance).toLocaleString('en')}</td>
              <td>{p.level} <span className="muted">({p.xp} XP)</span></td>
              <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{inp(p, 'balance', 'add', '+ أو -')}<button className="btn sm" disabled={busy} onClick={() => save(p, 'balance', 'add', 'إضافة/خصم')}>± زوّد</button>{inp(p, 'balance', 'set', 'رصيد جديد')}<button className="btn sm ghost" disabled={busy} onClick={() => save(p, 'balance', 'set', 'ضبط الرصيد')}>ضبط</button></div></td>
              <td><div style={{ display: 'flex', gap: 6 }}>{inp(p, 'level', 'set', 'لفل')}<button className="btn sm ghost" disabled={busy} onClick={() => save(p, 'level', 'set', 'ضبط اللفل (بيصفّر الـ XP)')}>ضبط</button></div></td>
              <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{inp(p, 'xp', 'set', 'XP')}<button className="btn sm ghost" disabled={busy} onClick={() => save(p, 'xp', 'set', 'ضبط الـ XP', 'set')}>ضبط</button><button className="btn sm" disabled={busy} onClick={() => save(p, 'xp', 'add', 'إضافة XP', 'set')}>+ زوّد</button><button className="btn sm ghost" disabled={busy} onClick={() => save(p, 'xp', 'remove', 'خصم XP', 'set')}>− خصم</button></div></td>
            </tr>))}</tbody>
        </AxTable></div></AxCard>
      ))}
    </>
  );
}
