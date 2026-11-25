// رسم أعمدة بسيط (server component)
export default function Bars({ data, color = 'var(--accent)', unit = '' }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars">
      {data.map((d, i) => (
        <div key={i} className="bar-col" title={`${d.label}: ${d.value}${unit}`}>
          <div className="bar" style={{ '--i': i, height: `${Math.max(2, (d.value / max) * 100)}%`, background: color }} />
          {(i % 5 === 0 || i === data.length - 1) && <span className="bar-lbl">{d.label.slice(5)}</span>}
        </div>
      ))}
    </div>
  );
}
