'use client';
import { AxTextInput } from './AstryxFields';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RedeemForm({ guildId }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  async function redeem() {
    const r = await fetch(`/api/guilds/${guildId}/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, t: j.message } : { ok: false, t: j.error || 'حصل خطأ' });
    if (r.ok) router.refresh();
  }
  return (
    <div className="field">
      <label className="lbl">عندك كود اشتراك؟</label>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
        <AxTextInput type="text" style={{ maxWidth: 320 }} placeholder="MEGZ-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn primary" disabled={!code.trim()} onClick={redeem}>تفعيل</button>
      </div>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
    </div>
  );
}
