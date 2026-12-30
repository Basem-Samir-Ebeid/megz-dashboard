import { NextResponse } from 'next/server';
import { q, ensure } from '@/lib/db';
import { getFamily } from '@/lib/family';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensure();
    const { rows } = await q('SELECT * FROM bot_status WHERE id=1');
    const s = rows[0];
    const online = !!s && Date.now() - new Date(s.last_heartbeat).getTime() < 150000;
    const family = await getFamily().then((f) => f.map(({ bot_id, role, name, online: on, guilds, ping: pg, lastHeartbeat, version }) => ({ bot_id, role, name, online: on, guilds, ping: pg, lastHeartbeat, version: version ?? null }))).catch(() => []);
    return NextResponse.json({ online, guilds: s?.guild_count ?? 0, ping: s?.ping ?? null, lastHeartbeat: s?.last_heartbeat ?? null, family }, { headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      'Vercel-CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
    } });
  } catch {
    return NextResponse.json({ online: false, family: [] }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
