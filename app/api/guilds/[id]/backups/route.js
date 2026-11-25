import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const g = await guard(req, params.id, 'backup');
  if (g.res) return g.res;
  const { rows } = await q("SELECT id, kind, status, result, payload, created_at FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'backup_%' ORDER BY id DESC LIMIT 4", [params.id]);
  return NextResponse.json({ ok: true, commands: rows });
}

// معاينة/استعادة الناقص فقط (رتب ورومات): بتضيف اللي مش موجود ومبتحذفش ولا تعدّل أي حاجة موجودة.
export async function POST(req, { params }) {
  const g = await guard(req, params.id, 'backup');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const action = b.action === 'restore' ? 'restore' : b.action === 'preview' ? 'preview' : null;
  if (!action) return bad('أمر غير معروف');
  const bid = Number(b.backup_id);
  if (!(await q('SELECT 1 FROM backups WHERE id=$1 AND guild_id=$2', [bid, params.id])).rowCount) return bad('النسخة مش موجودة');
  if ((await q("SELECT 1 FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'backup_%' AND status IN ('pending','running')", [params.id])).rowCount) return bad('فيه عملية استعادة شغالة، استنى لحد ما تخلص.');
  const { rows: [r] } = await q("INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5) RETURNING id",
    [params.id, `backup_${action}`, JSON.stringify({ backup_id: bid }), g.session.user.id, g.session.user.name || null]);
  if (action === 'restore') await logActivity(params.id, g.session.user, 'backup', `استعادة الناقص من النسخة #${bid}`);
  return NextResponse.json({ ok: true, id: r.id });
}
