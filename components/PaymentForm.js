'use client';
import { AxSelect, AxTextInput, AxFileInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function PaymentForm({ guildId, plans, instapay, pending, rejected, initialPlan }) {
  const router = useRouter();
  const [plan, setPlan] = useState(plans.find((p) => String(p.id) === String(initialPlan))?.id || plans[0]?.id || '');
  const [ref, setRef] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);      // { dataUrl, name }
  const [done, setDone] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [cp, setCp] = useState(null);          // { code, percent, price, old }
  const cur = plans.find((p) => String(p.id) === String(plan));

  const ready = !!plan && ref.trim().length >= 3 && !!file;
  function pick(e) {
    const f = e.target.files?.[0];
    setMsg(null);
    if (!f) { setFile(null); return; }
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { setFile(null); setMsg({ ok: false, t: 'الإيصال لازم يكون صورة PNG أو JPG أو WEBP.' }); e.target.value = ''; return; }
    if (f.size > 2 * 1024 * 1024) { setFile(null); setMsg({ ok: false, t: 'صورة الإيصال أكبر من 2MB.' }); e.target.value = ''; return; }
    const rd = new FileReader();
    rd.onload = () => setFile({ dataUrl: String(rd.result), name: f.name });
    rd.readAsDataURL(f);
  }

  async function applyCoupon() {
    setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/coupon`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: plan, code: coupon }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setCp(j); else { setCp(null); setMsg({ ok: false, t: j.error || 'كود غير صحيح' }); }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
  }

  async function send() {
    if (!ready) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/payment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: plan, reference: ref, receipt: file.dataUrl, coupon: cp?.code || '' }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setDone(true); router.refresh(); }
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  if (!instapay.number) return <p className="muted">الدفع غير متاح حاليًا. تواصل مع مالك البوت.</p>;
  return (
    <div>
      <AxCard className="card" style={{ marginBottom: 12 }}>
        <div className="muted" style={{ fontSize: '.85rem' }}>حوّل على InstaPay للرقم:</div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, direction: 'ltr', textAlign: 'start' }}>{instapay.number}</div>
        {instapay.name && <div className="muted">باسم: {instapay.name}</div>}
        {instapay.note && <p className="muted" style={{ marginTop: 6 }}>{instapay.note}</p>}
      </AxCard>
      {rejected && !done && !pending && (
        <AxCard className="card" style={{ textAlign: 'center', padding: '20px 16px', marginBottom: 12, borderColor: 'var(--danger, #e5484d)' }}>
          <div style={{ fontSize: '2rem' }}>❌</div>
          <h3 style={{ margin: '8px 0 4px' }}>تم الرفض</h3>
          <p className="muted" style={{ margin: 0 }}>الرجاء التأكد من التحويل والإيصال المرفق، ثم أعد إرسال الطلب برقم العملية وصورة الإيصال الصحيحين.</p>
          {rejected.note ? <p style={{ marginTop: 8, fontSize: '.9rem' }}>ملاحظة المراجعة: {rejected.note}</p> : null}
        </AxCard>
      )}
      {done || pending ? (
        <AxCard className="card" style={{ textAlign: 'center', padding: '22px 16px' }}>
          <div style={{ fontSize: '2.2rem' }}>✅</div>
          <h3 style={{ margin: '8px 0 4px' }}>تم الإرسال بنجاح</h3>
          <p className="muted" style={{ margin: 0 }}>استلمنا بيانات التحويل وإيصاله{pending ? ` (طلب #${pending.id})` : ''}. انتظر التفعيل، هيتم بعد مراجعة التحويل وهيوصلك إشعار أول ما الاشتراك يشتغل.</p>
          <p style={{ marginTop: 10 }}><span className="badge">بانتظار التفعيل</span></p>
        </AxCard>
      ) : (
        <>
          <div className="item-grid">
            <div className="field"><label className="lbl">الخطة</label>
              <AxSelect value={plan} onChange={(e) => { setPlan(e.target.value); setCp(null); }}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price ? ` — ${p.price}` : ''} ({p.duration_days} يوم)</option>)}
              </AxSelect></div>
            <div className="field"><label className="lbl">كود خصم (اختياري)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <AxTextInput type="text" dir="ltr" maxLength={30} value={coupon} onChange={(e) => { setCoupon(e.target.value); setCp(null); }} />
                <button type="button" className="btn sm" disabled={!coupon.trim()} onClick={applyCoupon}>تطبيق</button>
              </div></div>
            <div className="field"><label className="lbl">رقم العملية (مطلوب)</label>
              <AxTextInput type="text" maxLength={120} value={ref} onChange={(e) => setRef(e.target.value)} /></div>
            <div className="field"><label className="lbl">صورة إيصال التحويل (مطلوبة)</label>
              <AxFileInput type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} />
              {file && <img src={file.dataUrl} alt="الإيصال" style={{ marginTop: 8, maxWidth: '100%', maxHeight: 180, borderRadius: 10, border: '1px solid var(--border, #444)' }} />}</div>
          </div>
          {cp ? <p className="muted">خصم {cp.percent}% 🏷️ المبلغ المطلوب: <b>{cp.price}</b> <s style={{ opacity: .6 }}>{cp.old}</s></p> : cur?.price && <p className="muted">المبلغ المطلوب: <b>{cur.price}</b></p>}
          <button className="btn primary" disabled={busy || !ready} onClick={send}>{busy ? 'بيبعت…' : 'حوّلت، فعّلوا الاشتراك'}</button>
          {!ready && <p className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>الزر هيتفعّل أول ما تكتب رقم العملية وترفق صورة الإيصال.</p>}
        </>
      )}
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
    </div>
  );
}
