import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { adminRoleForSession } from '@/lib/adminRoles';

export const dynamic = 'force-dynamic';

// صورة إيصال التحويل: للمالك والمشرف (اللي بيراجع طلبات الدفع) بس
export async function GET(_req, { params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  const role = await adminRoleForSession(s);
  if (role !== 'owner' && role !== 'moderator') return new Response('forbidden', { status: 403 });
  const id = Number(params.id);
  if (!Number.isInteger(id)) return new Response('not found', { status: 404 });
  await ensure();
  const { rows } = await q('SELECT receipt, receipt_mime FROM payment_requests WHERE id=$1 AND receipt IS NOT NULL', [id]);
  if (!rows[0]) return new Response('not found', { status: 404 });
  return new Response(rows[0].receipt, {
    headers: {
      'Content-Type': rows[0].receipt_mime || 'image/png',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; sandbox",
    },
  });
}
