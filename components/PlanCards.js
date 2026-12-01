'use client';
import { useState } from 'react';

// كروت خطط الاشتراك: تبديل شهري/سنوي + كارت مجاني + كارت مميز. الداتا بتتجهز سيرفر-سايد في صفحة الاشتراك
export default function PlanCards({ guildId, free, monthly, yearly }) {
  const hasYearly = yearly.length > 0;
  const [per, setPer] = useState('month');
  const list = per === 'year' ? yearly : monthly;
  let save = 0;
  for (const y of yearly) {
    const m = monthly.find((x) => x.name === y.name);
    if (m?.price_num > 0 && y.price_num > 0 && m.price_num * 12 > y.price_num) save = Math.max(save, Math.round((1 - y.price_num / (m.price_num * 12)) * 100));
  }

  const Card = ({ pl }) => (
    <div className={`pcard ${pl.hero ? 'phero' : ''}`}>
      {pl.hero && <span className="phero-badge">⭐ الأفضل قيمة</span>}
      <div className="picon">{pl.icon}</div>
      <h3>{pl.name}</h3>
      {pl.desc && <p className="muted" style={{ fontSize: '.85rem', margin: '2px 0 0' }}>{pl.desc}</p>}
      <div className="pprice">{pl.perMonth}{pl.unit ? <span> {pl.unit}</span> : null}</div>
      <div className="muted ptotal">{pl.total ? `أدفع سنويًا ${pl.total} جنيه` : '\u00A0'}</div>
      <ul className="pcheck">{pl.items.map((t) => <li key={t}>{t}</li>)}</ul>
      {pl.current ? <span className="btn pbtn current">خطتك الحالية ✅</span>
        : pl.free ? null
        : <a className="btn primary pbtn" href={`/dashboard/${guildId}/subscription?plan=${pl.id}#pay`}>اشترك الآن</a>}
    </div>
  );

  return (
    <div>
      {hasYearly && (
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div className="ptoggle">
            <button type="button" className={per === 'month' ? 'on' : ''} onClick={() => setPer('month')}>شهري</button>
            <button type="button" className={per === 'year' ? 'on' : ''} onClick={() => setPer('year')}>سنوي{save > 0 && <span className="psave">{`وفّر حتى ${save}%`}</span>}</button>
          </div>
        </div>
      )}
      <div className="pcards">
        <Card pl={free} />
        {list.map((pl) => <Card key={`${per}-${pl.id}`} pl={pl} />)}
      </div>
    </div>
  );
}
