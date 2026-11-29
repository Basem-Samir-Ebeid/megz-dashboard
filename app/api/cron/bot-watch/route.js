import { NextResponse } from 'next/server';
import { botWatch } from '@/lib/botwatch';

export const dynamic = 'force-dynamic';

// فحص نبض البوت وإرسال تنبيه (مرة واحدة لكل انقطاع). آمن للنداء المتكرر.
export async function GET() {
  const r = await botWatch();
  return NextResponse.json({ ok: !r.error, ...(r.kind ? { event: r.kind } : {}) });
}
