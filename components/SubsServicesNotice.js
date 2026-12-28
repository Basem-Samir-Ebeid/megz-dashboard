'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

// تنويه قابل للإغلاق: خدمات الاشتراك اتنقلت لتاب في صفحة إدارة الاشتراكات
export default function SubsServicesNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(localStorage.getItem('megz_subs_services_notice') !== 'dismissed'); } catch { setShow(true); }
  }, []);
  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem('megz_subs_services_notice', 'dismissed'); } catch {}
  };
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', marginBottom: 16, borderColor: '#f5c542' }}>
      <span style={{ flex: 1 }}>👑 <b>خدمات الاشتراك اتنقلت:</b> هتلاقيها دلوقتي في تاب «خدمات الاشتراك» جوه صفحة إدارة الاشتراكات.</span>
      <Link href="/dashboard/subscriptions" className="btn sm primary">روح لخدمات الاشتراك</Link>
      <button type="button" className="btn sm ghost" aria-label="إغلاق التنويه" onClick={dismiss}>✕</button>
    </div>
  );
}
