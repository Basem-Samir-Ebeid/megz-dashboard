import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { saveValues } from '@/lib/config';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  if (!SVC[params.service]?.fields?.length) return bad('خدمة غير معروفة');
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await saveValues(params.id, params.service, body?.values || {});
  return NextResponse.json({ ok: true });
}
