'use client';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

export default function ShopStore({ guildId, user }) {
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const api = `/api/shop/${guildId}`;
  async function load() { const r = await fetch(api); const j = await r.json().catch(() => ({})); if (r.ok) setD(j); else setMsg({ ok: false, t: j.error || 'خطأ' }); }
  useEffect(() => { load(); }, []);

  async function buy(i) {
    if (!(await ask(`شراء "${i.name}" بـ ${i.price.toLocaleString()} نقطة؟`))) return;
    setBusy(true); setMsg({ ok: true, t: 'جاري الشراء…' });
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item_id: i.id }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, t: j.error || 'خطأ' }); setBusy(false); return; }
      for (let n = 0; n < 20; n++) {
        await new Promise((res) => setTimeout(res, 1500));
        const s = await (await fetch(`${api}?cmd=${j.cmd}`)).json().catch(() => ({}));
        const c = s.cmd;
        if (c && (c.status === 'done' || c.status === 'error')) { setMsg({ ok: c.status === 'done', t: c.result || (c.status === 'done' ? 'تم' : 'فشل') }); await load(); setBusy(false); return; }
      }
      setMsg({ ok: false, t: 'البوت مردّش، شوف /points في ديسكورد بعد شوية.' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  if (!d) return <div className="card" style={{ marginTop: 20 }}>{msg ? msg.t : 'تحميل…'}</div>;
  return (
    <>
      <div className="card" style={{ margin: '16px 0' }}>أهلاً {user} · رصيدك: <b>{d.balance.points.toLocaleString()}</b> نقطة</div>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 12 }}>{msg.t}</div>}
      {!d.items.length ? <div className="empty">المتجر فاضي.</div> : d.items.map((i) => (
        <div key={i.id} className="card" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div><b>{i.name}</b>{i.description ? <div className="muted">{i.description}</div> : null}
            <div className="muted" style={{ fontSize: '.8rem' }}>{i.kind === 'role' ? 'رتبة' : 'ميزة'}{i.duration_days ? ` · ${i.duration_days} يوم` : ''}{i.stock >= 0 ? ` · متبقي ${i.stock}` : ''}</div></div>
          <button className="btn primary" disabled={busy || i.stock === 0 || d.balance.points < i.price} onClick={() => buy(i)}>{i.stock === 0 ? 'خلص' : `${i.price.toLocaleString()} نقطة`}</button>
        </div>
      ))}
    </>
  );
}
