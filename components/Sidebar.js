'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const COLORS = ['#7c5cff', '#2ea8ff', '#ffb84d', '#ff5c7a', '#2ecc71', '#c26bff', '#19c9b8', '#ff8a4d', '#6c7bff', '#e056a0'];

function Chevron() {
  return <svg className="sec-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
}

function Nav({ groups, onNavigate }) {
  const path = usePathname();
  const tab = useSearchParams().get('tab');
  const active = (it) => path === it.path && (!it.tab || (tab || 'services') === it.tab);
  const [open, setOpen] = useState({});
  const [ready, setReady] = useState(false);
  const activeTitle = groups.find((g) => g.items.some(active))?.title;

  // التهيئة مرة واحدة بس عند أول تحميل (من المحفوظ في localStorage).
  // قبل كده الـ effect كان بيشتغل مع كل تنقّل (عشان اعتماده على activeTitle) وبيعاير حالة الجروبات من الأول،
  // فالجروبات كانت بتقفل وتفتح وتتحرك أثناء التنقّل والضغطة الأولى على أي لينك كانت بتضيع وسط الحركة.
  useEffect(() => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('megz_side_open') || '{}'); } catch { /* ignore */ }
    const init = {};
    groups.forEach((g, i) => { init[g.title] = saved[g.title] ?? i === 0; });
    if (activeTitle) init[activeTitle] = true;
    setOpen(init); setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // مع التنقّل: افتح جروب الصفحة الحالية بس (دمج)، من غير ما تقفل أو تعيد ضبط أي جروب تاني
  useEffect(() => {
    if (activeTitle) setOpen((o) => (o[activeTitle] ? o : { ...o, [activeTitle]: true }));
  }, [activeTitle]);

  const toggle = (title) => setOpen((o) => {
    const n = { ...o, [title]: !o[title] };
    try { localStorage.setItem('megz_side_open', JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  });

  return (
    <>
      {groups.map((g, gi) => {
        const isOpen = !!open[g.title];
        return (
          <div key={g.title} className={`nav-sec ${isOpen ? 'open' : ''} ${ready ? 'ready' : ''}`} style={{ '--c': COLORS[gi % COLORS.length] }}>
            <button type="button" className="nav-sec-head" onClick={() => toggle(g.title)} aria-expanded={isOpen}>
              <span className="sec-dot" />
              <span className="sec-title">{g.title}</span>
              <span className="sec-count">{g.items.length}</span>
              <Chevron />
            </button>
            <div className="nav-sec-body"><div className="nav-sec-inner">
              {g.items.map((it) => (
                <Link key={it.label} prefetch={false} href={it.tab ? `${it.path}?tab=${it.tab}` : it.path} onClick={onNavigate}
                  className={`nav-item ${active(it) ? 'active' : ''} ${it.soon ? 'soon' : ''} ${it.cta ? 'nav-cta' : ''}`}>
                  <span className="nav-ico">{it.icon}</span>
                  <span className="nav-label">{it.label}</span>
                  {it.crown && <span className={`nav-crown ${it.locked ? 'locked' : ''}`} title={it.locked ? 'للمشتركين' : 'مميزة'}>👑</span>}
                  {it.dot && <span className={`nav-dot ${it.dot}`} title={it.dot === 'on' ? 'الخدمة مفعّلة' : 'الخدمة مش مفعّلة'} />}
                </Link>
              ))}
            </div></div>
          </div>
        );
      })}
    </>
  );
}

export default function Sidebar({ general = [], groups = [] }) {
  const [open, setOpen] = useState(false);
  const all = general.length ? [{ title: 'عام', items: general }, ...groups] : groups;
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <button className="btn sm side-toggle" onClick={() => setOpen(!open)}>☰ القائمة</button>
      <div className="side-body">
        <Suspense fallback={null}><Nav groups={all} onNavigate={() => setOpen(false)} /></Suspense>
      </div>
    </aside>
  );
}
