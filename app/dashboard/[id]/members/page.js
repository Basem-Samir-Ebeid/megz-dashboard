import { redirect } from 'next/navigation';
import MembersForm from '@/components/MembersForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Members({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'members')) redirect('/dashboard');
  await ensure();
  return (
    <div>
      <h1>👥 إدارة الأعضاء</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>ابحث عن أي عضو بالاسم أو الـ ID، واعمله حظر أو طرد أو تايم آوت من هنا. كل إجراء بيتسجّل في سجل نشاط اللوحة وفي سجل ديسكورد.</p>
      <MembersForm guildId={params.id} />
    </div>
  );
}
