import { Card as AxCard } from '@astryxdesign/core/Card';
import { redirect } from 'next/navigation';
import FamilyBots from '@/components/FamilyBots';
import AdminLogin from '@/components/AdminLogin';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';

// 👨‍👩‍👧 عائلة البوتات: صفحة مستقلة من السايد بار (للمالك بس + بوابة كلمة سر الأدمن،
// نفس حماية قسم العيلة في /admin اللي لسه شغال زي ما هو).
export default async function FamilyPage() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!isOwner(s.user.id)) {
    return <AxCard className="card empty">🔒 الصفحة دي لمالك البوت بس.</AxCard>;
  }
  if (!(await gateOk(s.id))) {
    return (
      <>
        <h1>👨‍👩‍👧 عائلة البوتات</h1>
        <p className="muted">سجّل دخول الأدمن عشان تفتح حالة العيلة وروابط الدعوة.</p>
        <AdminLogin />
      </>
    );
  }
  return (
    <>
      <h1>👨‍👩‍👧 عائلة البوتات</h1>
      <p className="muted">حالة بوتات العيلة الستة، وحط الـ Client ID بتاع كل بوت عشان يظهر رابط دعوته للسيرفر.</p>
      <FamilyBots />
    </>
  );
}
