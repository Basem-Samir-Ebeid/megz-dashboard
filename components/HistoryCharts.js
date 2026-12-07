import { sparkPoints } from '@/lib/historyCore';

// رسوم تاريخية خفيفة (server component، من غير أي مكتبات رسم):
// - أعمدة يومية بنفس ستايل مكوّن Bars الموجود (.bars/.bar-col/.bar)
// - Sparkline SVG لصوت الساعات (دقائق صوت لكل ساعة)
export default function HistoryCharts({ daily = [], hourly = [] }) {
  const bars = (key, color) => {
    const max = Math.max(1, ...daily.map((d) => d[key] || 0));
    return (
      <div className="bars">
        {daily.map((d, i) => (
          <div key={i} className="bar-col" title={`${d.day}: ${d[key]}`}>
            <div className="bar" style={{ '--i': i, height: `${Math.max(2, ((d[key] || 0) / max) * 100)}%`, background: color }} />
            {(i % 5 === 0 || i === daily.length - 1) && <span className="bar-lbl">{String(d.day).slice(5)}</span>}
          </div>
        ))}
      </div>
    );
  };
  const pts = sparkPoints(hourly.map((h) => h.voiceMinutes));
  return (
    <div className="history-charts">
      <section>
        <h3>💬 الرسائل يوميًا</h3>
        {bars('messages', 'var(--accent)')}
      </section>
      <section>
        <h3>📥 الدخول والخروج (صافي النمو)</h3>
        {bars('net', '#2ecc71')}
      </section>
      <section>
        <h3>🎙️ دقائق الصوت بالساعة (الفترة كلها)</h3>
        {pts
          ? (<svg viewBox="0 0 100 32" preserveAspectRatio="none" style={{ width: '100%', height: 80, display: 'block' }} role="img" aria-label="دقائق الصوت بالساعة">
              <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>)
          : <p>مفيش بيانات صوت لسه.</p>}
      </section>
      <section>
        <h3>👥 الأعضاء النشطون يوميًا</h3>
        {bars('activeMembers', '#f39c12')}
      </section>
    </div>
  );
}
