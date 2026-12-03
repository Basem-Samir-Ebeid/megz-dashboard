import { redirect } from 'next/navigation';
import StaffForm from '@/components/StaffForm';
import { getSession, hasGuild, STAFF_SECTIONS } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getUsers } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export default async function Staff({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const { rows } = await q('SELECT user_id, sections, note FROM dashboard_staff WHERE guild_id=$1 ORDER BY created_at', [params.id]);
  const names = await getUsers(rows.map((r) => r.user_id));
  return (
    <div>
      <h1>🧑‍💼 طاقم الداشبورد</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>اسمح لأعضاء معينين يدخلوا أقسام محددة من الداشبورد من غير صلاحية Manage Server.</p>
      <StaffForm guildId={params.id} sections={STAFF_SECTIONS} staff={rows.map((r) => ({ ...r, name: names[r.user_id]?.username || null }))} />
    </div>
  );
}
