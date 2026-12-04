import { NextResponse } from 'next/server';
import { ensure } from '@/lib/db';
import { isEnabled as storageEnabled, putObject } from '@/lib/storage';
import { buildDbBackup, saveDbBackup } from '@/lib/backup';

export const dynamic = 'force-dynamic';

// نسخة احتياطية مجدولة أسبوعيًا (Vercel Cron): تصدير JSON كامل زي db_backup
// بتاع الأدمن (نفس منطق lib/backup)، وبعدين بالترتيب: S3 لو مفعّل →
// BACKUP_WEBHOOK_URL → جدول backup_exports (آخر 4 نسخ بس).
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  await ensure();
  const { jsonString, size, exportedAt, tableCount } = await buildDbBackup();
  const date = exportedAt.slice(0, 10);
  const summary = { tables: tableCount, size_bytes: size, exported_at: exportedAt };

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
  await saveDbBackup(jsonString, size);
  return NextResponse.json({ ok: true, stored: 'db', ...summary });
}
