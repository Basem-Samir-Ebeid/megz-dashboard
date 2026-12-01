'use client';
import { useEffect, useState } from 'react';

// مؤشر «البوت لايف» في التوب بار: نقطة خضرا نابضة + كلمة لايف، من غير عدد سيرفرات.
export default function LiveBadge({ en }) {
  const [online, setOnline] = useState(null);
  useEffect(() => {
    let stop = false;
    const tick = () => fetch('/api/status').then((r) => r.json()).then((j) => { if (!stop) setOnline(!!j.online); }).catch(() => {});
    tick();
    const t = setInterval(tick, 60000);
    return () => { stop = true; clearInterval(t); };
  }, []);
  if (online === null) return null;
  return (
    <span className={`live-badge ${online ? 'on' : 'off'}`} title={en ? (online ? 'Bot is online' : 'Bot is offline') : (online ? 'البوت شغال' : 'البوت مش متصل')}>
      <span className="live-dot" />
      <span>{online ? (en ? 'Live' : 'لايف') : (en ? 'Offline' : 'أوفلاين')}</span>
    </span>
  );
}
