import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';
// M̷e̷G̷z̷ Wave2/STAFF — ردود لوحة التحكم على التذاكر:
// الداشبورد بيكتب صف «pending» في dashboard_ticket_replies، والبوت بينشره في روم
// التذكرة خلال ~30 ثانية بهيدر «📩 رد من لوحة التحكم — اسم الموظف» وبيعلّم الحالة.
const ID = /^\d{17,20}$/;
let ddlReady = null;
function ensureTable() {
  ddlReady ||= (async () => {
    await q(`CREATE TABLE IF NOT EXISTS dashboard_ticket_replies (
      id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL,
      author_id TEXT, author_name TEXT, content TEXT NOT NULL,
      status TEXT DEFAULT 'pending', attempts INTEGER DEFAULT 0, error TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(), sent_at TIMESTAMPTZ)`);
  })().catch((e) => { ddlReady = null; throw e; });
  return ddlReady;
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'tickets', 'tickets');
  if (g.res) return g.res;
  await ensureTable();
  const sp = new URL(req.url).searchParams;
  const channel = String(sp.get('channel') || '');
  // التذاكر المفتوحة (عشان الواجهة تختار روم) + آخر الردود وحالاتها
  const { rows: tickets } = await q(
    `SELECT channel_id, number, owner_id, claimed_by, created_at FROM tickets
     WHERE guild_id=$1 AND status='open' ORDER BY id DESC LIMIT 50`, [params.id]);
  const { rows: replies } = channel && ID.test(channel)
    ? await q('SELECT id, channel_id, author_name, content, status, error, attempts, created_at, sent_at FROM dashboard_ticket_replies WHERE guild_id=$1 AND channel_id=$2 ORDER BY id DESC LIMIT 30', [params.id, channel])
    : await q('SELECT id, channel_id, author_name, content, status, error, attempts, created_at, sent_at FROM dashboard_ticket_replies WHERE guild_id=$1 ORDER BY id DESC LIMIT 30', [params.id]);
  return NextResponse.json({ ok: true, tickets, replies });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'tickets', 'tickets');
  if (g.res) return g.res;
  await ensureTable();
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const channel = String(b.channel_id || '');
  if (!ID.test(channel)) return bad('اختار روم تذكرة');
  const content = String(b.content || '').trim().slice(0, 4000);
  if (!content) return bad('اكتب الرد الأول');
  // لازم تكون تذكرة مفتوحة فعلًا في السيرفر ده
  const { rows: [t] } = await q("SELECT id, number FROM tickets WHERE guild_id=$1 AND channel_id=$2 AND status='open' ORDER BY id DESC LIMIT 1", [params.id, channel]);
  if (!t) return bad('التذكرة دي مش مفتوحة (اتقفلت أو اتحذفت).', 404);
  // حد بسيط: 30 رد في الساعة لكل موظف في السيرفر
  const me = g.session.user;
  const { rows: [lim] } = await q("SELECT COUNT(*)::int AS c FROM dashboard_ticket_replies WHERE guild_id=$1 AND author_id=$2 AND created_at > now() - interval '1 hour'", [params.id, me.id]);
  if (lim.c >= 30) return bad('وصلت لحد الردود (30 في الساعة). استنى شوية.', 429);
  const { rows: [r] } = await q(
    'INSERT INTO dashboard_ticket_replies(guild_id, channel_id, author_id, author_name, content) VALUES($1,$2,$3,$4,$5) RETURNING id',
    [params.id, channel, me.id, me.name || null, content]);
  await logActivity(params.id, me, 'tickets', `رد داشبورد على تذكرة #${t.number}`);
  return NextResponse.json({ ok: true, id: r.id, status: 'pending' });
}
