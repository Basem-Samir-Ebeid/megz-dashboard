import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s || !hasGuild(s, params.id)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  await ensure();
  const { rows } = await q('SELECT * FROM backups WHERE id=$1 AND guild_id=$2', [Number(params.bid) || 0, params.id]);
  if (!rows[0]) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return new NextResponse(JSON.stringify(rows[0].data, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="megz-backup-${rows[0].id}.json"` },
  });
}
