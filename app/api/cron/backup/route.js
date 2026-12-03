import { NextResponse } from 'next/server';
import { q, ensure } from '@/lib/db';
import { isEnabled as storageEnabled, putObject } from '@/lib/storage';

export const dynamic = 'force-dynamic';

// نسخة احتياطية مجدولة أسبوعيًا (Vercel Cron): تصدير JSON كامل زي db_backup
// بتاع الأدمن، وبعدين بالترتيب: S3 لو مفعّل → BACKUP_WEBHOOK_URL → جدول
// backup_exports (آخر 4 نسخ بس).
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  await ensure();
  const { rows: tbls } = await q("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1");
  const tables = {};
  for (const t of tbls) {
    const name = t.table_name;
    const { rows } = await q(`SELECT * FROM "${name.replace(/"/g, '""')}"`);
    tables[name] = rows;
  }
  const replacer = (k, v) => (v && typeof v === 'object' && v.type === 'Buffer' && Array.isArray(v.data) ? { __base64: Buffer.from(v.data).toString('base64') } : v);
  const exportedAt = new Date().toISOString();
  const jsonString = JSON.stringify({ exported_at: exportedAt, tables }, replacer);
  const size = Buffer.byteLength(jsonString);
  const date = exportedAt.slice(0, 10);
  const summary = { tables: tbls.length, size_bytes: size, exported_at: exportedAt };

  if (storageEnabled()) {
    await putObject(`backups/${date}.json`, jsonString, 'application/json');
    return NextResponse.json({ ok: true, stored: 's3', ...summary });
  }
  const hook = process.env.BACKUP_WEBHOOK_URL;
  if (hook) {
    // النسخ الكبيرة بتتبعت كملخص بس (أجسام الويبهوكات لها حدود) — لاحظ ده في الرد
    const MAX_INLINE = 1_000_000;
    const body = size <= MAX_INLINE
      ? { ...summary, backup: JSON.parse(jsonString) }
      : { ...summary, note: 'backup too large to inline; summary only' };
    const res = await fetch(hook, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).catch(() => null);
    return NextResponse.json({ ok: !!res?.ok, stored: 'webhook', inlined: size <= MAX_INLINE, ...summary });
  }
  await q('INSERT INTO backup_exports(size_bytes,data) VALUES($1,$2)', [size, jsonString]);
  await q('DELETE FROM backup_exports WHERE id NOT IN (SELECT id FROM backup_exports ORDER BY id DESC LIMIT 4)');
  return NextResponse.json({ ok: true, stored: 'db', ...summary });
}
