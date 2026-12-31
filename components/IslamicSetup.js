'use client';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from './Dialog';

export default function IslamicSetup({ guildId }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function go() {
    if (!(await ask('هيعمل كاتيجوري «الخدمات الإسلامية» وجواها 9 رومات (الأذكار، الأدعية، الآيات القرآنية، علمني آية، المصحف، مواقيت الصلاة، المناسبات الإسلامية، المسابقة الدينية، وروم إذاعة القرآن الصوتية)، ويربط كل خدمة بالروم بتاعها.\nلو الكاتيجوري أو أي روم موجود هيستخدمه من غير تكرار. الخدمات اللي مربوطة بروم تاني هتتحوّل للروم الجديد. متأكد؟'))) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/islamic-setup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setMsg({ ok: true, t: `تم ✅ جديد: ${j.created.length} · موجود واتستخدم: ${j.reused.length} · خدمات اتربطت: ${j.linked}${j.notes?.length ? '\n' + j.notes.join('\n') : ''}` });
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <AxCard className="card" style={{ margin: '0 0 14px' }}>
      <b>⚡ إعداد سريع</b>
      <p className="muted" style={{ margin: '4px 0 10px' }}>يعمل كاتيجوري «الخدمات الإسلامية» بـ9 رومات، واحد لكل خدمة، ويربطهم تلقائيًا.</p>
      <button className="btn primary sm" disabled={busy} onClick={go}>{busy ? 'بيجهّز…' : '🕌 إنشاء الرومات وربط الخدمات'}</button>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 10, whiteSpace: 'pre-line' }}>{msg.t}</div>}
    </AxCard>
  );
}
