// نسخة قاعدة البيانات الكاملة (JSON): منطق التصدير موجود هنا مرة واحدة
// وبيستخدمه زرار الأدمن (db_backup للتنزيل + create_backup للتخزين) وكرون
// النسخ الأسبوعي — عشان المنطق ما يتكررش ويختلف بين الأماكن.
// النسخ المخزنة بتروح جدول backup_exports وبيتفضل آخر 4 نسخ بس (نفس سياسة الكرون).
import { q } from './db';

export async function buildDbBackup() {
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
  return { jsonString, size: Buffer.byteLength(jsonString), exportedAt, tableCount: tbls.length };
}

// بيخزن نسخة جاهزة في backup_exports وبيشيل الأقدم (آخر 4 بس). بيرجع ID النسخة.
export async function saveDbBackup(jsonString, size) {
  const { rows: [row] } = await q('INSERT INTO backup_exports(size_bytes,data) VALUES($1,$2) RETURNING id', [size, jsonString]);
  await q('DELETE FROM backup_exports WHERE id NOT IN (SELECT id FROM backup_exports ORDER BY id DESC LIMIT 4)');
  return row?.id;
}

// بيبني نسخة جديدة وبيخزنها على طول (زرار «إنشاء نسخة الآن» في تبويب النسخ الاحتياطي).
export async function createStoredBackup() {
  const b = await buildDbBackup();
  const id = await saveDbBackup(b.jsonString, b.size);
  return { ...b, id };
}
