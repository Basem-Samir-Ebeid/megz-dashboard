import { Card as AxCard } from '@astryxdesign/core/Card';
// كارت موحّد لصفحات إعداد الخدمات (شكل فقط)
export default function FCard({ icon, title, sub, children, body = '', style }) {
  return (
    <AxCard className="card fcard" style={style}>
      <header className="fcard-head"><span className="card-ico fcard-ico">{icon}</span><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div></header>
      <div className={`fcard-body ${body}`}>{children}</div>
    </AxCard>
  );
}
