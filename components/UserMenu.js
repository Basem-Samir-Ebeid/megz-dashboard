'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// قائمة البروفايل في الشريط العلوي: لوحة التحكم، الراتب اليومي، محفظتي، الاشتراك، تفعيل الرمز، الأوامر، المساعدة، خروج
// العناوين بتوصل مترجمة جاهزة من الـ Topbar (نفس نظام tr بتاع الشريط العلوي) — والنقطة الدهبية بتظهر على «الراتب اليومي» لو راتب النهاردة لسه ما اتستلمش
export default function UserMenu({ name, avatar, owner, labels, dailyReady }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const btn = useRef(null);
  useEffect(() => {
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open ]);
  const items = [
    ...(owner ? [{ icon: '👑', label: labels.admin, href: '/admin' }] : []),
    { icon: '📊', label: labels.dashboard, href: '/dashboard' },
    { icon: '🤖', label: labels.aiBuilder, href: '/ai-builder' },
    { icon: '🧩', label: labels.templates, href: '/templates' },
    { icon: '📈', label: labels.analytics, href: '/analytics' },
    { icon: '🏢', label: labels.agency, href: '/agency' },
    { icon: '🎁', label: labels.daily, href: '/dashboard/daily', dot: !!dailyReady },
    { icon: '🪙', label: labels.wallet, href: '/dashboard/wallet' },
    'sep',
    { icon: '✨', label: labels.subscription, href: '/dashboard/subscriptions', gold: true },
    { icon: '🔑', label: labels.redeem, href: '/redeem', gold: true },
    'sep',
    { icon: '⚡', label: labels.commands, href: '/commands' },
    { icon: '💬', label: labels.support, href: '/support' },
    { icon: '❓', label: labels.help, href: '/docs' },
    'sep',
    { icon: '🚪', label: labels.logout, href: '/api/auth/logout', red: true, plain: true },
  ];
  return (
    <div className="umenu" ref={box}>
      <button type="button" ref={btn} className="umenu-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={labels.profileMenu}>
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
              : <Link key={it.label} href={it.href} className={`umenu-item ${it.gold ? 'gold' : ''}`} role="menuitem" onClick={() => setOpen(false)}><span>{it.label}{it.dot ? <i className="umenu-dot" aria-hidden="true" /> : null}</span><em>{it.icon}</em></Link>
          ))}
      </div>
    </div>
  );
}
