import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { readValues, saveValues } from '@/lib/config';
import { logActivity } from '@/lib/platform';
import { getChannels, createChannel } from '@/lib/discord';

export const dynamic = 'force-dynamic';

const CATEGORY = 'الخدمات الإسلامية';
// خدمة ← اسم الروم
const PLAN = [
  ['adhkar', 'الأذكار'], ['duas', 'الأدعية'], ['quran', 'الآيات-القرآنية'], ['learnverse', 'علمني-آية'], ['mushaf', 'المصحف'], ['prayer', 'مواقيت-الصلاة'], ['occasions', 'المناسبات-الإسلامية'], ['quiz', 'المسابقة-الدينية'],
];
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '-');

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id;
  const chans = await getChannels(gid);
  if (!chans) return bad('مقدرتش أقرا رومات السيرفر.', 502);
  const reason = 'MeGz: إعداد الخدمات الإسلامية';
  const created = [], reused = [];

  let cat = chans.find((c) => c.type === 4 && norm(c.name) === norm(CATEGORY));
  if (cat) reused.push(`الكاتيجوري «${CATEGORY}»`);
  else {
    const r = await createChannel(gid, { name: CATEGORY, type: 4 }, reason);
    if (!r.ok) return bad(r.status === 403 ? 'البوت محتاج صلاحية Manage Channels عشان يعمل الكاتيجوري.' : `ديسكورد رفض: ${r.error}`, r.status === 403 ? 403 : 502);
    cat = r.data; created.push(`الكاتيجوري «${CATEGORY}»`);
  }

  const ids = {};
  for (const [svc, name] of PLAN) {
    // الأولوية لروم بنفس الاسم جوه الكاتيجوري، وبعدها أي روم نصي بنفس الاسم (من غير تكرار)
    const same = chans.filter((c) => (c.type === 0 || c.type === 5) && norm(c.name) === norm(name));
    let ch = same.find((c) => c.parent_id === cat.id) || same[0];
    if (ch) reused.push(`#${ch.name}`);
    else {
      const r = await createChannel(gid, { name, type: 0, parent_id: cat.id }, reason);
      if (!r.ok) return bad(`${created.length ? `اتعمل: ${created.join('، ')}. ` : ''}فشل إنشاء روم «${name}»: ${r.status === 403 ? 'البوت محتاج صلاحية Manage Channels' : r.error}`, r.status === 403 ? 403 : 502);
      ch = r.data; created.push(`#${ch.name}`);
      chans.push(ch);
    }
    ids[svc] = ch.id;
  }

  // ربط كل خدمة بالروم بتاعها (من غير ما نغيّر أي إعداد تاني ولا نفعّل/نوقف الخدمة)
  const linked = [], notes = [];
  for (const [svc] of PLAN) {
    const v = await readValues(gid, svc);
    if (svc === 'prayer') {
      const list = Array.isArray(v.schedules) ? v.schedules : [];
      if (!list.length) { notes.push('مواقيت الصلاة: مفيش مواعيد لسه، اختار الروم وأنت بتضيف أول موعد.'); continue; }
      v.schedules = list.map((s) => ({ ...s, channel: ids.prayer }));
    } else v.channel = ids[svc];
    try { await saveValues(gid, svc, v); } catch (e) { if (e?.code === 'RISKY_ROLE') { notes.push(e.message); continue; } throw e; }
    linked.push(svc);
  }
  await logActivity(gid, g.session.user, 'islamic', `إعداد الخدمات الإسلامية (جديد: ${created.length}، موجود: ${reused.length})`);
  return NextResponse.json({ ok: true, created, reused, linked: linked.length, notes });
}
