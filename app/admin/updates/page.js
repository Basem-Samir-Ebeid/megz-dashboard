import { Card as AxCard } from '@astryxdesign/core/Card';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';
import AdminLogin from '@/components/AdminLogin';
import AdminBotUpdates from '@/components/AdminBotUpdates';
import { listBotUpdates, getUpdateSettings } from '@/lib/botUpdates';

export const dynamic = 'force-dynamic';

// تحديثات البوت: إنشاء ونشر إشعارات الخدمات اللي زادت/اتعدلت/اتحذفت — للمالك فقط.
export default async function AdminUpdatesPage() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!isOwner(s.user.id)) {
    return <main className="container"><AxCard className="card empty">🔒 الصفحة دي لمالك البوت بس.</AxCard></main>;
  }
  if (!(await gateOk(s.id))) {
    return <main className="container"><AdminLogin /></main>;
  }
  await ensure();
  const [rows, settings, guildRows] = await Promise.all([
    listBotUpdates().catch(() => []),
    getUpdateSettings().catch(() => ({})),
    q('SELECT guild_id, name, member_count FROM bot_guilds ORDER BY member_count DESC NULLS LAST, name LIMIT 100')
      .then((r) => r.rows).catch(() => []),
  ]);
  return (
    <main className="container">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0 }}>🚀 تحديثات البوت</h1>
        <Link href="/admin" className="btn ghost sm">→ لوحة المالك</Link>
        <Link href="/updates" className="btn ghost sm">👁️ صفحة التحديثات للمستخدمين</Link>
      </div>
      <AdminBotUpdates initial={rows} initialSettings={settings} initialGuilds={guildRows} />
    </main>
  );
}
