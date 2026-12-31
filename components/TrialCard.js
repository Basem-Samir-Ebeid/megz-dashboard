'use client';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// بطاقة التجربة الذاتية 7 أيام في صفحة إدارة الاشتراك (مالك السيرفر بس — التحقق الحقيقي في الـAPI)
export default function TrialCard({ guildId, isOwner, trialUsed, hasSub }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (hasSub) return null;
  async function start() {
    if (!confirm('تفعيل التجربة المجانية 7 أيام؟ التجربة مرة واحدة بس لكل سيرفر ومش هتتكرر.')) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/trial`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setMsg({ ok: true, t: j.message || 'تم تفعيل التجربة 🎉' }); router.refresh(); }
      else setMsg({ ok: false, t: j.error || 'حصل خطأ، جرّب تاني' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🎁 تجربة مجانية 7 أيام</h2>
      {trialUsed ? (
        <p className="muted">السيرفر ده استخدم التجربة المجانية قبل كده — التجربة مرة واحدة بس لكل سيرفر.</p>
      ) : isOwner ? (
        <>
          <p className="muted">جرّب كل الخدمات المدفوعة مجانًا لمدة 7 أيام، من غير كود ولا دفع. التجربة مرة واحدة بس لكل سيرفر.</p>
          {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ margin: '10px 0' }}>{msg.t}</div>}
          <button className="btn primary" style={{ marginTop: 10 }} disabled={busy} onClick={start}>{busy ? 'بنفعّل...' : 'ابدأ التجربة المجانية'}</button>
        </>
      ) : (
        <p className="muted">مالك السيرفر يقدر يفعّل تجربة مجانية 7 أيام لكل الخدمات المدفوعة من هنا — مرة واحدة بس لكل سيرفر.</p>
      )}
    </AxCard>
  );
}
