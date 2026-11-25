'use client';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

const ST = { pending: 'بانتظار البوت…', running: 'بيتنفّذ…', done: 'تمت', error: 'فشلت' };

export default function BackupRestore({ guildId, backups }) {
  const [cmd, setCmd] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() { try { const r = await fetch(`/api/guilds/${guildId}/backups`); const j = await r.json(); if (r.ok) setCmd(j.commands?.[0] || null); } catch {} }
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, []);

  async function go(action, id) {
    if (action === 'restore' && !(await ask('هيرجّع الرتب والرومات الناقصة بس (مفيش حاجة هتتحذف أو تتعدّل). متأكد؟'))) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/backups`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, backup_id: id }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || 'حصل خطأ'); else setTimeout(load, 1500);
    } catch { setErr('مشكلة في الاتصال'); }
    setBusy(false);
  }
  const running = cmd && ['pending', 'running'].includes(cmd.status);
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>♻️ استعادة الناقص من نسخة</h2>
      <p className="muted" style={{ marginBottom: 10 }}>بتضيف الرتب والرومات اللي اتحذفت (بالاسم) من النسخة. مبتحذفش ومبتعدّلش أي حاجة موجودة. اعمل «معاينة» الأول.</p>
      {!backups.length ? <div className="empty">مفيش نسخ.</div> : (
        <div className="table-wrap"><table><tbody>
          {backups.map((b) => (
            <tr key={b.id}><td>#{b.id}</td><td className="muted">{new Date(b.created_at).toLocaleString('ar-EG')}</td>
              <td><div className="item-actions" style={{ marginTop: 0 }}>
                <button className="btn sm" disabled={busy || running} onClick={() => go('preview', b.id)}>معاينة</button>
                <button className="btn sm primary" disabled={busy || running} onClick={() => go('restore', b.id)}>استعادة الناقص</button>
              </div></td></tr>
          ))}
        </tbody></table></div>
      )}
      {err && <div className="msg err" style={{ marginTop: 8 }}>{err}</div>}
      {cmd && (
        <div className={`msg ${cmd.status === 'error' ? 'err' : 'ok'}`} style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>
          <b>{cmd.kind === 'backup_restore' ? 'استعادة' : 'معاينة'} النسخة #{cmd.payload?.backup_id}: {ST[cmd.status] || cmd.status}</b>
          {cmd.result ? `\n${cmd.result}` : ''}
        </div>
      )}
    </div>
  );
}
