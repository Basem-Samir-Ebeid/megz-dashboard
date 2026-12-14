import { redirect } from 'next/navigation';
import { getSession, hasGuild } from '@/lib/session';
import SmartStudio from '@/components/SmartStudio';

export const dynamic = 'force-dynamic';

export default async function SmartPage({ params }) {
  params = await params;
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  return (
    <div>
      <h1>🧠 الأوامر الذكية والإشراف</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>
        أوامر مخصصة سهلة بشروط وأزرار ودخل، استثناءات وتصعيد الأوتومود، مراجعة استئنافات الحظر،
        عمليات رتب جماعية، وتسمية نظام السمعة.
      </p>
      <SmartStudio guildId={params.id} />
    </div>
  );
}
