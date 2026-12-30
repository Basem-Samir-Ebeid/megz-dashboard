import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import SupportChat from '@/components/SupportChat';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'رسائل الإدارة — M̷e̷G̷z̷' };

export default async function SupportPage() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  return (
    <main className="container">
      <SupportChat />
    </main>
  );
}
