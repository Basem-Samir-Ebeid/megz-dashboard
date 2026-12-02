import { NextResponse } from 'next/server';
import { botWatch } from '@/lib/botwatch';

export const dynamic = 'force-dynamic';

// فحص نبض البوت وإرسال تنبيه (مرة واحدة لكل انقطاع). آمن للنداء المتكرر.
export async function GET(req) {
  // حماية اختيارية: لو CRON_SECRET متظبط في Vercel لازم النداء ييجي بـ Authorization مطابق (Vercel Cron بيبعته تلقائيًا)
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  const r = await botWatch();
  return NextResponse.json({ ok: !r.error, ...(r.kind ? { event: r.kind } : {}) });
}
