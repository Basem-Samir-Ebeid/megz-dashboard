import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { getChannels, createChannel } from '@/lib/discord';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

const SNOWFLAKE = /^\d{17,20}$/;
const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// كلمات الأسماء العشوائية الإنجليزية (صفة + اسم = اسم روم مقروء زي crimson-river)
const ADJECTIVES = [
  'amber', 'ancient', 'azure', 'bold', 'brave', 'breezy', 'bright', 'calm', 'celestial', 'coral',
  'cosmic', 'crimson', 'crystal', 'daring', 'dreamy', 'dusky', 'electric', 'emerald', 'eternal', 'gentle',
  'golden', 'grand', 'hidden', 'hollow', 'humble', 'ivory', 'jade', 'jolly', 'keen', 'lively',
  'lucid', 'lunar', 'lush', 'mellow', 'mighty', 'misty', 'noble', 'opal', 'peaceful', 'polar',
  'proud', 'quiet', 'radiant', 'rapid', 'royal', 'ruby', 'sapphire', 'scarlet', 'serene', 'silent',
  'silver', 'solar', 'stellar', 'sunny', 'swift', 'tranquil', 'velvet', 'verdant', 'vibrant', 'vivid',
  'wild', 'wise',
];
const NOUNS = [
  'archive', 'basin', 'beacon', 'bridge', 'brook', 'canyon', 'cascade', 'castle', 'cave', 'cliff',
  'cloud', 'coast', 'cove', 'creek', 'crown', 'delta', 'desert', 'dome', 'dune', 'falls',
  'fern', 'fjord', 'forest', 'forge', 'garden', 'glacier', 'grove', 'harbor', 'haven', 'hill',
  'horizon', 'island', 'lagoon', 'lake', 'lantern', 'meadow', 'mesa', 'oasis', 'ocean', 'orchard',
  'palace', 'peak', 'pier', 'pine', 'plateau', 'pond', 'prairie', 'quarry', 'reef', 'ridge',
  'river', 'sanctuary', 'shore', 'summit', 'temple', 'terrace', 'tower', 'trail', 'valley', 'vault',
  'village', 'vista', 'waterfall', 'willow',
];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  if (!(req.headers.get('content-type') || '').includes('application/json')) return bad('bad request');

  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  const id = params.id;
  if (!hasGuild(s, id)) return bad('مش مسموحلك تعدّل السيرفر ده', 403);
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) return bad('البوت مش موجود في السيرفر ده', 404);

  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (!body || typeof body !== 'object') return bad('بيانات غير صالحة');

  const type = body.type;
  if (type !== 0 && type !== 2) return bad('نوع الروم غير صالح');
  const mode = body.mode === 'random' ? 'random' : 'named';
  const count = Number(body.count);
  if (!Number.isInteger(count) || count < 1 || count > 50) return bad('العدد لازم يكون من 1 لـ 50');

  let parentId = null;
  if (body.parent_id) {
    if (!SNOWFLAKE.test(String(body.parent_id))) return bad('الكاتيجوري غير صالحة');
    parentId = String(body.parent_id);
  }

  // رومات السيرفر الحالية: للتحقق إن الكاتيجوري موجودة ونوعها كاتيجوري فعلًا،
  // ولمنع تكرار الأسماء العشوائية مع رومات موجودة.
  let chans = null;
  if (parentId || mode === 'random') {
    chans = await getChannels(id);
    if (!chans) return bad('مقدرتش أجيب رومات السيرفر من ديسكورد', 502);
  }
  if (parentId) {
    const cat = chans.find((c) => c.id === parentId);
    if (!cat || cat.type !== 4) return bad('الكاتيجوري مش موجودة في السيرفر ده');
  }

  // تجهيز أسماء الرومات حسب طريقة التسمية
  let names;
  if (mode === 'named') {
    const base = typeof body.name === 'string' ? body.name.trim() : '';
    if (!base) return bad('اكتب اسم الروم');
    if (base.length > 100) return bad('اسم الروم أطول من 100 حرف');
    names = count === 1 ? [base] : Array.from({ length: count }, (_, i) => `${base}-${i + 1}`);
    if (names.some((n) => n.length > 100)) return bad('الاسم مع الترقيم أطول من 100 حرف — قصّر الاسم الأساسي');
  } else {
    const taken = new Set((chans || []).map((c) => String(c.name || '').toLowerCase()));
    names = [];
    for (let i = 0; i < count; i++) {
      let n = null;
      for (let t = 0; t < 60 && !n; t++) {
        const cand = `${pick(ADJECTIVES)}-${pick(NOUNS)}`;
        if (!taken.has(cand)) n = cand;
      }
      if (!n) return bad('مقدرتش أولّد أسماء عشوائية فريدة — جرّب عدد أقل');
      taken.add(n);
      names.push(n);
    }
  }

  // الإنشاء بالتسلسل مع مهلة بسيطة بين كل طلب والتاني احترامًا لحدود ديسكورد.
  // لو ديسكورد رجّع 403 (مفيش صلاحية) بنوقف: الصلاحية مش هتتغير في نص الدفعة،
  // وبنعلّم الباقي كله بنفس السبب بدل ما نكرر طلبات محكوم عليها بالفشل.
  const results = [];
  let blocked = null;
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    if (blocked) { results.push({ name, ok: false, error: blocked }); continue; }
    if (i > 0) await sleep(500);
    const payload = { name, type };
    if (parentId) payload.parent_id = parentId;
    const r = await createChannel(id, payload, 'إنشاء جماعي من الداشبورد (خدمة إنشاء الرومات)');
    if (r.ok) {
      results.push({ name: r.data?.name || name, id: r.data?.id || null, ok: true });
    } else {
      const err = r.status === 403 ? 'البوت معندوش صلاحية إدارة القنوات (Manage Channels)' : (r.error || 'فشل الإنشاء');
      results.push({ name, ok: false, error: err });
      if (r.status === 403) blocked = err;
    }
  }
  const created = results.filter((x) => x.ok).length;
  return NextResponse.json({ ok: true, created, failed: results.length - created, results });
}
