import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { normMusicBot } from '@/lib/family';

export const dynamic = 'force-dynamic';

const ACTIONS = ['pause', 'resume', 'skip', 'prev', 'stop', 'shuffle', 'volume', 'loop', 'play', 'clear', 'remove', 'filter'];

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'music', 'music');
  if (g.res) return g.res;
  const [{ rows: [st] }, { rows: cmds }] = await Promise.all([
    q("SELECT state FROM music_state WHERE guild_id=$1 AND updated_at > NOW() - interval '25 seconds'", [params.id]),
    q("SELECT id, kind, status, result FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'music_%' ORDER BY id DESC LIMIT 3", [params.id]),
  ]);
  const target = normMusicBot(new URL(req.url).searchParams.get('bot'));
  let bot = null;
  try { bot = (await q("SELECT (last_heartbeat > NOW() - interval '3 minutes') AS online FROM bot_family_status WHERE bot_id=$1", [target])).rows[0]; } catch {}
  if (!bot && target === 'main') bot = (await q("SELECT (last_heartbeat > NOW() - interval '90 seconds') AS online FROM bot_status WHERE id=1")).rows[0];
  return NextResponse.json({ ok: true, state: st?.state || null, commands: cmds, online: !!bot?.online });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'music', 'music');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const action = String(b.action || '');
  if (!ACTIONS.includes(action)) return bad('أمر غير معروف');
  const payload = { target_bot: normMusicBot(b.target_bot) };
  if (action === 'volume') payload.value = Math.max(1, Math.min(100, Math.round(Number(b.value) || 50)));
  if (action === 'loop') { if (!['off', 'track', 'queue'].includes(b.value)) return bad('نمط غلط'); payload.value = b.value; }
  if (action === 'play') { payload.query = String(b.query || '').trim().slice(0, 300); if (!payload.query) return bad('اكتب اسم الأغنية أو الرابط'); }
  if (action === 'filter') { if (!['off','bassboost','nightcore','8d','karaoke','vaporwave','lofi'].includes(b.value)) return bad('فلتر غير معروف'); payload.value = b.value; }
  if (action === 'remove') payload.index = Math.max(0, Math.min(500, Math.round(Number(b.index) || 0)));
  const { rows: [c] } = await q("SELECT COUNT(*)::int AS n FROM bot_commands WHERE guild_id=$1 AND status IN ('pending','running')", [params.id]);
  if (c.n >= 10) return bad('فيه أوامر كتير بانتظار التنفيذ، استنى شوية.');
  const { rows: [r] } = await q(
    "INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5) RETURNING id",
    [params.id, `music_${action}`, JSON.stringify(payload), g.session.user.id, g.session.user.name || null]);
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
  if (['play', 'stop', 'clear'].includes(action)) await logActivity(params.id, g.session.user, 'music', `تحكم موسيقى من اللوحة: ${action}`);
  return NextResponse.json({ ok: true, id: r.id });
}
