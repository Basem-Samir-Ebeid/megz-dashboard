import { NextResponse } from 'next/server';
import { weeklyReport } from '@/lib/weeklyreport';
import { guildDigests } from '@/lib/guilddigest';

export const dynamic = 'force-dynamic';

// بيتنادى من كرون Vercel أسبوعيًا. آمن للنداء المتكرر: بيبعت مرة واحدة في الأسبوع بس.
export async function GET() {
  const r = await weeklyReport();
  const d = await guildDigests().catch(() => ({ error: 'digest' }));
  return NextResponse.json({ ok: !r.error, ...(r.sent !== undefined ? { sent: r.sent } : {}), ...(r.skipped ? { skipped: r.skipped } : {}), digests: d.sent ?? 0, ...(d.failed ? { digest_failed: d.failed } : {}), ...(d.error ? { digest_error: d.error } : {}) });
}
