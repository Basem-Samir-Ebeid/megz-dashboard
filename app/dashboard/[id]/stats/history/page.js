import { redirect } from 'next/navigation';
import Link from 'next/link';
import HistoryCharts from '@/components/HistoryCharts';
import { getSession, hasGuild } from '@/lib/session';
import { ensure } from '@/lib/db';
import { getHistory } from '@/lib/history';
import { clampRange } from '@/lib/historyCore';
import { fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';

// رسوم النشاط التاريخية: سلاسل يومية (رسائل/دخول/خروج/نشطون) + صوت بالساعة
// من جداول موديول activity (wave-1). نفس بيانات API: /api/guilds/[id]/history?range=
export default async function HistoryPage({ params, searchParams }) {
  params = await params;
  searchParams = await searchParams;
  const DAYS = clampRange(searchParams?.range);
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id, 'stats')) redirect('/dashboard');
  await ensure();
  const { daily, hourly, totals } = await getHistory(params.id, DAYS);
  return (
    <main>
      <h1>📈 النشاط التاريخي</h1>
      <nav>
        {[7, 30, 90].map((d) => (
          <Link key={d} href={`/dashboard/${params.id}/stats/history?range=${d}`}>{d} يوم{d === DAYS ? ' ✓' : ''}</Link>
        ))}
        {' · '}
        <Link href={`/dashboard/${params.id}/stats`}>رجوع للإحصائيات</Link>
      </nav>
      <div className="cards">
        <div>💬 رسائل الفترة: <b>{fmt(totals.messages)}</b></div>
        <div>📥 دخول: <b>{fmt(totals.joins)}</b> · 📤 خروج: <b>{fmt(totals.leaves)}</b></div>
        <div>🎙️ ساعات صوت: <b>{fmt(Math.round(totals.voiceMinutes / 60))}</b></div>
        <div>👥 ذروة النشطين يوميًا: <b>{fmt(totals.activePeak)}</b></div>
      </div>
      <HistoryCharts daily={daily} hourly={hourly} />
      <p>البيانات الخام كـ JSON: <code>/api/guilds/{params.id}/history?range={DAYS}</code></p>
    </main>
  );
}
