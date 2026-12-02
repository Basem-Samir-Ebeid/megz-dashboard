'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// قائمة موبايل (هامبرجر) بنفس لينكات الـ topnav — بتظهر بس ≤1100px لما اللينكات العادية تختفي.
// بتتستخدم في الهيدر العام بس (مش داشبورد السيرفر اللي عنده سايدبار).
export default function MobileNav({ links, label }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open ]);

  return (
    <div className="mnav" ref={box}>
      <button type="button" className="icon-btn" onClick={() => setOpen((o) => !o)} title={label} aria-label={label} aria-expanded={open} aria-haspopup="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <nav className="mnav-panel" aria-label="mobile">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</Link>
          ))}
        </nav>
      )}
    </div>
  );
}
