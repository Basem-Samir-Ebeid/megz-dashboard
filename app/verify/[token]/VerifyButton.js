'use client';
import { useState } from 'react';

// زر تشغيل الفحص: بينده POST /api/verify/[token] وبيعرض النتيجة للمستخدم.
export default function VerifyButton({ token }) {
  const [state, setState] = useState('idle'); // idle | running | done | error
  const [msg, setMsg] = useState('');

  async function run() {
    setState('running');
    try {
      const res = await fetch(`/api/verify/${encodeURIComponent(token)}`, { method: 'POST' });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) { setState('done'); setMsg(j.message || 'اتسجل الفحص. ارجع لديسكورد.'); }
      else { setState('error'); setMsg(j.error || 'حصلت مشكلة. حاول تاني أو اطلب رابط جديد من البوت.'); }
    } catch { setState('error'); setMsg('مقدرناش نوصل للسيرفر. حاول تاني.'); }
  }

  if (state === 'done') return <p style={{ textAlign: 'center', fontWeight: 700 }}>✅ {msg}</p>;
  return (
    <div style={{ textAlign: 'center' }}>
      <button onClick={run} disabled={state === 'running'} className="btn" style={{ fontSize: 17, padding: '12px 34px' }}>
        {state === 'running' ? '⏳ جاري الفحص…' : '▶️ تشغيل الفحص'}
      </button>
      {state === 'error' && <p style={{ color: '#ff5c7a', marginTop: 14 }}>❌ {msg}</p>}
    </div>
  );
}
