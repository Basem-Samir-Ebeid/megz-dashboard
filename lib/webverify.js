// التحقق عبر الويب — منطق الداشبورد: توكنات لمرة واحدة + درجة خطورة حساب بديل.
// الخصوصية: الـIP الخام بيُستخدم بس عشان نجيب إشارة VPN/Proxy ونحسب هاشه SHA-256،
// ومش بيتخزّن ولا بيتلوجّ في أي مكان. اللي بيتخزّن: الدرجة + الأعلام + هاش الـIP + الوقت.
// الأوزان هنا لازم تطابق bot/src/webverify.js بالحرف.
import crypto from 'crypto';
import { q } from './db';

export const WEIGHTS = { proxy: 45, hosting: 35, mobile: -10, ageLt1d: 40, ageLt7d: 25, ageLt30d: 10 };

export const hashToken = (raw) => crypto.createHash('sha256').update(String(raw || '')).digest('hex');
export const hashIp = (ip) => crypto.createHash('sha256').update(String(ip || '')).digest('hex');

let ready = null;
export function ensureWebVerify() {
  if (!ready) {
    ready = (async () => {
      await q(`CREATE TABLE IF NOT EXISTS web_verify_tokens (
        token_hash TEXT PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW())`);
      await q(`CREATE TABLE IF NOT EXISTS web_verify_results (
        id BIGSERIAL PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
        score INTEGER NOT NULL, flags JSONB DEFAULT '[]', ip_hash TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(), processed_at TIMESTAMPTZ, outcome TEXT)`);
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// حالة التوكن: ok | missing | used | expired | wrong_user
export function tokenState(row, sessionUserId, now = Date.now()) {
  if (!row) return 'missing';
  if (row.user_id !== String(sessionUserId)) return 'wrong_user';
  if (row.used_at) return 'used';
  if (new Date(row.expires_at).getTime() <= now) return 'expired';
  return 'ok';
}

export async function findToken(raw) {
  await ensureWebVerify();
  const { rows: [r] } = await q('SELECT * FROM web_verify_tokens WHERE token_hash=$1', [hashToken(raw)]);
  return r || null;
}

// عمر حساب Discord بالأيام من الـSnowflake (الجلسة فيها user.id بس، مفيش تاريخ إنشاء)
export function accountAgeDays(userId, now = Date.now()) {
  try {
    const ms = Number((BigInt(String(userId)) >> 22n) + 1420070400000n);
    return Math.max(0, (now - ms) / 864e5);
  } catch { return 0; }
}

export function computeScore(signals = {}, ageDays = 0) {
  const flags = [];
  let score = 0;
  if (signals.proxy) { score += WEIGHTS.proxy; flags.push('proxy'); }
  if (signals.hosting) { score += WEIGHTS.hosting; flags.push('hosting'); }
  if (signals.mobile) { score += WEIGHTS.mobile; flags.push('mobile'); }
  const age = Number(ageDays) || 0;
  if (age < 1) { score += WEIGHTS.ageLt1d; flags.push('age_lt_1d'); }
  else if (age < 7) { score += WEIGHTS.ageLt7d; flags.push('age_lt_7d'); }
  else if (age < 30) { score += WEIGHTS.ageLt30d; flags.push('age_lt_30d'); }
  return { score: Math.max(0, Math.min(100, Math.round(score))), flags };
}

// إشارة VPN/Proxy من ip-api.com (مجاني، من غير مفتاح — اتأكدنا منه حيًّا، راجع INTEGRATION.md).
// ملحوظة: الخطة المجانية HTTP بس. الفشل هنا مش بيوقف التحقق: بنرجّع null والمستدعي
// بيحسب الدرجة من عمر الحساب بس وبيعلّم النتيجة بعلم ip_check_failed.
export async function ipSignals(ip) {
  try {
    const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,proxy,hosting,mobile`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const j = await res.json();
    if (j.status !== 'success') return null;
    return { proxy: !!j.proxy, hosting: !!j.hosting, mobile: !!j.mobile };
  } catch { return null; }
}

// كتابة النتيجة + حرق التوكن (في نفس الترتيب: النتيجة الأول عشان البوت يلاقيها، وبعدين used_at)
export async function storeResult({ guildId, userId, score, flags, ipHash, tokenHash }) {
  await ensureWebVerify();
  await q('INSERT INTO web_verify_results(guild_id,user_id,score,flags,ip_hash) VALUES($1,$2,$3,$4,$5)',
    [guildId, userId, score, JSON.stringify(flags), ipHash]);
  await q('UPDATE web_verify_tokens SET used_at=NOW() WHERE token_hash=$1 AND used_at IS NULL', [tokenHash]);
}
