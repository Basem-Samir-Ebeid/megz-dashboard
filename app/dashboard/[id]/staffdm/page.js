import { redirect } from 'next/navigation';
import StaffDMForm from '@/components/StaffDMForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function StaffDM({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'staffdm')) redirect('/dashboard');
  await ensure();
  return (
    <div>
      <h1>💬 رسائل الإدارة</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>ابعت رسالة رسمية لعضو في الخاص وتابع ردوده. بتظهر للعضو كرسالة من إدارة السيرفر، وهو يرد عليها خلال المدة اللي تحددها.</p>
      <StaffDMForm guildId={params.id} />
    </div>
  );
}
