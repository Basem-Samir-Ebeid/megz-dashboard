import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { avatarOf, searchMembers, getMember } from '@/lib/discord';
import { allMembers } from '@/lib/memberlist';

export const dynamic = 'force-dynamic';
const ID = /^\d{17,20}$/;
// القسم اللي بيحدد مين يقدر يشوف قايمة الأعضاء (نفس صلاحية الصفحة اللي بتستخدمه). manager = للمديرين بس
const SEC = { staffdm: 'staffdm', economy: 'economy', members: 'members', moderation: 'moderation', entrance: undefined, manager: undefined };

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const sp = new URL(req.url).searchParams;
  const sec = sp.get('sec') || 'manager';
  if (!(sec in SEC)) return bad('قسم غير معروف');
  const g = await guard(req, params.id, null, SEC[sec]);
  if (g.res) return g.res;
  if (sp.has('q')) {
    const s = (sp.get('q') || '').trim().slice(0, 40);
    if (s.length < 2 && !ID.test(s)) return NextResponse.json({ members: [] });
    const r = ID.test(s) ? await getMember(params.id, s) : await searchMembers(params.id, s);
    if (!r.ok) return bad(r.status === 404 ? 'مفيش عضو بالـ ID ده في السيرفر.' : 'البحث فشل. تأكد إن البوت معاه Server Members Intent.', r.status === 404 ? 404 : 502);
    const list = ID.test(s) ? [r.data] : r.data || [];
    return NextResponse.json({ members: list.filter((m) => m?.user && !m.user.bot).map((m) => ({ id: m.user.id, name: m.nick || m.user.global_name || m.user.username, username: m.user.username, avatar: avatarOf(m.user) })) });
  }
  const a = await allMembers(params.id);
  if (a.error) return bad('تعذّر تحميل الأعضاء. تأكد إن البوت معاه Server Members Intent.', 502);
  return NextResponse.json({ members: a.members, truncated: a.truncated });
}
