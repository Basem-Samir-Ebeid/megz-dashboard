import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';
import { ensureReviews } from '@/lib/reviews';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// مراجعة الشهادات: نشر/إخفاء/حذف — النشر ممنوع تمامًا لأي صف من غير موافقة صريحة (consent).
export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return bad('للمالك فقط', 403);
  if (!(await gateOk(s.id))) return bad('سجّل دخول Admin الأول', 401);
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensure();
  await ensureReviews();
  const id = Number(b.id);
  if (!Number.isFinite(id) || id <= 0) return bad('معرّف غير صالح');
  if (b.op === 'publish') {
    const { rows: [r] } = await q('SELECT consent FROM testimonials WHERE id=$1', [id]);
    if (!r) return bad('الصف مش موجود', 404);
    if (!r.consent) return bad('مينفعش يتنشر: صاحب السيرفر ماوافقش على النشر', 403);
    await q("UPDATE testimonials SET status='published' WHERE id=$1", [id]);
  } else if (b.op === 'hide') {
    await q("UPDATE testimonials SET status='hidden' WHERE id=$1", [id]);
  } else if (b.op === 'delete') {
    await q('DELETE FROM testimonials WHERE id=$1', [id]);
  } else {
    return bad('عملية غير معروفة');
  }
  await q('INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
    ['testimonial_' + b.op, s.user.id, s.user.name || null, `شهادة #${id}`]).catch(() => {});
  return NextResponse.json({ ok: true });
}
