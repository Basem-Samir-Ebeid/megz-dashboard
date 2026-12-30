import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { readValues, saveValues } from '@/lib/config';
import { logActivity } from '@/lib/platform';
import WT from '@/lib/welcomeTemplates.js';
import { getUnlocks } from '@/lib/coins';

export const dynamic = 'force-dynamic';
// kind -> [الخدمة، بادئة المفاتيح]
const MAP = { welcome: ['welcome', 'image_'], leave: ['welcome', 'leave_image_'], boost: ['boosts', 'image_'], rank: ['levels', 'image_'], info: ['welcome', 'info_image_'] };

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const m = MAP[body?.kind];
  if (!m) return bad('نوع الكارت غير معروف');
  const g = await guard(req, params.id, m[0]);
  if (g.res) return g.res;
  const t = Number(body.template);
  if (!Number.isInteger(t) || t < -1 || t >= WT.COUNT) return bad('قالب غير صالح');
  const isInfoT = (t >= WT.IN0 && t < WT.MG0) || (t >= WT.MG0 + WT.MG.length && t < WT.NB0) || t === WT.NB0 + 1;
  if (t >= 0 && (body.kind === 'info') !== isInfoT) return bad('القالب ده مش لنوع الكارت ده');
  if (t >= 0 && WT.tierOf(t) !== 'free' && !(await getUnlocks(params.id)).includes(t)) return bad('القالب ده مقفول. افتحه بالعملات الأول.', 403);
  const values = await readValues(params.id, m[0]);
  values[m[1] + 'template'] = t;
  if (t >= 0 && body.enable) values[m[1] + 'enabled'] = true;
  try { await saveValues(params.id, m[0], values); } catch (e) { if (e?.code === 'RISKY_ROLE') return bad(e.message); throw e; }
  await logActivity(params.id, g.session.user, m[0], `تطبيق قالب كارت (${body.kind}) #${t + 1}`);
  return NextResponse.json({ ok: true });
}
