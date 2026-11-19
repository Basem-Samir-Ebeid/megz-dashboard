import { NextResponse } from 'next/server';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensure();
    const { rows } = await q('SELECT * FROM bot_status WHERE id=1');
    const s = rows[0];
    const online = !!s && Date.now() - new Date(s.last_heartbeat).getTime() < 90000;
    return NextResponse.json({ online, guilds: s?.guild_count ?? 0, ping: s?.ping ?? null, lastHeartbeat: s?.last_heartbeat ?? null });
  } catch {
    return NextResponse.json({ online: false }, { status: 500 });
  }
}
