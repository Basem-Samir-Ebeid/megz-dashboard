'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// قائمة البروفايل في الشريط العلوي: لوحة التحكم، الراتب اليومي، محفظتي، الاشتراك، تفعيل الرمز، الأوامر، المساعدة، خروج
export default function UserMenu({ name, avatar, en, owner }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, []);
  const items = [
    ...(owner ? [{ icon: '👑', label: 'Admin', href: '/admin' }] : []),
    { icon: '🎛️', label: 'لوحة التحكم', href: '/dashboard' },
    { icon: '🎁', label: 'الراتب اليومي', href: '/dashboard/daily' },
    { icon: '🪙', label: 'محفظتي', href: '/dashboard/wallet' },
    'sep',
    { icon: '✨', label: 'إدارة الاشتراك', href: '/dashboard/subscriptions', gold: true },
    { icon: '🔑', label: 'تفعيل الرمز', href: '/redeem', gold: true },
    'sep',
    { icon: '⌨️', label: 'الأوامر', href: '/commands' },
    { icon: '❓', label: 'المساعدة', href: '/docs' },
    'sep',
    { icon: '🚪', label: 'تسجيل الخروج', href: '/api/auth/logout', red: true, plain: true },
  ];
  return (
    <div className="umenu" ref={box}>
      <button type="button" className="umenu-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={en ? 'Profile menu' : 'قائمة البروفايل'}>
        <img src={avatar} alt="" />
        <span>{name}</span>
        <i className={`umenu-caret ${open ? 'up' : ''}`} />
      </button>
      <div className={`umenu-pop ${open ? 'on' : ''}`} role="menu" aria-hidden={open ? undefined : 'true'}>
          <div className="umenu-head">
            <img src={avatar} alt="" />
            <b>{name}</b>
          </div>
          {items.map((it, i) => it === 'sep' ? <div key={i} className="umenu-sep" /> : (
            it.plain
              ? <a key={it.label} href={it.href} className={`umenu-item ${it.red ? 'red' : ''}`} role="menuitem"><span>{it.label}</span><em>{it.icon}</em></a>
              : <Link key={it.label} href={it.href} className={`umenu-item ${it.gold ? 'gold' : ''}`} role="menuitem" onClick={() => setOpen(false)}><span>{it.label}</span><em>{it.icon}</em></Link>
          ))}
      </div>
    </div>
  );
}
