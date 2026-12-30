import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getRoles, isRiskyRole } from '@/lib/discord';
import { logActivity } from '@/lib/platform';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const [items, purchases, st] = await Promise.all([
    q('SELECT * FROM shop_items WHERE guild_id=$1 ORDER BY sort, id', [params.id]),
    q('SELECT id, user_id, item_name, price, status, source, created_at, expires_at FROM shop_purchases WHERE guild_id=$1 ORDER BY id DESC LIMIT 40', [params.id]),
    q('SELECT log_channel FROM shop_settings WHERE guild_id=$1', [params.id]),
  ]);
  return NextResponse.json({ ok: true, items: items.rows, purchases: purchases.rows, log_channel: st.rows[0]?.log_channel || '' });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const gid = params.id;
  const log = (t) => logActivity(gid, g.session.user, 'shop', t);

  if (b.action === 'settings') {
    const ch = /^\d{17,20}$/.test(String(b.log_channel || '')) ? String(b.log_channel) : '';
    await q('INSERT INTO shop_settings(guild_id,log_channel) VALUES($1,$2) ON CONFLICT (guild_id) DO UPDATE SET log_channel=EXCLUDED.log_channel', [gid, ch]);
    await notifyConfig(gid, 'shop');
    await log('تعديل إعدادات المتجر');
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'delete') {
    await q('DELETE FROM shop_items WHERE id=$1 AND guild_id=$2', [Number(b.id), gid]);
    await notifyConfig(gid, 'shop');
    await log(`حذف عرض #${Number(b.id)}`);
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'toggle') {
    await q('UPDATE shop_items SET active = NOT active WHERE id=$1 AND guild_id=$2', [Number(b.id), gid]);
    await notifyConfig(gid, 'shop');
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'deliver') {
    await q("UPDATE shop_purchases SET status='done' WHERE id=$1 AND guild_id=$2 AND status='pending'", [Number(b.id), gid]);
    await log(`تسليم مشترى #${Number(b.id)}`);
    return NextResponse.json({ ok: true });
  }
  if (b.action !== 'save') return bad('أمر غير معروف');

  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) return bad('اكتب اسم العرض');
  const price = Math.round(Number(b.price));
  if (!Number.isFinite(price) || price < 1 || price > 100000000) return bad('السعر لازم يكون رقم موجب');
  const kind = b.kind === 'perk' ? 'perk' : 'role';
  const days = Math.max(0, Math.min(3650, Math.round(Number(b.duration_days) || 0)));
  const stock = b.stock === '' || b.stock == null ? -1 : Math.max(0, Math.min(1000000, Math.round(Number(b.stock))));
  const maxPer = Math.max(0, Math.min(1000, Math.round(Number(b.max_per_user) || 0)));
  let roleId = null;
  if (kind === 'role') {
    roleId = String(b.role_id || '');
    const roles = await getRoles(gid);
    const r = roles?.find((x) => x.id === roleId);
    if (!r) return bad('اختار رتبة صحيحة');
    if (r.id === gid || r.managed) return bad('الرتبة دي مينفعش تتباع');
    if (isRiskyRole(r)) return bad('الرتبة دي فيها صلاحيات إدارية، مينفعش تتباع. اختار رتبة عادية.');
  }
  const f = [gid, name, String(b.description || '').slice(0, 200), price, kind, roleId, kind === 'role' ? days : 0, stock, maxPer, b.active !== false];
  if (b.id) {
    await q('UPDATE shop_items SET name=$2, description=$3, price=$4, kind=$5, role_id=$6, duration_days=$7, stock=$8, max_per_user=$9, active=$10 WHERE id=$11 AND guild_id=$1', [...f, Number(b.id)]);
  } else {
    const { rows: [c] } = await q('SELECT COUNT(*)::int AS n FROM shop_items WHERE guild_id=$1', [gid]);
    if (c.n >= 25) return bad('الحد الأقصى 25 عرض');
    await q('INSERT INTO shop_items(guild_id,name,description,price,kind,role_id,duration_days,stock,max_per_user,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', f);
  }
  await notifyConfig(gid, 'shop');
  await log(`حفظ عرض: ${name}`);
  return NextResponse.json({ ok: true });
}
