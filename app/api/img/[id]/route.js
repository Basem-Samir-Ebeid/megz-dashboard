import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_req, { params }) {
  params = await params; // Next 15: params is a Promise
  if (!/^[a-f0-9]{32}$/.test(params.id)) return new Response('not found', { status: 404 });
  await ensure();
  const { rows } = await q('SELECT mime, data FROM images WHERE id=$1', [params.id]);
  if (!rows[0]) return new Response('not found', { status: 404 });
  return new Response(rows[0].data, {
    headers: {
      'Content-Type': rows[0].mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
