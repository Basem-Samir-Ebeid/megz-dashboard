import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';

// صورة إيصال التحويل: للمالك فقط (بعد دخول لوحة المالك)
export async function GET(_req, { params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s || !isOwner(s.user.id) || !(await gateOk(s.id))) return new Response('forbidden', { status: 403 });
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
