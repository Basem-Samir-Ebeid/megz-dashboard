import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { runAction } from '@/lib/actions';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const r = await runAction(params.id, params.service, params.action, body?.payload || {});
  return r.ok ? NextResponse.json(r) : bad(r.error);
}
