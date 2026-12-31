'use client';
import { AxCheckbox, AxTable } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';

export default function ChannelsForm({ guildId, services, channels, initial, defaultOff }) {
  const [rules, setRules] = useState(initial);
  const [defOff, setDefOff] = useState(defaultOff);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const has = (cid, k) => rules[cid]?.includes(k);
  const toggle = (cid, k) => setRules((p) => {
    const cur = new Set(p[cid] || []);
    cur.has(k) ? cur.delete(k) : cur.add(k);
    return { ...p, [cid]: [...cur] };
  });
  const setRow = (cid, on) => setRules((p) => ({ ...p, [cid]: on ? services.map(([k]) => k) : [] }));
  const setCol = (k) => {
    const all = channels.every((c) => has(c.id, k));
    setRules((p) => {
      const n = { ...p };
      for (const c of channels) {
        const cur = new Set(n[c.id] || []);
        all ? cur.delete(k) : cur.add(k);
        n[c.id] = [...cur];
      }
      return n;
    });
  };

  async function save() {
    setSaving(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/channels`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ default_off: defOff, rules }),
      });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'تم الحفظ ✅ — بيتطبق فورًا تقريبًا.' } : { ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setSaving(false);
  }

  let lastCat = null;
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <div className="row">
          <div>
            <b>الرومات الجديدة تبدأ مقفولة</b>
            <div className="muted" style={{ fontSize: '.8rem' }}>لو شغّلتها، أي روم تعمله بعد كده مش هيشتغل فيه أي خدمة لحد ما تفعّلها.</div>
          </div>
          <label className="switch"><input type="checkbox" checked={defOff} onChange={(e) => setDefOff(e.target.checked)} /><span /></label>
        </div>
      </AxCard>

      <AxCard className="card">
        <h2>📡 الخدمات لكل روم</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: '.9rem' }}>علّم الخدمة اللي عايزها تشتغل في كل روم. اضغط على اسم الخدمة فوق لتفعيل/تعطيل العمود كله.</p>
        <div className="table-wrap">
          <AxTable className="matrix">
            <thead>
              <tr>
                <th>الروم</th>
                {services.map(([k, l]) => <th key={k}><button className="linkbtn" onClick={() => setCol(k)}>{l}</button></th>)}
                <th />
              </tr>
            </thead>
            <tbody>
              {channels.map((c) => {
                const head = c.category !== lastCat ? (lastCat = c.category, true) : false;
                return [
                  head && <tr key={`cat-${c.category}`} className="cat"><td colSpan={services.length + 2}>{c.category || 'بدون كاتيجوري'}</td></tr>,
                  <tr key={c.id}>
                    <td># {c.name}</td>
                    {services.map(([k]) => (
                      <td key={k} className="c"><AxCheckbox type="checkbox" checked={!!has(c.id, k)} onChange={() => toggle(c.id, k)} /></td>
                    ))}
                    <td className="c nowrap">
                      <button className="linkbtn" onClick={() => setRow(c.id, true)}>الكل</button>
                      {' · '}
                      <button className="linkbtn" onClick={() => setRow(c.id, false)}>لا شيء</button>
                    </td>
                  </tr>,
                ];
              })}
            </tbody>
          </AxTable>
        </div>
        {!channels.length && <div className="empty">مفيش رومات نصية.</div>}
      </AxCard>

      <div className="savebar">
        <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'أوامر الإدارة والإعدادات مش بتتقفل بالقواعد دي.'}</span>
        <button className="btn primary" onClick={save} disabled={saving}>{saving ? 'بيحفظ…' : 'حفظ التغييرات'}</button>
      </div>
    </>
  );
}
