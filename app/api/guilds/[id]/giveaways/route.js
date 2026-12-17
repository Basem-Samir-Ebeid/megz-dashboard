import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getChannels } from '@/lib/discord';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'giveaways', 'giveaways');
  if (g.res) return g.res;
  const [{ rows }, { rows: cmds }] = await Promise.all([
    q(`SELECT g.id, g.prize, g.winners, g.ends_at, g.ended, g.cancelled, g.entry_mode, g.winners_list, g.channel_id,
         (SELECT COUNT(*)::int FROM giveaway_entries e WHERE e.giveaway_id=g.id) AS entries
       FROM giveaways g WHERE g.guild_id=$1 ORDER BY g.id DESC LIMIT 30`, [params.id]),
    q("SELECT id, kind, status, result FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'giveaway_%' ORDER BY id DESC LIMIT 1", [params.id]),
  ]);
  return NextResponse.json({ ok: true, items: rows, last: cmds[0] || null });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'giveaways', 'giveaways');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const queue = async (kind, payload) => {
    const { rows: [c] } = await q("SELECT COUNT(*)::int AS n FROM bot_commands WHERE guild_id=$1 AND status IN ('pending','running')", [params.id]);
    if (c.n >= 10) return bad('فيه أوامر كتير بانتظار التنفيذ، استنى شوية.');
    await q('INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5)', [params.id, kind, JSON.stringify(payload), g.session.user.id, g.session.user.name || null]);
    try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
    return NextResponse.json({ ok: true });
  };
  if (['end', 'reroll', 'cancel'].includes(b.action)) {
    const id = Number(b.id);
    const { rows: [r] } = await q('SELECT id, ended FROM giveaways WHERE id=$1 AND guild_id=$2', [id, params.id]);
    if (!r) return bad('السحب مش موجود');
    if (b.action === 'reroll' && !r.ended) return bad('السحب لسه شغال');
    if (b.action !== 'reroll' && r.ended) return bad('السحب انتهى بالفعل');
    await logActivity(params.id, g.session.user, 'giveaways', `قيف أواي #${id}: ${b.action}`);
    return queue(`giveaway_${b.action}`, { id });
  }
  const channel = String(b.channel_id || '');
  if (!/^\d{17,20}$/.test(channel)) return bad('اختار روم');
  const prize = String(b.prize || '').trim().slice(0, 200);
  if (!prize) return bad('اكتب الجائزة');
  const minutes = Math.round(Number(b.minutes));
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 30 * 1440) return bad('المدة من دقيقة لحد 30 يوم');
  const winners = Math.max(1, Math.min(20, Math.round(Number(b.winners) || 1)));
  const mode = b.mode === 'reaction' ? 'reaction' : 'button';
  const chans = await getChannels(params.id);
  if (chans && !chans.some((c) => c.id === channel && (c.type === 0 || c.type === 5))) return bad('الروم ده مش تابع للسيرفر');
  const { rows: [act] } = await q('SELECT COUNT(*)::int AS n FROM giveaways WHERE guild_id=$1 AND NOT ended', [params.id]);
  if (act.n >= 10) return bad('فيه 10 سحوبات شغالة، استنى لحد ما واحد يخلص.');
  await logActivity(params.id, g.session.user, 'giveaways', 'إنشاء قيف أواي');
  return queue('giveaway_create', { channel_id: channel, prize, minutes, winners, mode });
}
