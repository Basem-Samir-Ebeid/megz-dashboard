'use client';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';

// كارت استرداد صلاحيات صاحب السيرفر — يظهر في تبويب الإعدادات،
// والخادم يتحقق لحظيًا أن المسجل هو صاحب السيرفر الفعلي في Discord.
export default function OwnerRecoveryCard({ guildId }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function run() {
    if (!window.confirm('هنرجعلك رول إداري (MeGz Owner Recovery) لو حسابك هو صاحب السيرفر الفعلي. أكمل؟')) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/owner-recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      const j = await r.json().catch(() => ({}));
      setMsg({ ok: r.ok && j.ok, text: j.message || j.error || 'حصل خطأ غير متوقع.' });
    } catch {
      setMsg({ ok: false, text: 'مقدرتش أوصل للخادم، جرب تاني.' });
    } finally { setBusy(false); }
  }

  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🛟 استرداد صلاحيات صاحب السيرفر</h2>
      <p className="muted" style={{ marginBottom: 12, fontSize: '.9rem' }}>
        لو غيّرت رولاتك بالغلط، ده بيرجعلك رول إداري جاهز. بيشتغل لصاحب السيرفر الفعلي بس
        (بيتأكد من Discord لحظيًا)، ومش بيرفع صلاحيات أي عضو تاني. ملحوظة: صاحب السيرفر
        عنده كل الصلاحيات أصلًا مهما كانت رولاته، والرول ده بيرجعلك الشكل الإداري الظاهر.
      </p>
      <button type="button" className="btn primary" disabled={busy} onClick={run}>
        {busy ? 'جاري الاسترداد…' : 'استرداد صلاحياتي'}
      </button>
      {msg && (
        <p style={{ marginTop: 12, color: msg.ok ? 'var(--green, #3ba55d)' : 'var(--red, #ed4245)' }}>
          {msg.text}
        </p>
      )}
    </AxCard>
  );
}
