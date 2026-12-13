import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { readValues, saveValues } from '@/lib/config';
import { logActivity } from '@/lib/platform';
import { getChannels, createChannel } from '@/lib/discord';

export const dynamic = 'force-dynamic';

const CATEGORY = 'الخدمات الإسلامية';
// خدمة ← [اسم الروم، النوع: 0 = نصي، 2 = صوتي]
const PLAN = [
  ['adhkar', 'الأذكار', 0], ['duas', 'الأدعية', 0], ['quran', 'الآيات-القرآنية', 0], ['learnverse', 'علمني-آية', 0], ['mushaf', 'المصحف', 0], ['prayer', 'مواقيت-الصلاة', 0], ['occasions', 'المناسبات-الإسلامية', 0], ['quiz', 'المسابقة-الدينية', 0],
  ['quranradio', 'إذاعة-القرآن', 2],
];
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '-');

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id;
  const chans = await getChannels(gid);
  if (!chans) return bad('مقدرتش أقرا رومات السيرفر.', 502);
  const reason = 'M̷e̷G̷z̷: إعداد الخدمات الإسلامية';
  const created = [], reused = [];

  let cat = chans.find((c) => c.type === 4 && norm(c.name) === norm(CATEGORY));
  if (cat) reused.push(`الكاتيجوري «${CATEGORY}»`);
  else {
    const r = await createChannel(gid, { name: CATEGORY, type: 4 }, reason);
    if (!r.ok) return bad(r.status === 403 ? 'البوت محتاج صلاحية Manage Channels عشان يعمل الكاتيجوري.' : `ديسكورد رفض: ${r.error}`, r.status === 403 ? 403 : 502);
    cat = r.data; created.push(`الكاتيجوري «${CATEGORY}»`);
  }

  const ids = {};
  for (const [svc, name, type] of PLAN) {
    // الأولوية لروم بنفس الاسم جوه الكاتيجوري، وبعدها أي روم بنفس الاسم والنوع (من غير تكرار)
    const same = chans.filter((c) => (type === 2 ? c.type === 2 : (c.type === 0 || c.type === 5)) && norm(c.name) === norm(name));
    let ch = same.find((c) => c.parent_id === cat.id) || same[0];
    if (ch) reused.push(type === 2 ? `🔊 ${ch.name}` : `#${ch.name}`);
    else {
      const r = await createChannel(gid, { name, type, parent_id: cat.id }, reason);
      if (!r.ok) return bad(`${created.length ? `اتعمل: ${created.join('، ')}. ` : ''}فشل إنشاء روم «${name}»: ${r.status === 403 ? 'البوت محتاج صلاحية Manage Channels' : r.error}`, r.status === 403 ? 403 : 502);
      ch = r.data; created.push(type === 2 ? `🔊 ${ch.name}` : `#${ch.name}`);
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
