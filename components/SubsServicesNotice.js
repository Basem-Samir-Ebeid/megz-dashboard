import Link from 'next/link';

// تنويه ثابت دائمًا: خدمات الاشتراك في السايد بار، وإدارة الاشتراكات في قائمة البروفايل
export default function SubsServicesNotice({ guildId }) {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', marginBottom: 16, borderColor: '#f5c542' }}>
      <span style={{ flex: 1 }}>👑 <b>خدمات الاشتراك:</b> هتلاقيها في السايد بار في «خدمات الاشتراك»، وإدارة الاشتراكات وسجل المدفوعات من قائمة البروفايل فوق.</span>
      <Link href={guildId ? `/dashboard/${guildId}/subscription-services` : '/dashboard'} className="btn sm primary">روح لخدمات الاشتراك</Link>
    </div>
  );
}
