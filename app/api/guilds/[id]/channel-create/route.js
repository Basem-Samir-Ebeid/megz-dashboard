import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { SVC } from '@/lib/schema';
import { logActivity } from '@/lib/platform';
import { getChannels, createChannel } from '@/lib/discord';

export const dynamic = 'force-dynamic';

// نوع الحقل ← أنواع ديسكورد المقبولة + النوع اللي هيتعمل
const KINDS = { channel: { match: [0, 5], make: 0 }, voice: { match: [2, 13], make: 2 }, category: { match: [4], make: 4 } };
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '-');

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  let b;
  try { b = await req.clone().json(); } catch { return bad('بيانات غير صالحة'); }
  const service = String(b.service || '');
  if (!SVC[service]) return bad('خدمة غير معروفة');
  const g = await guard(req, params.id, service);
  if (g.res) return g.res;
  const kind = KINDS[b.kind];
  if (!kind) return bad('نوع الروم غير معروف');
  let name = String(b.name || '').trim().slice(0, 100);
  if (kind.make === 0) name = norm(name);
  if (!name) return bad('اكتب اسم الروم.');
  const chans = await getChannels(params.id);
  if (!Array.isArray(chans)) return bad('مقدرتش أقرا رومات السيرفر.', 502);
  // لو فيه روم بنفس الاسم والنوع، نستخدمه بدل ما نعمل نسخة تانية
  const same = chans.find((c) => kind.match.includes(c.type) && norm(c.name) === norm(name));
  if (same) return NextResponse.json({ id: same.id, name: same.name, kind: b.kind, reused: true });
  const r = await createChannel(params.id, { name, type: kind.make }, `M̷e̷G̷z̷: إنشاء روم لخدمة ${SVC[service].title}`);
  if (!r.ok) return bad(r.status === 403 ? 'البوت محتاج صلاحية Manage Channels عشان يعمل الروم.' : `ديسكورد رفض: ${r.error}`, r.status === 403 ? 403 : 502);
  await logActivity(params.id, g.session.user, service, `إنشاء روم «${r.data.name}»`);
  return NextResponse.json({ id: r.data.id, name: r.data.name, kind: b.kind, reused: false });
}
