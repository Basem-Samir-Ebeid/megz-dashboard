import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { credit } from '@/lib/coins';
import { enqueueBotCommand } from '@/lib/botCommands';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const str = (v, max) => String(v ?? '').trim().slice(0, max);

// كود إحالة حتمي لكل مستخدم: أول 8 حروف من sha256(userId + ملح ثابت)
const SALT = 'megz-referral-v1';
export const referralCodeFor = (userId) =>
  crypto.createHash('sha256').update(String(userId) + SALT).digest('hex').slice(0, 8).toUpperCase();

const REWARD = 250;

async function guard(req, params) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s) return { res: bad('سجّل دخولك الأول', 401) };
  if (!hasGuild(s, params.id)) return { res: bad('مش مسموحلك تعدّل السيرفر ده', 403) };
  await ensure();
  const inGuild = await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [params.id]);
  if (!inGuild.rowCount) return { res: bad('البوت مش موجود في السيرفر ده', 404) };
  return { s };
}

// بيلاقي صاحب الكود: بنحسب الكود لكل المرشحين المعروفين (مستخدمي الداشبورد + أصحاب المحافظ)
async function findReferrer(code) {
  const { rows } = await q(
    `SELECT user_id FROM dashboard_users
     UNION SELECT user_id FROM coin_wallets
     LIMIT 10000`);
  for (const r of rows) if (referralCodeFor(r.user_id) === code) return r.user_id;
  return null;
}

// GET: كود المستخدم نفسه + حالة إحالة السيرفر ده
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  const { rows: [ref] } = await q('SELECT * FROM referrals WHERE guild_id=$1', [params.id]);
  return NextResponse.json({
    ok: true,
    code: referralCodeFor(g.s.user.id),
    reward: REWARD,
    referral: ref ? { code: ref.code, referrer_user_id: ref.referrer_user_id, rewarded: ref.rewarded, created_at: ref.created_at } : null,
  });
}

// POST {code}: تسجيل إحالة السيرفر ده لصاحب الكود + مكافأة 250 عملة منصة للمُحيل
export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const code = str(b.code, 16).toUpperCase();
  if (!/^[0-9A-F]{8}$/.test(code)) return bad('كود الإحالة غير صالح');
  if (code === referralCodeFor(g.s.user.id)) return bad('مينفعش تستخدم كودك نفسه');
  const referrer = await findReferrer(code);
  if (!referrer) return bad('الكود ده مش تابع لأي مستخدم', 404);
  if (referrer === g.s.user.id) return bad('مينفعش تستخدم كودك نفسه');
  const { rows: [existing] } = await q('SELECT id FROM referrals WHERE guild_id=$1', [params.id]);
  if (existing) return bad('السيرفر ده اتسجّل بإحالة قبل كده');
  await q('INSERT INTO referrals(code,referrer_user_id,guild_id,rewarded) VALUES($1,$2,$3,true)',
    [code, referrer, params.id]);
  // نفس نمط عملات الأدمن: credit() من lib/coins بيكتب coin_wallets + coin_ledger ذرّيًا،
  // والـref الفريد (referral:<guild>) بيمنع صرف المكافأة مرتين لنفس السيرفر
  const r = await credit(referrer, REWARD, 'referral', {
    ref: `referral:${params.id}`,
    note: `مكافأة إحالة سيرفر ${params.id}`,
    guildId: params.id,
    actor: g.s.user.id,
  }).catch(() => ({ ok: false }));
  // إشعار للمُحيل عبر bot_commands: أقرب نوع موجود هو dm_owner (بيوصل لمالك
  // السيرفر المُحال) — لو المُحيل مش مالك السيرفر ده الرسالة هتروح للمالك،
  // والمكافأة نفسها وصلت محفظة المُحيل في كل الأحوال.
  await enqueueBotCommand(params.id, 'dm_owner',
    { body: `🎉 تم تسجيل إحالة جديدة للسيرفر ده بكود **${code}**، واتضافت مكافأة ${REWARD} عملة منصة لمحفظة صاحب الكود.` },
    g.s.user.id, g.s.user.name || null).catch(() => {});
  return NextResponse.json({ ok: true, rewarded: !!r.ok, reward: REWARD, referrer_user_id: referrer });
}
