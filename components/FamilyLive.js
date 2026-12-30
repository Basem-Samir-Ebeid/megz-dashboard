'use client';
import { useEffect, useState } from 'react';

// هيرو العيلة الحي: حالة الستة دلوقتي من /api/status (تحديث كل 30 ثانية)
const META = {
  main: ['👑', 'البوت الرئيسي', 'إشراف وكل الخدمات'],
  pop: ['🎤', 'MeGz Pop', 'موسيقى — مجاني'],
  rock: ['🎸', 'MeGz Rock', 'موسيقى — للمشتركين'],
  jazz: ['🎷', 'MeGz Jazz', 'موسيقى — للمشتركين'],
  quran: ['📖', 'MeGz Islamic', 'قرآن وخدمات إسلامية'],
  voice: ['🛡️', 'MeGz Voice', 'حارس الصوت'],
};
const ORDER = ['main', 'pop', 'rock', 'jazz', 'quran', 'voice'];

export default function FamilyLive({ initial = [] }) {
  const [fam, setFam] = useState(initial);
  useEffect(() => {
    let alive = true;
    const load = () => fetch('/api/status').then((r) => r.json()).then((d) => { if (alive && Array.isArray(d.family) && d.family.length) setFam(d.family); }).catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  const byId = Object.fromEntries(fam.map((b) => [b.bot_id, b]));
  const onlineCount = ORDER.filter((id) => byId[id]?.online).length;
  return (
    <section className="home-family-live" aria-label="حالة عيلة البوتات الآن" style={{ marginTop: 26 }}>
      <p style={{ textAlign: 'center', margin: '0 0 14px', fontWeight: 800 }}>
        <span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: onlineCount ? '#3ba55d' : '#ed4245', marginInlineEnd: 8, boxShadow: '0 0 10px rgba(59,165,93,.8)' }} />
        العيلة شغالة دلوقتي: {onlineCount}/6 أونلاين
      </p>
      <div className="grid family-grid">
        {ORDER.map((id) => {
          const b = byId[id] || {};
          const [icon, name, role] = META[id];
          return (
            <div key={id} className="card" style={{ textAlign: 'center', padding: 18, background: 'linear-gradient(160deg,#1e0a33,#12071f)', border: '1px solid rgba(245,197,66,.25)' }}>
              <div style={{ fontSize: 28 }} aria-hidden="true">{icon}</div>
              <h3 style={{ margin: '6px 0 2px', color: '#fff' }}>{name}</h3>
              <p className="muted" style={{ margin: '0 0 10px' }}>{role}</p>
              <p style={{ margin: 0, fontWeight: 700, color: b.online ? '#3ba55d' : '#ed4245' }}>
                {b.online ? '● أونلاين' : '○ أوفلاين'}
                {b.online && b.ping ? <span className="muted" style={{ fontWeight: 400 }}> · {Math.round(b.ping)}ms</span> : null}
                {b.guilds ? <span className="muted" style={{ fontWeight: 400 }}> · {b.guilds} سيرفر</span> : null}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
