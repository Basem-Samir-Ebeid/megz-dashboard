'use client';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from './Dialog';
import { AxHiddenFileInput } from './AstryxFields';

export default function TransferForm({ guildId }) {
  const router = useRouter();
  const ref = useRef(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e) {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setMsg(null);
    let data;
    try { data = JSON.parse(await file.text()); } catch { setMsg({ ok: false, t: 'الملف مش JSON صالح.' }); return; }
    const other = data?.guild_id && data.guild_id !== guildId;
    if (!(await ask(`هيستبدل إعدادات الخدمات الحالية بالموجود في الملف.${other ? '\n⚠️ الملف ده من سيرفر تاني: الرومات والرتب فيه ممكن متطابقش.' : ''}\nمتأكد؟`))) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/guilds/${guildId}/transfer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: `تم ✅ اتستورد ${j.imported} خدمة${j.skipped ? ` (اتخطّى ${j.skipped})` : ''}` } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) router.refresh();
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <div className="grid g2">
      <AxCard className="card">
        <h2>⬇️ تصدير</h2>
        <p className="muted" style={{ marginBottom: 12 }}>بينزّل ملف فيه إعدادات كل الخدمات (من غير أي كلمات سر أو مفاتيح).</p>
        <a className="btn primary" href={`/api/guilds/${guildId}/transfer`} download>تنزيل ملف الإعدادات</a>
      </AxCard>
      <AxCard className="card">
        <h2>⬆️ استيراد</h2>
        <p className="muted" style={{ marginBottom: 12 }}>ارفع ملف إعدادات اتصدّر من M̷e̷G̷z̷. الأفضل يكون من نفس السيرفر.</p>
        <button className="btn" disabled={busy} onClick={() => ref.current?.click()}>اختيار ملف</button>
        <AxHiddenFileInput ref={ref} accept="application/json,.json" onChange={onFile} aria-label="اختيار ملف إعدادات" />
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 12 }}>{msg.t}</div>}
      </AxCard>
    </div>
  );
}
