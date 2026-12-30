import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { BOT_COOKIE, normBot } from '@/lib/familyScope';
import IslamicSetup from '@/components/IslamicSetup';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function IslamicSetupPage({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams;
  // الإعداد الإسلامي في لوحة بوت القرآن بس
  const botId = normBot(searchParams?.bot || (await cookies()).get(BOT_COOKIE)?.value);
  if (botId !== 'quran') redirect(`/dashboard/${params.id}/islamic-setup?bot=quran`);
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  return (
    <div>
      <h1>🕌 إعداد الخدمات الإسلامية</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>إنشاء الرومات وربط الخدمات الإسلامية بضغطة.</p>
      <IslamicSetup guildId={params.id} />
    </div>
  );
}
