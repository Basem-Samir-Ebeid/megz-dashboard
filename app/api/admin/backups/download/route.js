import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';

export const dynamic = 'force-dynamic';

// تنزيل نسخة احتياطية مخزنة من backup_exports كملف JSON (تبويب «النسخ الاحتياطي»).
export async function GET(req) {
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return NextResponse.json({ error: 'للمالك فقط' }, { status: 403 });
  if (!(await gateOk(s.id))) return NextResponse.json({ error: 'سجّل دخول Admin الأول' }, { status: 401 });
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'نسخة غير صالحة' }, { status: 400 });
  await ensure();
  const { rows: [row] } = await q('SELECT id, created_at, data FROM backup_exports WHERE id=$1', [id]);
  if (!row) return NextResponse.json({ error: 'النسخة مش موجودة' }, { status: 404 });
  // العمود JSONB: بيرجع من pg كمصفوفة/كائن جاهز، بنرجّعه نص JSON زي ما اتخزن
  const jsonString = typeof row.data === 'string' ? row.data : JSON.stringify(row.data);
  const date = new Date(row.created_at).toISOString().slice(0, 10);
  return new NextResponse(jsonString, {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="megz-backup-${date}.json"` },
  });
}
