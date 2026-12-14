import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, pool } from '@/lib/db';
import { bad } from '@/lib/guard';
import { adminRoleForSession } from '@/lib/adminRoles';
import { ensureAgency, listBundles, bundleWithGuilds } from '@/lib/agency';
import { activate, queueSubRole, dmCustomer } from '@/lib/subs';

export const dynamic = 'force-dynamic';

// إدارة باقات الوكالات — للمالك بس (فلوس + تفعيل جماعي، زي الاسترداد والإجراءات
// الجماعية في لوحة الأدمن). المشرف/المشاهد مالهمش دخول هنا.
async function requireOwner(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s) return { res: bad('سجّل دخولك الأول', 401) };
  const role = await adminRoleForSession(s);
  if (role !== 'owner') return { res: bad('الصفحة دي للمالك بس (لازم بوابة كلمة سر الأدمن).', 403) };
  return { session: s };
}

export async function GET(req) {
  const g = await requireOwner(req);
  if (g.res) return g.res;
  await ensureAgency();
  const [bundles, plans, payments] = await Promise.all([
    listBundles(),
    q('SELECT id, name, price, duration_days FROM plans WHERE active ORDER BY sort, id').then((r) => r.rows),
    q(`SELECT ap.id, ap.bundle_id, ap.user_name, ap.amount_text, ap.reference, ap.status, ap.created_at,
         b.name AS bundle_name
       FROM agency_payments ap JOIN agency_bundles b ON b.id=ap.bundle_id
       ORDER BY (ap.status='pending') DESC, ap.id DESC LIMIT 50`).then((r) => r.rows),
  ]);
  return NextResponse.json({ ok: true, bundles, plans, payments });
}

export async function POST(req) {
  const g = await requireOwner(req);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensureAgency();
  const me = g.session.user;

  if (body.action === 'create_bundle') {
    const name = String(body.name || '').trim().slice(0, 80);
    const ownerId = String(body.owner_user_id || '').trim();
    const planId = Number(body.plan_id);
    const days = Math.max(1, Math.min(3650, Number(body.days) || 30));
    const guildIds = [...new Set((Array.isArray(body.guild_ids) ? body.guild_ids : [])
      .map((x) => String(x).trim()).filter((x) => /^\d{17,20}$/.test(x)))].slice(0, 50);
    if (!name) return bad('اكتب اسم الباقة.');
    if (!/^\d{17,20}$/.test(ownerId)) return bad('اكتب Discord ID صاحب الوكالة (17-20 رقم).');
    if (!guildIds.length) return bad('حط سيرفر واحد على الأقل (Discord ID لكل سيرفر في سطر).');
    const { rows: [plan] } = await q('SELECT id, name FROM plans WHERE id=$1 AND active', [planId]);
    if (!plan) return bad('الخطة مش موجودة.');
    const { rows: known } = await q(
      'SELECT guild_id FROM bot_guilds WHERE guild_id = ANY($1)', [guildIds]);
    const knownSet = new Set(known.map((r) => r.guild_id));
    const unknown = guildIds.filter((id) => !knownSet.has(id));
    if (unknown.length) return bad(`البوت مش موجود في السيرفرات دي: ${unknown.join('، ')}`);
    const priceNum = Number(body.price_num);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [b] } = await client.query(
        `INSERT INTO agency_bundles(name,owner_user_id,owner_name,plan_id,days,price_text,price_num,created_by)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [name, ownerId, String(body.owner_name || '').slice(0, 80) || null, planId, days,
          String(body.price_text || '').slice(0, 80), Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null, me.id]);
      for (const gid of guildIds) {
        await client.query('INSERT INTO agency_bundle_guilds(bundle_id,guild_id) VALUES($1,$2)', [b.id, gid]);
      }
      await client.query('COMMIT');
      return NextResponse.json({ ok: true, bundle: await bundleWithGuilds(b.id) });
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally { client.release(); }
  }

  if (body.action === 'approve_payment' || body.action === 'reject_payment') {
    const payId = Number(body.payment_id);
    const approve = body.action === 'approve_payment';
    // حسم الطلب ذرّيًا: موافقتين في نفس اللحظة = واحدة بس تكسب
    const { rows: [pay] } = await q(
      `UPDATE agency_payments SET status=$2, decided_at=NOW(), decided_by=$3, note=$4
       WHERE id=$1 AND status='pending' RETURNING *`,
      [payId, approve ? 'approved' : 'rejected', me.id, String(body.note || '').slice(0, 200)]);
    if (!pay) return bad('الطلب مش موجود أو اتحسم قبل كده.');
    if (!approve) {
      dmCustomer(pay.user_id, '❌ طلب دفع باقة الوكالة اترفض — راجع الإيصال وكلّم الدعم لو شايف إن فيه غلط.').catch(() => {});
      return NextResponse.json({ ok: true, message: 'اترفض الطلب.' });
    }
    const bundle = await bundleWithGuilds(pay.bundle_id);
    const done = [];
    for (const guild of bundle.guilds) {
      await activate(guild.guild_id, bundle.plan_id, bundle.days, `agency:${bundle.id}`);
      await queueSubRole(bundle.owner_user_id, guild.guild_id, bundle.plan_id);
      done.push(guild.name || guild.guild_id);
    }
    dmCustomer(bundle.owner_user_id,
      `✅ اتفعّلت باقة الوكالة «${bundle.name}» (${bundle.plan_name} — ${bundle.days} يوم) على ${done.length} سيرفر:\n${done.map((n) => `• ${n}`).join('\n')}`).catch(() => {});
    return NextResponse.json({ ok: true, message: `اتفعّلت الباقة على ${done.length} سيرفر مرة واحدة.` });
  }

  if (body.action === 'toggle_bundle') {
    const { rows } = await q(
      `UPDATE agency_bundles SET status = CASE WHEN status='active' THEN 'paused' ELSE 'active' END
       WHERE id=$1 RETURNING status`, [Number(body.bundle_id)]);
    if (!rows[0]) return bad('الباقة مش موجودة', 404);
    return NextResponse.json({ ok: true, status: rows[0].status });
  }

  return bad('إجراء غير معروف');
}
