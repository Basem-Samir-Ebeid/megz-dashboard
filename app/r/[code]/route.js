import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// رابط مشاركة إحالة الاشتراكات: بيحط كوكي الإحالة (30 يوم) وبيحوّل لصفحة الموقع الرئيسية.
// الربط الفعلي بيحصل لما صاحب سيرفر جديد يفتح لوحة سيرفره وهو لسه مشتركش قبل كده
// (bindReferral في lib/refshare — بيتحقق من حداثة السيرفر وعدم وجود اشتراك سابق).
export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const code = String(params.code || '').trim().toUpperCase();
  const res = NextResponse.redirect(new URL('/', req.url));
  if (/^G[0-9A-F]{7}$/.test(code)) {
    res.cookies.set('megz_ref', code, {
      maxAge: 30 * 24 * 3600, path: '/', sameSite: 'lax',
    });
  }
  return res;
}
