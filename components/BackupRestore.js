'use client';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

const ST = { pending: 'بانتظار البوت…', running: 'بيتنفّذ…', done: 'تمت', error: 'فشلت' };

export default function BackupRestore({ guildId, backups }) {
  const [cmd, setCmd] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState(() => Object.fromEntries((backups || []).filter((b) => b.code).map((b) => [b.id, b.code])));
  const [applySettings, setApplySettings] = useState(false);
  const [tplCode, setTplCode] = useState('');

  async function load() { try { const r = await fetch(`/api/guilds/${guildId}/backups`); const j = await r.json(); if (r.ok) setCmd(j.commands?.[0] || null); } catch {} }
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, []);

  async function post(body) {
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/backups`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || 'حصل خطأ'); return null; }
      setTimeout(load, 1500);
      return j;
    } catch { setErr('مشكلة في الاتصال'); return null; }
    finally { setBusy(false); }
  }

  async function go(action, id) {
    if (action === 'restore') {
      const extra = applySettings ? ' وهيتم تطبيق إعدادات البوت من النسخة فوق إعداداتك الحالية.' : '';
      if (!(await ask(`هيرجّع الرتب والرومات الناقصة بس (مفيش حاجة هتتحذف أو تتعدّل).${extra} متأكد؟`))) return;
    }
    await post({ action, backup_id: id, ...(action === 'restore' && applySettings ? { apply_settings: true } : {}) });
  }

  async function makeCode(id) {
    const j = await post({ action: 'code', backup_id: id });
    if (j?.code) setCodes((c) => ({ ...c, [id]: j.code }));
  }

  async function goCode(action) {
    const code = tplCode.trim();
    if (!code) { setErr('اكتب كود القالب الأول'); return; }
    if (action === 'restore' && !(await ask('هيتم نسخ هيكل وإعدادات سيرفر تاني لهنا. الاستعادة بتضيف الناقص بس ومبتحذفش حاجة موجودة، والإعدادات هتتكتب فوق إعداداتك الحالية. متأكد؟'))) return;
    await post({ action, code });
  }
  const running = cmd && ['pending', 'running'].includes(cmd.status);
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>♻️ استعادة الناقص من نسخة</h2>
      <p className="muted" style={{ marginBottom: 10 }}>بتضيف الرتب والرومات اللي اتحذفت (بالاسم) من النسخة. مبتحذفش ومبتعدّلش أي حاجة موجودة. اعمل «معاينة» الأول.</p>
      {!backups.length ? <div className="empty">مفيش نسخ.</div> : (
        <>
          <div className="table-wrap"><table><tbody>
            {backups.map((b) => (
              <tr key={b.id}><td>#{b.id}</td><td className="muted">{new Date(b.created_at).toLocaleString('ar-EG')}</td>
                <td>{codes[b.id]
                  ? <code title="كود القالب — انسخه وشاركه" style={{ userSelect: 'all' }}>{codes[b.id]}</code>
                  : <button className="btn sm ghost" disabled={busy} onClick={() => makeCode(b.id)}>🔗 إنشاء كود قالب</button>}</td>
                <td><div className="item-actions" style={{ marginTop: 0 }}>
                  <button className="btn sm" disabled={busy || running} onClick={() => go('preview', b.id)}>معاينة</button>
                  <button className="btn sm primary" disabled={busy || running} onClick={() => go('restore', b.id)}>استعادة الناقص</button>
                </div></td></tr>
            ))}
          </tbody></table></div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontSize: '.9rem' }}>
            <input type="checkbox" checked={applySettings} onChange={(e) => setApplySettings(e.target.checked)} />
            تطبيق إعدادات البوت كمان عند الاستعادة (بتتكتب فوق إعداداتك الحالية)
          </label>
        </>
      )}
      <div style={{ marginTop: 18, borderTop: '1px solid var(--border, #333)', paddingTop: 14 }}>
        <h3 style={{ marginBottom: 6 }}>📥 تطبيق قالب بكود</h3>
        <p className="muted" style={{ marginBottom: 10 }}>عندك كود قالب من سيرفر تاني؟ حطّه هنا: المعاينة بتعرض الفرق، والتطبيق بينسخ الهيكل والإعدادات لهنا (بيضيف الناقص بس ومبيحذفش حاجة).</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input value={tplCode} onChange={(e) => setTplCode(e.target.value)} placeholder="TPL-XXXXXXXX" style={{ direction: 'ltr', minWidth: 180 }} />
          <button className="btn sm" disabled={busy || running || !tplCode.trim()} onClick={() => goCode('preview')}>معاينة</button>
          <button className="btn sm primary" disabled={busy || running || !tplCode.trim()} onClick={() => goCode('restore')}>تطبيق القالب</button>
        </div>
      </div>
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
