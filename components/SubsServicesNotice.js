import Link from 'next/link';

// تنويه ثابت دائمًا: خدمات الاشتراك في تاب بصفحة إدارة الاشتراكات
export default function SubsServicesNotice() {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', marginBottom: 16, borderColor: '#f5c542' }}>
      <span style={{ flex: 1 }}>👑 <b>خدمات الاشتراك:</b> هتلاقيها في تاب «خدمات الاشتراك» جوه صفحة إدارة الاشتراكات.</span>
      <Link href="/dashboard/subscriptions" className="btn sm primary">روح لخدمات الاشتراك</Link>
    </div>
  );
}
