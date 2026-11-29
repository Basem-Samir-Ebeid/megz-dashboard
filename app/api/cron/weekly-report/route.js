import { NextResponse } from 'next/server';
import { weeklyReport } from '@/lib/weeklyreport';

export const dynamic = 'force-dynamic';

// بيتنادى من كرون Vercel أسبوعيًا. آمن للنداء المتكرر: بيبعت مرة واحدة في الأسبوع بس.
export async function GET() {
  const r = await weeklyReport();
  return NextResponse.json({ ok: !r.error, ...(r.sent !== undefined ? { sent: r.sent } : {}), ...(r.skipped ? { skipped: r.skipped } : {}) });
}
