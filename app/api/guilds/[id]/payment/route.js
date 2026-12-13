import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { checkCoupon, reserveCoupon, releaseCoupon } from '@/lib/coupons';
import { ensureAdminExtra } from '@/lib/adminExtra';
import { dmCustomer } from '@/lib/subs';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 2 * 1024 * 1024;
function sniff(b) {
  if (b.length > 12 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// طلب اشتراك بعد تحويل InstaPay يدوي. التفعيل بيتم بس بموافقة المالك من /admin.
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const planId = Number(body.plan_id);
  const { rows: [plan] } = await q('SELECT id, name, price, duration_days FROM plans WHERE id=$1 AND active', [planId]);
  if (!plan) return bad('الخطة مش موجودة');
  const reference = String(body.reference || '').trim().slice(0, 120);
  if (reference.length < 3) return bad('اكتب رقم العملية الأول.');
  const m = /^data:image\/(?:png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body.receipt || '');
  if (!m) return bad('ارفق صورة إيصال التحويل (PNG أو JPG أو WEBP).');
  const buf = Buffer.from(m[1], 'base64');
  if (!buf.length || buf.length > MAX_BYTES) return bad('صورة الإيصال أكبر من 2MB.');
  const mime = sniff(buf);
  if (!mime) return bad('ملف الصورة غير صالح.');
  let cp = null;
  if (body.coupon) { cp = await checkCoupon(body.coupon, plan.id, params.id); if (!cp.ok) return bad(cp.error); }
  const { rowCount } = await q("SELECT 1 FROM payment_requests WHERE guild_id=$1 AND status='pending'", [params.id]);
  if (rowCount) return bad('عندك طلب بانتظار المراجعة بالفعل.');
  // حجز الكوبون ذرّيًا قبل إنشاء الطلب — لو اتحجز من طلب تاني في نفس اللحظة نرفض
  await ensureAdminExtra().catch(() => {});
  if (cp && !(await reserveCoupon(cp.code))) return bad('كود الخصم خلص استخدامه.');
  try {
    await q(
      'INSERT INTO payment_requests(guild_id,user_id,user_name,plan_id,days,amount_text,reference,receipt,receipt_mime,coupon_code,discount_pct,coupon_reserved) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
      [params.id, g.session.user.id, g.session.user.name || null, plan.id, plan.duration_days, cp ? cp.price : (plan.price || ''), reference, buf, mime, cp ? cp.code : null, cp ? cp.percent : null, !!cp]);
  } catch (e) {
    if (cp) await releaseCoupon(cp.code);
    throw e;
  }
  await logActivity(params.id, g.session.user, 'subscription', `طلب اشتراك (${plan.name}) بانتظار الموافقة`);
  // تنبيه فوري للمالك على الخاص من البوت (best-effort، فشله ما يوقفش الطلب)
  try {
    const owners = (process.env.OWNER_IDS || '').split(/[\s,]+/).filter((x) => /^\d{17,20}$/.test(x));
    const { rows: [guild] } = await q('SELECT name FROM bot_guilds WHERE guild_id=$1', [params.id]).catch(() => ({ rows: [] }));
    const amount = cp ? cp.price : (plan.price || '');
    const msg = `💳 طلب دفع جديد مستني مراجعة\nالسيرفر: **${guild?.name || params.id}**\nمقدم الطلب: **${g.session.user.name || g.session.user.id}**\nالخطة: ${plan.name} (${plan.duration_days} يوم)\nالمبلغ: ${amount}${cp ? ` (كوبون ${cp.code} خصم ${cp.percent}%)` : ''}\nرقم العملية: ${reference}\n\nالموافقة من لوحة الأدمن ← تبويب «طلبات الدفع».`;
    for (const oid of owners) if (oid !== String(g.session.user.id)) dmCustomer(oid, msg).catch(() => {});
  } catch { /* التنبيه اختياري */ }
  return NextResponse.json({ ok: true, message: 'تم الإرسال بنجاح. انتظر التفعيل، هيتم بعد مراجعة التحويل.' });
}
