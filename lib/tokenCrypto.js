// تشفير توكنات Discord المخزنة في جدول sessions (AES-256-GCM).
// المفتاح من متغير البيئة SESSION_ENCRYPTION_KEY (بيتضبط في Vercel بس، مش في الكود ولا الشات).
// الصيغة الموصى بها: 32 بايت عشوائية base64 (openssl rand -base64 32)، ويتقبل hex ‏(64 حرف)
// أو أي عبارة سرية طويلة (بتتحول لمفتاح بـ SHA-256).
// توافق خلفي: القيم القديمة النصية (من غير بادئة enc:v1:) بتتقرأ زي ما هي، وبتتشفر
// عند أول كتابة/تحديث للجلسة. لو المتغير مش مضبوط: بنحذّر في السجل ونخزّن نصي زي قبل كده
// (الموقع ميوقعش)، ولو فيه قيمة مشفرة والمفتاح غايب/غلط بنرجّع null بدل ما نوقع الطلب —
// أقصى أثر إن تحديث قائمة السيرفرات يقف لحد تسجيل دخول جديد.
import crypto from 'crypto';

const PREFIX = 'enc:v1:';
const AAD = Buffer.from('megz-session-token-v1', 'utf8');

let warnedNoKey = false;
let cachedRaw = null;
let cachedKey = null;

function key() {
  const raw = String(process.env.SESSION_ENCRYPTION_KEY || '').trim();
  if (!raw) {
    if (!warnedNoKey) {
      warnedNoKey = true;
      console.warn('[session] SESSION_ENCRYPTION_KEY مش مضبوط — توكنات الجلسات هتتخزن نصية زي قبل كده. اضبطه في Vercel لتفعيل التشفير.');
    }
    return null;
  }
  if (raw === cachedRaw) return cachedKey;
  let k = null;
  if (/^[0-9a-f]{64}$/i.test(raw)) k = Buffer.from(raw, 'hex');
  else {
    const b64 = Buffer.from(raw, 'base64');
    // base64 صالح لـ32 بايت بس لو إعادة ترميزه بتطابق الأصل (من غير حشو اختياري)
    if (b64.length === 32 && b64.toString('base64').replace(/=+$/, '') === raw.replace(/=+$/, '')) k = b64;
    else k = crypto.createHash('sha256').update(raw, 'utf8').digest();
  }
  cachedRaw = raw;
  cachedKey = k;
  return k;
}

export const isEncryptedToken = (v) => typeof v === 'string' && v.startsWith(PREFIX);
export const hasEncryptionKey = () => !!key();

// بيرجع القيمة زي ما هتتخزن: مشفرة لو المفتاح موجود، وإلا النص الأصلي (fallback آمن).
export function encryptToken(plain) {
  if (!plain) return null;
  const k = key();
  if (!k) return plain;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', k, iv);
  cipher.setAAD(AAD);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + [iv, tag, ct].map((b) => b.toString('base64url')).join(':');
}

// بيرجع النص الأصلي، أو القيمة النصية القديمة زي ما هي، أو null لو فك التشفير فشل.
export function decryptToken(stored) {
  if (!stored) return null;
  if (!isEncryptedToken(stored)) return stored; // قيمة قديمة قبل التشفير
  const k = key();
  if (!k) {
    console.warn('[session] فيه توكن جلسة مشفر لكن SESSION_ENCRYPTION_KEY مش مضبوط — تجاهل التوكن (تسجيل دخول جديد بيصلّحه).');
    return null;
  }
  try {
    const [iv, tag, ct] = stored.slice(PREFIX.length).split(':').map((s) => Buffer.from(s, 'base64url'));
    if (!iv || iv.length !== 12 || !tag || tag.length !== 16 || !ct) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', k, iv);
    decipher.setAAD(AAD);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  } catch {
    console.warn('[session] فشل فك تشفير توكن جلسة (مفتاح مختلف؟) — تجاهل التوكن.');
    return null;
  }
}
