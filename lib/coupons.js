import { q } from './db';

// يبدّل أول رقم في نص السعر بالسعر بعد الخصم (مثلاً "200 جنيه / شهر" -> "160 جنيه / شهر")
export function discounted(priceText, percent) {
  const m = /\d+(?:\.\d+)?/.exec(String(priceText || ''));
  if (!m) return null;
  const v = Math.max(0, Math.round(parseFloat(m[0]) * (100 - percent)) / 100);
  return String(priceText).replace(m[0], String(v));
}

export const normCode = (c) => String(c || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30);

// بيتأكد من الكوبون لخطة معينة. بيرجّع { ok, error } أو { ok, percent, code, price, old }
export async function checkCoupon(code, planId, guildId) {
  const c = normCode(code);
  if (!c) return { ok: false, error: 'اكتب كود الخصم.' };
  const { rows: [k] } = await q('SELECT * FROM coupons WHERE code=$1', [c]);
  if (!k || !k.active) return { ok: false, error: 'كود الخصم غير صحيح.' };
  if (k.expires_at && new Date(k.expires_at) < new Date()) return { ok: false, error: 'كود الخصم منتهي.' };
  if (k.max_uses != null && k.used_count >= k.max_uses) return { ok: false, error: 'كود الخصم خلص استخدامه.' };
  if (k.plan_id != null && Number(k.plan_id) !== Number(planId)) return { ok: false, error: 'الكود ده مش لهذه الخطة.' };
  // كوبون الاسترجاع مربوط بسيرفر معين — ما يشتغلش على سيرفر تاني
  if (k.guild_id && String(k.guild_id) !== String(guildId || '')) return { ok: false, error: 'الكود ده خاص بسيرفر تاني.' };
  const { rows: [p] } = await q('SELECT price FROM plans WHERE id=$1 AND active', [Number(planId)]);
  if (!p) return { ok: false, error: 'الخطة مش موجودة' };
  const price = discounted(p.price, k.percent);
  if (!price) return { ok: false, error: 'الخطة دي سعرها مش رقم، مينفعش عليها خصم.' };
  return { ok: true, code: c, percent: k.percent, old: p.price, price };
}

// حجز استخدام الكوبون ذرّيًا عند تقديم طلب الدفع (قبل التحويل): بيمنع طلبين
// متزامنين من استخدام كوبون مرة واحدة. الحجز بيتحرر لو الطلب اترفض.
export async function reserveCoupon(code) {
  const c = normCode(code);
  const { rowCount } = await q(
    `UPDATE coupons SET used_count = used_count + 1
     WHERE code=$1 AND active AND (expires_at IS NULL OR expires_at > NOW())
       AND (max_uses IS NULL OR used_count < max_uses)`, [c]);
  return rowCount > 0;
}
export async function releaseCoupon(code) {
  await q('UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE code=$1', [normCode(code)]).catch(() => {});
}
