'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function PaymentForm({ guildId, plans, instapay, pending }) {
  const router = useRouter();
  const [plan, setPlan] = useState(plans[0]?.id || '');
  const [ref, setRef] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const cur = plans.find((p) => String(p.id) === String(plan));

  async function send() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/payment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: plan, reference: ref }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: j.message } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) router.refresh();
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  if (!instapay.number) return <p className="muted">الدفع غير متاح حاليًا. تواصل مع مالك البوت.</p>;
  return (
    <div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="muted" style={{ fontSize: '.85rem' }}>حوّل على InstaPay للرقم:</div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, direction: 'ltr', textAlign: 'start' }}>{instapay.number}</div>
        {instapay.name && <div className="muted">باسم: {instapay.name}</div>}
        {instapay.note && <p className="muted" style={{ marginTop: 6 }}>{instapay.note}</p>}
      </div>
      {pending ? (
        <p><span className="badge">بانتظار المراجعة</span> طلبك (#{pending.id}) اتبعت وهيتفعّل أول ما المالك يأكد التحويل.</p>
      ) : (
        <>
          <div className="item-grid">
            <div className="field"><label className="lbl">الخطة</label>
              <select value={plan} onChange={(e) => setPlan(e.target.value)}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price ? ` — ${p.price}` : ''} ({p.duration_days} يوم)</option>)}
              </select></div>
            <div className="field"><label className="lbl">رقم العملية أو اسم المحوّل (اختياري)</label>
              <input type="text" maxLength={120} value={ref} onChange={(e) => setRef(e.target.value)} /></div>
          </div>
          {cur?.price && <p className="muted">المبلغ المطلوب: <b>{cur.price}</b></p>}
          <button className="btn primary" disabled={busy || !plan} onClick={send}>{busy ? 'بيبعت…' : 'حوّلت، فعّلوا الاشتراك'}</button>
        </>
      )}
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
    </div>
  );
}
