import { Card as AxCard } from '@astryxdesign/core/Card';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';
import AdminLogin from '@/components/AdminLogin';
import TestimonialsAdmin from '@/components/TestimonialsAdmin';
import { listAllReviews } from '@/lib/reviews';

export const dynamic = 'force-dynamic';

// مراجعة الشهادات: البوت بيجمعها من أصحاب السيرفرات، والنشر هنا بعد موافقتهم الصريحة.
export default async function TestimonialsPage() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!isOwner(s.user.id)) {
    return <main className="container"><AxCard className="card empty">🔒 الصفحة دي لمالك البوت بس.</AxCard></main>;
  }
  if (!(await gateOk(s.id))) {
    return <main className="container"><AdminLogin /></main>;
  }
  await ensure();
  const rows = await listAllReviews(100).catch(() => []);
  return (
    <main className="container">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0 }}>⭐ آراء المستخدمين</h1>
        <Link href="/admin" className="btn ghost sm">→ لوحة المالك</Link>
        <Link href="/admin/business" className="btn ghost sm">📊 الأعمال</Link>
      </div>
      <TestimonialsAdmin rows={rows.map((r) => ({ ...r, created_at: r.created_at?.toISOString ? r.created_at.toISOString() : r.created_at }))} />
    </main>
  );
}
