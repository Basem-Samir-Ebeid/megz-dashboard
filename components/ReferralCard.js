'use client';
import { AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// بطاقة الإحالة: كود المستخدم نفسه (يشاركه مع أصحاب سيرفرات تانية) + إدخال كود
// المُحيل لو السيرفر ده انضم بدعوة — المكافأة 250 عملة منصة بتتضاف للمُحيل تلقائيًا.
export default function ReferralCard({ guildId }) {
  const [code, setCode] = useState('');
  const [reward, setReward] = useState(250);
  const [referral, setReferral] = useState(null);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const r = await fetch(`/api/guilds/${guildId}/referral`).then((x) => x.json()).catch(() => ({}));
    if (r.code) setCode(r.code);
    if (r.reward) setReward(r.reward);
    setReferral(r.referral || null);
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  async function submit() {
    const r = await fetch(`/api/guilds/${guildId}/referral`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: input.trim() }),
    }).then((x) => x.json()).catch(() => ({}));
    if (r.ok) { setMsg('اتسجلت الإحالة والمكافأة وصلت لصاحب الكود 🎉'); setInput(''); load(); }
    else setMsg(r.error || 'حصلت مشكلة');
  }

  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>🎁 برنامج الإحالة</h3>
      <p className="muted">ادعُ أصحاب سيرفرات تانية يجربوا M̷e̷G̷z̷ بكودك، ولما سيرفرهم يسجل الكود هنا بتكسب <b>{reward}</b> عملة منصة.</p>
      {code && <p>كود الإحالة بتاعك: <b style={{ letterSpacing: 2 }}>{code}</b></p>}
      {referral
        ? <p className="muted">السيرفر ده اتسجل بإحالة من كود <b>{referral.code}</b>{referral.rewarded ? ' والمكافأة اتدفعت ✅' : ''}</p>
        : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <AxTextInput value={input} onChange={(e) => setInput(e.target.value)} placeholder="كود اللي دعاك (لو فيه)" style={{ flex: '1 1 200px' }} />
            <button type="button" className="btn" onClick={submit} disabled={!input.trim()}>تسجيل الكود</button>
          </div>
        )}
      {msg && <p className="muted">{msg}</p>}
    </AxCard>
  );
}
