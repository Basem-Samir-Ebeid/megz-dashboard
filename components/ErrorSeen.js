'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// تعليم "آخر خطأ في البوت" كمقروء: بنخزن توقيت آخر خطأ اتشاف في كوكي على المتصفح،
// وجرس الإشعارات في البار العلوي بيقارن وبيخفي تنبيه الخطأ لحد ما يظهر خطأ أجدد.
export default function ErrorSeen({ ts, children }) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const mark = async () => {
    if (done) return;
    const r = await fetch('/api/bot-error-seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ts }) }).catch(() => null);
    if (!r?.ok) return;
    setDone(true);
    router.refresh();
  };
  return (
    <div className={`err-seen${done ? ' done' : ''}`} role="button" tabIndex={0} onClick={mark} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mark(); } }}>
      {children}
      <p className="muted err-seen-hint">{done ? '✓ اتعلّم كمقروء — تنبيه الجرس اختفى لحد ما يظهر خطأ جديد' : '👆 دوس على الخطأ عشان تعلّمه كمقروء ويختفي تنبيه الجرس'}</p>
    </div>
  );
}
