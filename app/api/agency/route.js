import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q } from '@/lib/db';
import { bad } from '@/lib/guard';
import { getPlatform, logActivity } from '@/lib/platform';
import { ensureAgency, listBundles } from '@/lib/agency';
import { dmCustomer } from '@/lib/subs';

export const dynamic = 'force-dynamic';

// صفحة الوكالة للعميل: باقاته هو بس، ودفع InstaPay واحد للباقة كلها.
const MAX_BYTES = 2 * 1024 * 1024;
function sniff(b) {
  if (b.length > 12 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function GET() {
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  await ensureAgency();
  const [bundles, platform] = await Promise.all([
    listBundles('WHERE b.owner_user_id=$1', [s.user.id]),
    getPlatform(),
  ]);
  return NextResponse.json({
    ok: true, bundles,
    instapay: { number: platform.instapay_number || '', name: platform.instapay_name || '', note: platform.instapay_note || '' },
  });
}

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensureAgency();
  const bundleId = Number(body.bundle_id);
  const { rows: [bundle] } = await q(
    "SELECT * FROM agency_bundles WHERE id=$1 AND owner_user_id=$2 AND status='active'",
    [bundleId, s.user.id]);
  if (!bundle) return bad('الباقة مش موجودة أو مش بتاعتك', 404);
  const reference = String(body.reference || '').trim().slice(0, 120);
  if (reference.length < 3) return bad('اكتب رقم عملية التحويل الأول.');
  const m = /^data:image\/(?:png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body.receipt || '');
  if (!m) return bad('ارفق صورة إيصال التحويل (PNG أو JPG أو WEBP).');
  const buf = Buffer.from(m[1], 'base64');
  if (!buf.length || buf.length > MAX_BYTES) return bad('صورة الإيصال أكبر من 2MB.');
  const mime = sniff(buf);
  if (!mime) return bad('ملف الصورة غير صالح.');
  const { rowCount } = await q(
    "SELECT 1 FROM agency_payments WHERE bundle_id=$1 AND status='pending'", [bundleId]);
  if (rowCount) return bad('عندك طلب دفع للباقة دي بانتظار المراجعة بالفعل.');
  await q(
    `INSERT INTO agency_payments(bundle_id,user_id,user_name,amount_text,reference,receipt,receipt_mime)
     VALUES($1,$2,$3,$4,$5,$6,$7)`,
    [bundleId, s.user.id, s.user.name || null, bundle.price_text || '', reference, buf, mime]);
  const { rows: guilds } = await q('SELECT guild_id FROM agency_bundle_guilds WHERE bundle_id=$1', [bundleId]);
  for (const g of guilds) {
    await logActivity(g.guild_id, s.user, 'agency', `طلب دفع باقة وكالة «${bundle.name}» بانتظار الموافقة`);
  }
  // تنبيه المالك (best-effort زي طلبات الدفع العادية)
  try {
    const owners = (process.env.OWNER_IDS || '').split(/[\s,]+/).filter((x) => /^\d{17,20}$/.test(x));
    const msg = `🏢 طلب دفع باقة وكالة جديد\nالباقة: **${bundle.name}** (${guilds.length} سيرفر)\nمقدم الطلب: **${s.user.name || s.user.id}**\nالمبلغ: ${bundle.price_text || '—'}\nرقم العملية: ${reference}\n\nالموافقة من /admin/agency — هتفعّل كل سيرفرات الباقة مرة واحدة.`;
    for (const oid of owners) if (oid !== String(s.user.id)) dmCustomer(oid, msg).catch(() => {});
  } catch { /* اختياري */ }
  return NextResponse.json({ ok: true, message: 'تم الإرسال. بعد مراجعة التحويل هيتفعّل الاشتراك على كل سيرفرات الباقة مرة واحدة.' });
}
