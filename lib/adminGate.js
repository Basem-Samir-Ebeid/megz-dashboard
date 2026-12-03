import { cookies } from 'next/headers';
import crypto from 'crypto';

export const GATE_COOKIE = 'megz_admin';
export const GATE_TTL = 7 * 864e5;

export const gateConfigured = () => !!(process.env.OWNER_PANEL_USER && process.env.OWNER_PANEL_PASS);

const secret = () => crypto.createHash('sha256')
  .update(`megz-admin-gate|${process.env.OWNER_PANEL_USER}|${process.env.OWNER_PANEL_PASS}|${process.env.DISCORD_CLIENT_SECRET || ''}`).digest();
const sign = (sid, exp) => crypto.createHmac('sha256', secret()).update(`${sid}.${exp}`).digest('hex');

export function safeEq(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}
export function checkCreds(user, pass) {
  if (!gateConfigured()) return false;
  const a = safeEq(user, process.env.OWNER_PANEL_USER);
  const b = safeEq(pass, process.env.OWNER_PANEL_PASS);
  return a && b;
}
// الكوكي مربوط بجلسة ديسكورد الحالية: لو الجلسة اتغيّرت لازم تسجيل دخول تاني
export function makeGateToken(sessionId) {
  const exp = Date.now() + GATE_TTL;
  return `${exp}.${sign(sessionId, exp)}`;
}
export async function gateOk(sessionId) {
  if (!gateConfigured()) {
    // لسه ما اتضبطتش المتغيرات: بنعتمد على فحص المالك بس — بس بصوت عالي، مش بصمت:
    // طبقة كلمة سر اللوحة غايبة تمامًا وأي حد في OWNER_IDS بيدخل من غيرها.
    console.error('[adminGate] ⚠️ تحذير أمني: OWNER_PANEL_USER/OWNER_PANEL_PASS مش مضبوطة — بوابة الأدمن شغالة بفحص OWNER_IDS بس من غير طبقة كلمة السر. اضبط المتغيرين على Vercel فورًا.');
    return true;
  }
  const v = (await cookies()).get(GATE_COOKIE)?.value || '';
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(sessionId, exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
