import { redirect } from 'next/navigation';
import TransferForm from '@/components/TransferForm';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Transfer({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  return (
    <div>
      <h1>📦 تصدير واستيراد الإعدادات</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>نسخة من إعدادات كل الخدمات في ملف واحد، وترجعها بضغطة.</p>
      <TransferForm guildId={params.id} />
    </div>
  );
}
