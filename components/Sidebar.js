'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

function Nav({ general, groups, onNavigate }) {
  const path = usePathname();
  const tab = useSearchParams().get('tab');
  const active = (it) => path === it.path && (!it.tab || (tab || 'services') === it.tab);
  const Item = ({ it }) => (
    <Link href={it.tab ? `${it.path}?tab=${it.tab}` : it.path} onClick={onNavigate}
      className={`nav-item ${active(it) ? 'active' : ''} ${it.soon ? 'soon' : ''}`}>
      <span className="nav-ico">{it.icon}</span>
      <span className="nav-label">{it.label}</span>
      {it.crown && <span className={`nav-crown ${it.locked ? 'locked' : ''}`} title={it.locked ? 'للمشتركين' : 'مميزة'}>👑</span>}
      {it.dot && <span className={`nav-dot ${it.dot}`} />}
    </Link>
  );
  return (
    <>
      <div className="nav-group"><div className="nav-title">عام</div>{general.map((it) => <Item key={it.label} it={it} />)}</div>
      {groups.map((g) => (
        <div key={g.title} className="nav-group"><div className="nav-title">{g.title}</div>{g.items.map((it) => <Item key={it.label} it={it} />)}</div>
      ))}
    </>
  );
}

export default function Sidebar(props) {
  const [open, setOpen] = useState(false);
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <button className="btn sm side-toggle" onClick={() => setOpen(!open)}>☰ القائمة</button>
      <div className="side-body">
        <Suspense fallback={null}><Nav {...props} onNavigate={() => setOpen(false)} /></Suspense>
      </div>
    </aside>
  );
}
