import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getUsers } from '@/lib/discord';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

const SECTION = { warnings: 'moderation', activity: 'activity' };
const MAXROWS = 20000;
// حماية من حقن الصيغ في Excel: أي خلية بتبدأ بـ = + - @ بنحط قبلها '
const cell = (v) => {
  let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (head, rows) => '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const type = new URL(req.url).searchParams.get('type') || '';
  if (!(type in SECTION)) return bad('نوع التصدير غير معروف');
  const g = await guard(req, params.id, null, SECTION[type]);
  if (g.res) return g.res;
  let body;
  if (type === 'warnings') {
    const { rows } = await q('SELECT id, user_id, mod_id, reason, created_at FROM warnings WHERE guild_id=$1 ORDER BY id DESC LIMIT $2', [params.id, MAXROWS]);
    const ids = [...new Set(rows.flatMap((r) => [r.user_id, r.mod_id]).filter(Boolean))].slice(0, 300);
    const names = await getUsers(ids).catch(() => ({}));
    const nm = (id) => names[id]?.username || '';
    body = csv(['id', 'user_id', 'user_name', 'mod_id', 'mod_name', 'reason', 'created_at'], rows.map((r) => [r.id, r.user_id, nm(r.user_id), r.mod_id, nm(r.mod_id), r.reason, r.created_at]));
  } else {
    const { rows } = await q('SELECT id, user_id, user_name, service, action, created_at FROM audit_log WHERE guild_id=$1 ORDER BY id DESC LIMIT $2', [params.id, MAXROWS]);
    body = csv(['id', 'user_id', 'user_name', 'service', 'service_title', 'action', 'created_at'], rows.map((r) => [r.id, r.user_id, r.user_name, r.service, SVC[r.service]?.title || '', r.action, r.created_at]));
  }
  return new NextResponse(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${type}-${params.id}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' } });
}
