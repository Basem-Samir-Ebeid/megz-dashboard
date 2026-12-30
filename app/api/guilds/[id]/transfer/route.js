import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { readValues, saveValues } from '@/lib/config';
import { SVC } from '@/lib/schema';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

const usable = (key, gid) => SVC[key]?.fields?.length && !SVC[key].soon && (!SVC[key].only || SVC[key].only.includes(gid));

// تصدير: ملف JSON بكل إعدادات الخدمات (بدون أي أسرار، الإعدادات بس)
export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const services = {};
  for (const key of Object.keys(SVC)) if (usable(key, params.id)) services[key] = await readValues(params.id, key);
  const body = { megz_settings: 1, guild_id: params.id, exported_at: new Date().toISOString(), services };
  await logActivity(params.id, g.session.user, 'settings', 'تصدير إعدادات السيرفر');
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="megz-settings-${params.id}.json"`, 'Cache-Control': 'no-store' },
  });
}

// استيراد: بيمرّ على كل خدمة ويتحقق منها بنفس قواعد الحفظ العادي
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const data = b?.data;
  if (!data || data.megz_settings !== 1 || typeof data.services !== 'object') return bad('الملف ده مش ملف إعدادات M̷e̷G̷z̷.');
  const done = [], skipped = [];
  for (const [key, values] of Object.entries(data.services)) {
    if (!usable(key, params.id) || !values || typeof values !== 'object') { skipped.push(key); continue; }
    try { await saveValues(params.id, key, values); done.push(key); }
    catch (e) { if (e?.code === 'RISKY_ROLE') { skipped.push(key); continue; } throw e; }
  }
  await logActivity(params.id, g.session.user, 'settings', `استيراد إعدادات (${done.length} خدمة${data.guild_id && data.guild_id !== params.id ? '، من سيرفر تاني' : ''})`);
  return NextResponse.json({ ok: true, imported: done.length, skipped: skipped.length });
}
