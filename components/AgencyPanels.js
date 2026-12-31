'use client';
import { AxNumberInput, AxSelect, AxTextArea, AxTextInput, AxFileInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// باقات الوكالات: العميل يدفع فاتورة InstaPay واحدة للباقة كلها من هنا،
// والمالك بينشئ الباقات ويوافق على الدفع من AgencyAdmin (التفعيل لكل السيرفرات مرة واحدة).

function BundleCard({ b }) {
  return (
    <div style={{ border: '1px solid rgba(127,127,127,.3)', borderRadius: 10, padding: 12, marginBottom: 10 }}>
      <b>🏢 {b.name}</b> — {b.plan_name || 'خطة'} · {b.days} يوم · {b.price_text || '—'}
      {b.status !== 'active' && <span> · ⏸️ موقوفة</span>}
      {b.pending_payments > 0 && <span> · ⏳ دفع بانتظار المراجعة</span>}
      <ul style={{ margin: '6px 0', paddingInlineStart: 18 }}>
        {(b.guilds || []).map((g) => (
          <li key={g.guild_id}>
            {g.name || g.guild_id}
            {g.expires_at && new Date(g.expires_at) > new Date()
              ? ` — مشترك لحد ${new Date(g.expires_at).toLocaleDateString('ar-EG')}`
              : ' — مش مشترك حاليًا'}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AgencyCheckout() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/agency').then((x) => x.json()).catch(() => ({}));
    if (r.ok) setData(r); else setMsg(r.error || 'سجّل دخولك الأول.');
  }, []);
  useEffect(() => { load(); }, [load]);

  async function pay(bundleId) {
    const f = form[bundleId] || {};
    if (!f.reference || !f.receipt) { setMsg('اكتب رقم العملية وارفق صورة الإيصال.'); return; }
    setBusy(true); setMsg('');
    const r = await fetch('/api/agency', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bundle_id: bundleId, reference: f.reference, receipt: f.receipt }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? `✅ ${r.message}` : (r.error || 'فشل الإرسال'));
    if (r.ok) load();
  }

  function onReceipt(bundleId, file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((s) => ({ ...s, [bundleId]: { ...s[bundleId], receipt: reader.result } }));
    reader.readAsDataURL(file);
  }

  return (
    <AxCard className="card">
      <h2 style={{ marginTop: 0 }}>🏢 باقات الوكالات</h2>
      <p className="muted">
        باقة واحدة بتغطي كل سيرفراتك بفاتورة واحدة: حوّل InstaPay مرة واحدة،
        وبعد مراجعة التحويل الاشتراك بيتفعّل على كل سيرفرات الباقة في نفس اللحظة.
      </p>
      {data?.instapay?.number && (
        <p>💳 InstaPay: <b dir="ltr">{data.instapay.number}</b>
          {data.instapay.name ? ` — ${data.instapay.name}` : ''}
          {data.instapay.note ? <span className="muted"> · {data.instapay.note}</span> : null}</p>
      )}
      {msg && <p>{msg}</p>}
      {data && !data.bundles.length && (
        <p className="muted">مفيش باقات وكالة مربوطة بحسابك لسه — كلّم الدعم عشان نجهزلك باقة على سيرفراتك.</p>
      )}
      {(data?.bundles || []).map((b) => (
        <div key={b.id}>
          <BundleCard b={b} />
          {b.status === 'active' && !b.pending_payments && (
            <div style={{ display: 'grid', gap: 8, maxWidth: 480, marginBottom: 16 }}>
              <label>رقم عملية التحويل
                <AxTextInput style={{ width: '100%' }} dir="ltr"
                  value={form[b.id]?.reference || ''}
                  onChange={(e) => setForm((s) => ({ ...s, [b.id]: { ...s[b.id], reference: e.target.value } }))} />
              </label>
              <label>صورة الإيصال
                <AxFileInput type="file" accept="image/png,image/jpeg,image/webp" style={{ width: '100%' }}
                  onChange={(e) => onReceipt(b.id, e.target.files?.[0])} />
              </label>
              <div>
                <button type="button" className="btn" disabled={busy} onClick={() => pay(b.id)}>
                  {busy ? 'جارٍ الإرسال…' : `💳 ادفع الباقة (${b.price_text || 'فاتورة واحدة'})`}
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </AxCard>
  );
}

export function AgencyAdmin() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ name: '', owner_user_id: '', owner_name: '', plan_id: '', days: 30, price_text: '', price_num: '', guild_ids: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/agency').then((x) => x.json()).catch(() => ({}));
    if (r.ok) setData(r); else setMsg(r.error || 'مفيش صلاحية.');
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(body, okMsg) {
    setBusy(true); setMsg('');
    const r = await fetch('/api/admin/agency', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? `✅ ${r.message || okMsg}` : (r.error || 'فشل التنفيذ'));
    if (r.ok) load();
    return r;
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <AxCard className="card">
      <h2 style={{ marginTop: 0 }}>🏢 باقات الوكالات (للمالك)</h2>
      <p className="muted">
        أنشئ باقة تغطي N سيرفر بفاتورة InstaPay واحدة. العميل بيدفع من صفحة /agency،
        وموافقتك هنا بتفعّل الاشتراك على كل سيرفرات الباقة مرة واحدة.
        طلبات الوكالة مش بتظهر في «طلبات الدفع» العادية عشان مفيش موافقة جزئية بالغلط.
      </p>
      {msg && <p>{msg}</p>}
      <div style={{ display: 'grid', gap: 10, maxWidth: 560, marginBottom: 20 }}>
        <label>اسم الباقة<AxTextInput style={{ width: '100%' }} value={form.name} onChange={set('name')} placeholder="وكالة فلان — 5 سيرفرات" /></label>
        <label>Discord ID صاحب الوكالة<AxTextInput style={{ width: '100%' }} dir="ltr" value={form.owner_user_id} onChange={set('owner_user_id')} /></label>
        <label>اسم صاحب الوكالة (اختياري)<AxTextInput style={{ width: '100%' }} value={form.owner_name} onChange={set('owner_name')} /></label>
        <label>الخطة
          <AxSelect style={{ width: '100%' }} value={form.plan_id} onChange={set('plan_id')}>
            <option value="">— اختار خطة —</option>
            {(data?.plans || []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.price})</option>)}
          </AxSelect>
        </label>
        <label>الأيام<AxNumberInput type="number" style={{ width: '100%' }} value={form.days} onChange={set('days')} /></label>
        <label>سعر الباقة (نص للعرض)<AxTextInput style={{ width: '100%' }} value={form.price_text} onChange={set('price_text')} placeholder="750 جنيه / شهر للباقة كلها" /></label>
        <label>السعر الرقمي (اختياري)<AxNumberInput type="number" style={{ width: '100%' }} value={form.price_num} onChange={set('price_num')} /></label>
        <label>IDs السيرفرات (كل سيرفر في سطر — لازم البوت يكون موجود فيها)
          <AxTextArea rows={5} style={{ width: '100%' }} dir="ltr" value={form.guild_ids} onChange={set('guild_ids')} />
        </label>
        <div>
          <button type="button" className="btn" disabled={busy}
            onClick={() => act({ action: 'create_bundle', ...form, guild_ids: form.guild_ids.split(/[\s,]+/).filter(Boolean) }, 'اتعملت الباقة.')}>
            إنشاء الباقة
          </button>
        </div>
      </div>

      <h3>⏳ طلبات دفع الوكالات</h3>
      {(data?.payments || []).filter((p) => p.status === 'pending').map((p) => (
        <div key={p.id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          <span>«{p.bundle_name}» — {p.user_name || ''} · {p.amount_text} · عملية <span dir="ltr">{p.reference}</span></span>
          <button type="button" className="btn sm" disabled={busy}
            onClick={() => act({ action: 'approve_payment', payment_id: p.id }, 'اتفعّلت.')}>✅ موافقة وتفعيل الكل</button>
          <button type="button" className="btn sm" disabled={busy}
            onClick={() => act({ action: 'reject_payment', payment_id: p.id }, 'اترفض.')}>❌ رفض</button>
        </div>
      ))}
      {data && !(data.payments || []).some((p) => p.status === 'pending') && <p className="muted">مفيش طلبات معلّقة.</p>}

      <h3>الباقات</h3>
      {(data?.bundles || []).map((b) => (
        <div key={b.id}>
          <BundleCard b={b} />
          <button type="button" className="btn sm" disabled={busy} style={{ marginBottom: 14 }}
            onClick={() => act({ action: 'toggle_bundle', bundle_id: b.id }, 'اتبدّلت حالة الباقة.')}>
            {b.status === 'active' ? '⏸️ إيقاف الباقة' : '▶️ تشغيل الباقة'}
          </button>
        </div>
      ))}
    </AxCard>
  );
}
