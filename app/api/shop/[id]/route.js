import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { balanceOf } from '@/lib/shop';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

async function base(req, id) {
  if (!/^\d{17,20}$/.test(id)) return { res: bad('سيرفر غير صالح', 404) };
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s) return { res: bad('سجّل دخولك الأول', 401) };
  await ensure();
  const { rows } = await q('SELECT name, icon FROM bot_guilds WHERE guild_id=$1', [id]);
  if (!rows[0]) return { res: bad('المتجر مش موجود', 404) };
  return { s, guild: rows[0] };
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const b = await base(req, params.id);
  if (b.res) return b.res;
  const url = new URL(req.url);
  const cmd = Number(url.searchParams.get('cmd'));
  if (cmd) {
    const { rows } = await q('SELECT status, result FROM bot_commands WHERE id=$1 AND guild_id=$2 AND created_by=$3 AND kind=$4', [cmd, params.id, b.s.user.id, 'shop_buy']);
    return NextResponse.json({ ok: true, cmd: rows[0] || null });
  }
  const [items, bal] = await Promise.all([
    q('SELECT id, name, description, price, kind, duration_days, stock FROM shop_items WHERE guild_id=$1 AND active ORDER BY sort, id', [params.id]),
    balanceOf(params.id, b.s.user.id),
  ]);
  return NextResponse.json({ ok: true, items: items.rows, balance: bal, guild: b.guild.name });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const b = await base(req, params.id);
  if (b.res) return b.res;
  if (!(req.headers.get('content-type') || '').includes('application/json')) return bad('bad request');
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const itemId = Number(body.item_id);
  const { rows: [it] } = await q('SELECT id FROM shop_items WHERE id=$1 AND guild_id=$2 AND active', [itemId, params.id]);
  if (!it) return bad('العرض مش متاح');
  const { rows: [pend] } = await q("SELECT COUNT(*)::int AS n FROM bot_commands WHERE guild_id=$1 AND created_by=$2 AND kind='shop_buy' AND status IN ('pending','running')", [params.id, b.s.user.id]);
  if (pend.n >= 1) return bad('استنى لحد ما الطلب اللي قبله يخلص.');
  const { rows: [r] } = await q('INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5) RETURNING id', [params.id, 'shop_buy', JSON.stringify({ item_id: itemId }), b.s.user.id, b.s.user.name || null]);
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
  return NextResponse.json({ ok: true, cmd: r.id });
}
