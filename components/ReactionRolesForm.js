'use client';
import { AxSelect, AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from './Dialog';

const ST = { pending: 'بانتظار البوت…', running: 'بيتنفّذ…', done: 'تم', error: 'فشل' };

export default function ReactionRolesForm({ guildId, channels, roles, items }) {
  const router = useRouter();
  const [f, setF] = useState({ channel_id: channels[0]?.id || '', message_id: '', emoji: '', role_id: roles[0]?.id || '', mode: 'toggle' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const chName = (id) => channels.find((c) => c.id === id)?.name || id;
  const rName = (id) => roles.find((r) => r.id === id)?.name || id;

  async function poll() { try { const r = await fetch(`/api/guilds/${guildId}/reactionroles`); const j = await r.json(); if (r.ok) setLast(j.last); } catch {} }
  useEffect(() => { poll(); }, []);
  const jobActive = !!last && ['pending', 'running'].includes(last.status);
  useEffect(() => {
    if (!jobActive) return;
    const t = setInterval(() => { if (!document.hidden) poll(); }, 5000);
    const onVis = () => { if (!document.hidden) poll(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [jobActive]);

  async function call(body) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/reactionroles`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: body.action === 'delete' ? 'اتحذف' : 'اتسجّل، البوت بيحط الريأكشن على الرسالة…' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) { router.refresh(); setTimeout(poll, 2500); if (!body.action) setF({ ...f, message_id: '', emoji: '' }); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>ربط ريأكشن برتبة</h2>
        <p className="muted" style={{ marginBottom: 10 }}>اختار رسالة موجودة في روم، وإيموجي، ورتبة. لما حد يضغط الريأكشن ياخد الرتبة، ولما يشيله بتتشال (إلا لو اخترت «إضافة فقط»). رتبة البوت لازم تكون أعلى من الرتبة.</p>
        <div className="item-grid">
          <div className="field"><label className="lbl">الروم</label>
            <AxSelect value={f.channel_id} onChange={(e) => setF({ ...f, channel_id: e.target.value })}>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">ID الرسالة</label><AxTextInput type="text" inputMode="numeric" value={f.message_id} onChange={(e) => setF({ ...f, message_id: e.target.value.replace(/\D/g, '') })} /></div>
          <div className="field"><label className="lbl">الإيموجي (عادي أو من سيرفر البوت)</label><AxTextInput type="text" maxLength={64} placeholder="🎮" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} /></div>
          <div className="field"><label className="lbl">الرتبة</label>
            <AxSelect value={f.role_id} onChange={(e) => setF({ ...f, role_id: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">الوضع</label>
            <AxSelect value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="toggle">ياخد ويتشال بإزالة الريأكشن</option><option value="add_only">إضافة فقط</option></AxSelect></div>
        </div>
        <button className="btn primary" disabled={busy || !f.message_id || !f.emoji || !f.role_id} onClick={() => call(f)}>ربط</button>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
        {last && <div className={`msg ${last.status === 'error' ? 'err' : 'ok'}`} style={{ marginTop: 8 }}>آخر ربط: {ST[last.status] || last.status}{last.result ? ` · ${last.result}` : ''}</div>}
      </AxCard>
      <AxCard className="card">
        <h2>الربط الحالي</h2>
        {!items.length ? <div className="empty">مفيش ربط.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الإيموجي</th><th>الرتبة</th><th>الروم</th><th>الرسالة</th><th>الوضع</th><th /></tr></thead>
            <tbody>{items.map((r) => (
              <tr key={r.id}><td style={{ fontSize: '1.2rem' }}>{r.emoji_raw && r.emoji_raw.includes(':') ? r.emoji_raw : r.emoji}</td><td>{rName(r.role_id)}</td><td>#{chName(r.channel_id)}</td>
                <td><code>{r.message_id}</code></td><td>{r.mode === 'add_only' ? 'إضافة فقط' : 'تبديل'}</td>
                <td><button className="btn sm ghost" disabled={busy} onClick={async () => (await ask('حذف الربط؟ (الريأكشن هتفضل على الرسالة)')) && call({ action: 'delete', id: r.id })}>🗑️</button></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}
