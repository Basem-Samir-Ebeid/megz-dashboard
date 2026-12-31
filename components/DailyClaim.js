'use client';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// صفحة الهدايا اليومية: كارت هدية كبير + زر الاستلام (نفس API بتاع المحفظة)
export default function DailyClaim({ claimed, streak, balance, amount }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(claimed);
  const [got, setGot] = useState(null);
  const [err, setErr] = useState('');
  async function claim() {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/coins/checkin', { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setDone(true); setGot(j.already ? null : { amount: j.amount || 0, balance: j.balance }); router.refresh(); }
      else setErr(j.error || 'حصل خطأ');
    } catch { setErr('مشكلة في الاتصال'); }
    setBusy(false);
  }
  return (
    <AxCard className="card daily-card">
      <div className="daily-gift">{done ? '✅' : '🎁'}</div>
      {done ? (
        <>
          <h2 style={{ margin: '6px 0' }}>استلمت هديتك النهارده ✅</h2>
          {got && got.amount > 0 && <p className="daily-amount">+{got.amount} كوينز</p>}
          {streak > 1 && <p className="muted">🔥 {streak} يوم ورا بعض</p>}
          <p className="muted">رصيدك الحالي: <b>{got?.balance ?? balance}</b> كوينز</p>
          <p className="muted" style={{ marginTop: 10 }}>تعالى بكرة تستلم اللي بعده ⏰</p>
        </>
      ) : (
        <>
          <h2 style={{ margin: '6px 0' }}>احصل على هديتك اليومية</h2>
          <p className="muted">كل يوم بتستلم <b>{amount}</b> كوينز هدية في محفظتك، وسجل دخولك كل يوم عشان التتابع 🔥</p>
          <button className="btn primary daily-btn" disabled={busy} onClick={claim}>{busy ? 'بنضيف...' : '🎁 استلم هديتك'}</button>
          {err && <div className="msg err" style={{ marginTop: 10 }}>{err}</div>}
        </>
      )}
    </AxCard>
  );
}
