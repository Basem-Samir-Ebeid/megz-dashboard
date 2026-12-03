import { redirect } from 'next/navigation';
import EconomyForm from '@/components/EconomyForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Economy({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'economy')) redirect('/dashboard');
  await ensure();
  return (
    <div>
      <h1>💰 إدارة الاقتصاد</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>شوف أغنى الأعضاء، أو دوّر على عضو، وعدّل رصيده أو لفله. كل تعديل بيتسجّل في سجل نشاط اللوحة. إضافة أيتمز للمتجر من صفحة «متجر النقاط».</p>
      <EconomyForm guildId={params.id} />
    </div>
  );
}
