'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

// ترحيب صباحي: يظهر مرة واحدة كل يوم (بتوقيت القاهرة) أول دخول للداشبورد في الصبح،
// مع تنويه لاستلام الهدية اليومية قبل ما تروح، وزرار الاستلام نفسه (نفس API المحفظة).
export default function MorningWelcome({ name }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const now = new Date();
    const cairo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(now);
    const p = Object.fromEntries(cairo.map((x) => [x.type, x.value]));
    const day = `${p.year}-${p.month}-${p.day}`;
    const hour = Number(p.hour) % 24;
    if (hour < 5 || hour >= 12) return; // الصبح بس
    const key = `megz-morning-${day}`;
    try { if (localStorage.getItem(key)) return; } catch { /* */ }
    let live = true;
    fetch('/api/coins/morning').then((r) => r.json()).then((j) => {
      if (!live || !j?.ok) return;
      setInfo(j); setShow(true);
      try { localStorage.setItem(key, '1'); } catch { /* */ }
    }).catch(() => {});
    return () => { live = false; };
  }, []);

  async function claim() {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/coins/checkin', { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setGot(j); setInfo((v) => ({ ...v, claimed: true, balance: j.balance, streak: j.streak })); router.refresh(); }
      else setErr(j.error || 'حصل خطأ');
    } catch { setErr('مشكلة في الاتصال'); }
    setBusy(false);
  }

  if (!show || !info) return null;
  const claimed = info.claimed || got;
  return (
    <div className="mw-back" role="dialog" aria-modal="true" aria-label="ترحيب صباحي">
      <div className="mw-card card">
        <div className="mw-gift">{claimed ? '✅' : '🎁'}</div>
        <h2 style={{ margin: '6px 0' }}>صباح الخير{name ? ` يا ${name}` : ''} ☀️</h2>
        {claimed ? (
          <>
            <p className="muted">هديتك اليومية مستلمة النهاردة{got?.amount ? <>: <b>+{got.amount} كوينز</b></> : ''}. رصيدك <b>{info.balance}</b> كوينز{info.streak > 1 ? <> · 🔥 {info.streak} يوم ورا بعض</> : ''}.</p>
            <button className="btn primary daily-btn" onClick={() => setShow(false)}>يلا بينا 🚀</button>
          </>
        ) : (
          <>
            <p className="muted">عندك هدية مجانية <b>{info.amount} كوينز</b> مستنياك في محفظتك. استلمها دلوقتي قبل ما تروح عليك، الهدية بتتجدد كل يوم ومش بتتراكم ⏰</p>
            <button className="btn primary daily-btn" disabled={busy} onClick={claim}>{busy ? 'بنضيف...' : '🎁 استلم الهدية المجانية'}</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => setShow(false)}>بعدين</button>
            {err && <div className="msg err" style={{ marginTop: 10 }}>{err}</div>}
          </>
        )}
      </div>
    </div>
  );
}
