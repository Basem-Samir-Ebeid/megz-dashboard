'use client';
import { AxCheckbox, AxSelect, AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

const ST = { pending: 'بانتظار البوت…', running: 'بيتنفّذ…', done: 'تمت', error: 'فشلت' };

// إعدادات الاستعادة الجاهزة — نفس مفاتيح البوت (PRESETS في backupRestore.js):
// safe/settings = ملء الناقص (merge)، والباقي استعادة كاملة (full، Prime+).
const PRESETS = [
  ['safe', 'آمن: ملء الناقص (بنية) — مجاني'],
  ['structure', 'بنية كاملة (Prime+)'],
  ['members', 'أعضاء وحظر وإيموجي (Prime+)'],
  ['settings', 'إعدادات البوت بس (Prime+)'],
  ['full', 'كل حاجة (Prime+)'],
];
const FULL_PRESETS = ['structure', 'members', 'full'];

export default function BackupRestore({ guildId, guildName, backups }) {
  const [cmd, setCmd] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState(() => Object.fromEntries((backups || []).filter((b) => b.code).map((b) => [b.id, b.code])));
  const [applySettings, setApplySettings] = useState(false);
  const [tplCode, setTplCode] = useState('');
  const [preset, setPreset] = useState('safe');
  const [deleteExtra, setDeleteExtra] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  // البوت بيطلب confirm_name (اسم السيرفر بالظبط) مع حذف الزائد دايمًا،
  // ومع الاستعادة الكاملة لو إعداد «تأكيد بكتابة الاسم» مفعّل — فبنطلبه في الحالتين.
  const fullMode = FULL_PRESETS.includes(preset);
  const needConfirm = deleteExtra || fullMode;
  const confirmOk = !needConfirm || (!!guildName && confirmName.trim() === guildName.trim());
  // خيارات الاستعادة المشتركة (معاينة/استعادة/قالب) بنفس عقد البوت
  const restoreOpts = () => ({
    preset,
    ...(deleteExtra ? { delete_extra: true, confirm_delete: true } : {}),
    ...(needConfirm && confirmName.trim() ? { confirm_name: confirmName.trim() } : {}),
  });

  async function load() { try { const r = await fetch(`/api/guilds/${guildId}/backups`); const j = await r.json(); if (r.ok) setCmd(j.commands?.[0] || null); } catch {} }
  useEffect(() => { load(); }, []);
  const jobActive = !!cmd && ['pending', 'running'].includes(cmd.status);
  useEffect(() => {
    if (!jobActive) return;
    const t = setInterval(() => { if (!document.hidden) load(); }, 5000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [jobActive]);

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
      if (!confirmOk) { setErr(`للتأكيد اكتب اسم السيرفر بالظبط: «${guildName}»`); return; }
      const extra = applySettings && preset === 'safe' ? ' وهيتم تطبيق إعدادات البوت من النسخة فوق إعداداتك الحالية.' : '';
      const warn = deleteExtra
        ? '⚠️ حذف الزائد مفعّل: أي رتب/رومات موجودة ومش في النسخة هتتحذف نهائيًا (مالك السيرفر بس).'
        : fullMode
          ? 'استعادة كاملة: العناصر الموجودة هتتعدّل لتطابق النسخة.'
          : preset === 'settings'
            ? 'هيتم تطبيق إعدادات البوت من النسخة فوق إعداداتك الحالية (من غير تغيير في الرتب والرومات).'
            : 'هيرجّع الرتب والرومات الناقصة بس (مفيش حاجة هتتحذف أو تتعدّل).';
      if (!(await ask(`${warn}${extra} متأكد؟`))) return;
    }
    await post({ action, backup_id: id, ...restoreOpts(), ...(action === 'restore' && applySettings && preset === 'safe' ? { apply_settings: true } : {}) });
  }

  async function makeCode(id) {
    const j = await post({ action: 'code', backup_id: id });
    if (j?.code) setCodes((c) => ({ ...c, [id]: j.code }));
  }

  async function goCode(action) {
    const code = tplCode.trim();
    if (!code) { setErr('اكتب كود القالب الأول'); return; }
    if (action === 'restore') {
      if (!confirmOk) { setErr(`للتأكيد اكتب اسم السيرفر بالظبط: «${guildName}»`); return; }
      const warn = deleteExtra
        ? '⚠️ حذف الزائد مفعّل: أي رتب/رومات موجودة ومش في القالب هتتحذف نهائيًا (مالك السيرفر بس).'
        : fullMode
          ? 'هيتم نسخ هيكل وإعدادات سيرفر تاني لهنا باستعادة كاملة: العناصر الموجودة هتتعدّل لتطابق القالب.'
          : 'هيتم نسخ هيكل وإعدادات سيرفر تاني لهنا. الاستعادة بتضيف الناقص بس ومبتحذفش حاجة موجودة، والإعدادات هتتكتب فوق إعداداتك الحالية.';
      if (!(await ask(`${warn} متأكد؟`))) return;
    }
    await post({ action, code, ...restoreOpts() });
  }
  const running = cmd && ['pending', 'running'].includes(cmd.status);
  return (
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h2>♻️ استعادة من نسخة</h2>
      <p className="muted" style={{ marginBottom: 10 }}>الإعداد الآمن بيضيف الرتب والرومات اللي اتحذفت (بالاسم) من غير حذف أو تعديل. الإعدادات الكاملة (Prime+) بتعدّل الموجود لتطابق النسخة، وحذف الزائد بيحذف اللي مش في النسخة. اعمل «معاينة» الأول.</p>
      {!backups.length ? <div className="empty">مفيش نسخ.</div> : (
        <>
          <div className="table-wrap"><AxTable><tbody>
            {backups.map((b) => (
              <tr key={b.id}><td>#{b.id}</td><td className="muted">{new Date(b.created_at).toLocaleString('ar-EG')}</td>
                <td>{codes[b.id]
                  ? <code title="كود القالب — انسخه وشاركه" style={{ userSelect: 'all' }}>{codes[b.id]}</code>
                  : <button className="btn sm ghost" disabled={busy} onClick={() => makeCode(b.id)}>🔗 إنشاء كود قالب</button>}</td>
                <td><div className="item-actions" style={{ marginTop: 0 }}>
                  <button className="btn sm" disabled={busy || running} onClick={() => go('preview', b.id)}>معاينة</button>
                  <button className="btn sm primary" disabled={busy || running} onClick={() => go('restore', b.id)}>استعادة</button>
                </div></td></tr>
            ))}
          </tbody></AxTable></div>
          {preset === 'safe' && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontSize: '.9rem' }}>
              <AxCheckbox type="checkbox" checked={applySettings} onChange={(e) => setApplySettings(e.target.checked)} />
              تطبيق إعدادات البوت كمان عند الاستعادة (بتتكتب فوق إعداداتك الحالية)
            </label>
          )}
        </>
      )}
      <div style={{ marginTop: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.9rem' }}>
          إعداد الاستعادة:
          <AxSelect value={preset} onChange={(e) => { setPreset(e.target.value); if (!FULL_PRESETS.includes(e.target.value)) setDeleteExtra(false); }}>
            {PRESETS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </AxSelect>
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.9rem' }} title={fullMode ? '' : 'متاح مع الاستعادة الكاملة بس'}>
          <AxCheckbox type="checkbox" checked={deleteExtra} disabled={!fullMode} onChange={(e) => setDeleteExtra(e.target.checked)} />
          حذف العناصر الزائدة عن النسخة ⚠️ (مالك السيرفر بس)
        </label>
      </div>
      {needConfirm && (
        <div style={{ marginTop: 10 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: '.9rem' }}>
            للتأكيد اكتب اسم السيرفر بالظبط «{guildName}»:
            <AxTextInput value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={guildName || 'اسم السيرفر'} style={{ minWidth: 200 }} />
            {confirmName && (confirmOk ? <span>✅</span> : <span className="muted">الاسم مش مطابق</span>)}
          </label>
        </div>
      )}
      <div style={{ marginTop: 18, borderTop: '1px solid var(--border, #333)', paddingTop: 14 }}>
        <h3 style={{ marginBottom: 6 }}>📥 تطبيق قالب بكود</h3>
        <p className="muted" style={{ marginBottom: 10 }}>عندك كود قالب من سيرفر تاني؟ حطّه هنا: المعاينة بتعرض الفرق، والتطبيق بينسخ الهيكل والإعدادات لهنا بالإعداد الآمن بس (بيضيف الناقص ومبيحذفش حاجة) — الإعدادات الكاملة لنسخ سيرفرك نفسه بس.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <AxTextInput value={tplCode} onChange={(e) => setTplCode(e.target.value)} placeholder="TPL-XXXXXXXX" style={{ direction: 'ltr', minWidth: 180 }} />
          <button className="btn sm" disabled={busy || running || !tplCode.trim()} onClick={() => goCode('preview')}>معاينة</button>
          <button className="btn sm primary" disabled={busy || running || !tplCode.trim()} onClick={() => goCode('restore')}>تطبيق القالب</button>
        </div>
      </div>
      {err && <div className="msg err" style={{ marginTop: 8 }}>{err}</div>}
      {cmd && (
        <div className={`msg ${cmd.status === 'error' ? 'err' : 'ok'}`} style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>
          <b>{cmd.kind === 'backup_restore' ? 'استعادة' : 'معاينة'} النسخة #{cmd.payload?.backup_id}{cmd.payload?.preset ? ` (إعداد: ${cmd.payload.preset}${cmd.payload.delete_extra ? ' + حذف الزائد' : ''})` : ''}: {ST[cmd.status] || cmd.status}</b>
          {cmd.result ? `\n${cmd.result}` : ''}
        </div>
      )}
    </AxCard>
  );
}
