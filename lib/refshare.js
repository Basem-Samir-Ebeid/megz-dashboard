import crypto from 'crypto';
import { q, ensure } from './db';
import { activate } from './subs';

// إحالة الاشتراكات بين السيرفرات (منفصلة عن إحالة العملات القديمة في referrals):
// كل سيرفر ليه كود/رابط مشاركة، والسيرفر الجديد بيتربط من الكوكي لما صاحبه يفتح لوحته.
// المكافأة: +30 يوم اشتراك للمُحيل لما السيرفر المُحال يدفع أول طلب دفع معتمد —
// تمديد فوري لو اشتراك المُحيل نشط، وإلا رصيد معلّق في referral_credits بيُطبق مع أول تفعيل جاي.
const SALT = 'megz-guild-referral-v1';
export const REWARD_DAYS = 30;
export const guildRefCode = (gid) =>
  'G' + crypto.createHash('sha256').update(String(gid) + SALT).digest('hex').slice(0, 7).toUpperCase();
export const refLink = (gid) => `https://bot.megzstore.shop/r/${guildRefCode(gid)}`;

let tablesReady = null;
export function ensureRefTables() {
  tablesReady ||= (async () => {
    await ensure();
    await q(`CREATE TABLE IF NOT EXISTS guild_referrals (
      id SERIAL PRIMARY KEY, referrer_guild TEXT NOT NULL, referred_guild TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL, bound_at TIMESTAMPTZ DEFAULT NOW(), rewarded_at TIMESTAMPTZ,
      reward_kind TEXT, notified_at TIMESTAMPTZ)`);
    await q(`CREATE TABLE IF NOT EXISTS referral_credits (
      id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, days INT NOT NULL DEFAULT 30,
      source_guild TEXT, status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT NOW(), applied_at TIMESTAMPTZ)`);
  })().catch((e) => { tablesReady = null; throw e; });
  return tablesReady;
}

export async function findReferrerGuild(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!/^G[0-9A-F]{7}$/.test(c)) return null;
  const { rows } = await q('SELECT guild_id FROM bot_guilds');
  for (const r of rows) if (guildRefCode(r.guild_id) === c) return r.guild_id;
  return null;
}

// ربط سيرفر مُحال: لازم يكون جديد (البوت دخل من ≤ 30 يوم) وعمّره ما اشترك ولا دفع طلب معتمد.
// بيرجع true لو الربط حصل فعلًا. أي فشل بيتبلع بهدوء (الربط ميزة إضافية مش مسار حرج).
export async function bindReferral(referredGid, code) {
  try {
    await ensureRefTables();
    const referrer = await findReferrerGuild(code);
    if (!referrer || referrer === referredGid) return false;
    const { rows: [bg] } = await q('SELECT first_seen FROM bot_guilds WHERE guild_id=$1', [referredGid]);
    if (!bg?.first_seen) return false;
    if (Date.now() - new Date(bg.first_seen).getTime() > 30 * 864e5) return false;
    if ((await q('SELECT 1 FROM subscriptions WHERE guild_id=$1', [referredGid])).rowCount) return false;
    if ((await q("SELECT 1 FROM payment_requests WHERE guild_id=$1 AND status='approved' LIMIT 1", [referredGid])).rowCount) return false;
    const r = await q(
      'INSERT INTO guild_referrals(referrer_guild, referred_guild, code) VALUES($1,$2,$3) ON CONFLICT (referred_guild) DO NOTHING',
      [referrer, referredGid, String(code).trim().toUpperCase()]);
    return r.rowCount > 0;
  } catch { return false; }
}

export async function refStats(gid) {
  await ensureRefTables();
  const [{ rows: [a] }, { rows: [b] }, { rows: [c] }] = await Promise.all([
    q('SELECT COUNT(*)::int AS referred, COUNT(rewarded_at)::int AS rewarded, COUNT(*) FILTER (WHERE reward_kind=$2)::int AS extended FROM guild_referrals WHERE referrer_guild=$1', [gid, 'extended']),
    q("SELECT COALESCE(SUM(days),0)::int AS days FROM referral_credits WHERE guild_id=$1 AND status='applied'", [gid]),
    q("SELECT COALESCE(SUM(days),0)::int AS days FROM referral_credits WHERE guild_id=$1 AND status='pending'", [gid]),
  ]);
  return {
    referred: a?.referred || 0,
    rewarded: a?.rewarded || 0,
    earnedDays: (a?.extended || 0) * REWARD_DAYS + (b?.days || 0),
    pendingDays: c?.days || 0,
  };
}

// بتتنادى من مسار اعتماد الدفع بعد التفعيل مباشرة:
// (أ) تطبيق أرصدة الإحالة المعلّقة للسيرفر الدافع نفسه على اشتراكه الجديد.
// (ب) لو ده أول دفع معتمد للسيرفر وكان مربوط بإحالة: مكافأة المُحيل (+30 يوم).
export async function onPaymentApproved(gid) {
  await ensureRefTables();
  const { rows: credits } = await q(
    "SELECT id, days FROM referral_credits WHERE guild_id=$1 AND status='pending' ORDER BY id", [gid]);
  if (credits.length) {
    const { rows: [sub] } = await q(
      'SELECT plan_id FROM subscriptions WHERE guild_id=$1 AND expires_at > NOW()', [gid]);
    if (sub) {
      for (const c of credits) {
        await activate(gid, sub.plan_id, c.days, `referral-credit:${c.id}`);
        await q("UPDATE referral_credits SET status='applied', applied_at=NOW() WHERE id=$1", [c.id]);
      }
    }
  }
  const { rows: [cnt] } = await q(
    "SELECT COUNT(*)::int AS n FROM payment_requests WHERE guild_id=$1 AND status='approved'", [gid]);
  if (cnt.n !== 1) return; // المكافأة على أول دفع معتمد بس
  const { rows: [ref] } = await q(
    'SELECT id, referrer_guild FROM guild_referrals WHERE referred_guild=$1 AND rewarded_at IS NULL', [gid]);
  if (!ref) return;
  const { rows: [rsub] } = await q(
    'SELECT plan_id, expires_at FROM subscriptions WHERE guild_id=$1', [ref.referrer_guild]);
  if (rsub && new Date(rsub.expires_at) > new Date()) {
    await activate(ref.referrer_guild, rsub.plan_id, REWARD_DAYS, `referral:${gid}`);
    await q("UPDATE guild_referrals SET rewarded_at=NOW(), reward_kind='extended' WHERE id=$1", [ref.id]);
  } else {
    await q('INSERT INTO referral_credits(guild_id, days, source_guild) VALUES($1,$2,$3)',
      [ref.referrer_guild, REWARD_DAYS, gid]);
    await q("UPDATE guild_referrals SET rewarded_at=NOW(), reward_kind='credit' WHERE id=$1", [ref.id]);
  }
}
