'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// جرس الإشعارات في البار العلوي: زرار بعدّاد، وقايمة منسدلة فيها تنبيهات صحة البوت.
export default function BotBellMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const worst = items.some((i) => i.sev === 'bad') ? 'bad' : 'warn';
  return (
    <div className="bell" ref={ref}>
      <button type="button" className={`bell-btn ${worst}`} aria-label="إشعارات البوت" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
          <path d="M10.3 20a2 2 0 0 0 3.4 0" />
        </svg>
        <span className="bell-badge">{items.length}</span>
      </button>
      {open && (
        <div className="bell-menu" role="alert">
          <div className="bell-head">إشعارات البوت</div>
          {items.map((it) => (
            <Link key={`${it.sev}-${it.title}`} href={it.href} className={`bell-item ${it.sev}`} onClick={() => setOpen(false)}>
              <span className="ic">{it.icon}</span>
              <span className="bell-txt"><b>{it.title}</b><span className="muted">{it.subA}{it.subB}</span></span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
