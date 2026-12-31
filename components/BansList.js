'use client';
import { AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useMemo, useState } from 'react';
import { ask } from './Dialog';

export default function BansList({ guildId }) {
  const [bans, setBans] = useState(null);
  const [trunc, setTrunc] = useState(false);
  const [qy, setQy] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');

  async function load() {
    setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/bans`, { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, t: j.error || 'حصل خطأ' }); setBans([]); } else { setBans(j.bans || []); setTrunc(!!j.truncated); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); setBans([]); }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  async function unban(b) {
    if (!(await ask(`فك الحظر عن «${b.name}»؟`))) return;
    setBusy(b.id); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/bans`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: b.id, name: b.name }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setBans((l) => l.filter((x) => x.id !== b.id)); setMsg({ ok: true, t: `تم فك الحظر عن ${b.name} ✅` }); } else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy('');
  }

  const n = qy.trim().toLowerCase();
  const shown = useMemo(() => (bans || []).filter((b) => !n || b.name.toLowerCase().includes(n) || b.username.toLowerCase().includes(n) || b.id.includes(n) || (b.reason || '').toLowerCase().includes(n)), [bans, n]);

  return (
    <AxCard className="card" style={{ marginTop: 16 }}>
      <div className="row" style={{ marginBottom: 10, gap: 8 }}>
        <h2 style={{ margin: 0 }}>🚫 المحظورين{bans ? ` (${bans.length})` : ''}</h2>
        <button type="button" className="btn sm ghost" onClick={() => { setBans(null); load(); }}>🔄 تحديث</button>
      </div>
      <div className="field"><AxTextInput type="text" value={qy} placeholder="ابحث بالاسم أو الـ ID أو السبب" onChange={(e) => setQy(e.target.value)} /></div>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ margin: '10px 0' }}>{msg.t}</div>}
      {trunc && <div className="muted" style={{ marginBottom: 8 }}>معروض أول 10000 محظور.</div>}
      {bans === null ? <div className="empty">بيحمّل…</div> : !shown.length ? <div className="empty">{bans.length ? 'مفيش نتايج.' : 'مفيش محظورين 🎉'}</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>المستخدم</th><th>السبب</th><th></th></tr></thead>
          <tbody>{shown.slice(0, 300).map((b) => (
            <tr key={b.id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <img src={b.avatar} alt="" width="32" height="32" style={{ borderRadius: '50%' }} />
                <div><b>{b.name}</b>{b.bot ? ' 🤖' : ''}<div className="muted" dir="ltr" style={{ fontSize: 12 }}>{b.username} · {b.id}</div></div>
              </div></td>
              <td className="muted">{b.reason || '—'}{b.until ? <div>⏱️ بيتفك: {new Date(b.until).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</div> : null}</td>
              <td><button type="button" className="btn sm ghost" disabled={busy === b.id} onClick={() => unban(b)}>🔓 فك الحظر</button></td>
            </tr>))}</tbody>
        </AxTable></div>
      )}
      {shown.length > 300 && <div className="muted" style={{ marginTop: 8 }}>معروض أول 300، استخدم البحث.</div>}
    </AxCard>
  );
}
