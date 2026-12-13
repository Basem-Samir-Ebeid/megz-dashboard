// تنبيهات أخطاء الداشبورد: أي خطأ سيرفر بيتسجل في جدول error_log (بيظهر في
// لوحة الأدمن: التنبيهات وتشغيل البوت) وبيتبعت لروم ديسكورد لو ERROR_WEBHOOK_URL مضبوط.
const recent = new Map();
let pool = null;

async function logToDb(where, msg) {
  try {
    if (!process.env.DATABASE_URL) return;
    if (!pool) {
      const pg = (await import('pg')).default;
      pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: process.env.DATABASE_SSL_INSECURE !== '1' },
        max: 1, connectionTimeoutMillis: 5000, query_timeout: 5000,
      });
      pool.on('error', () => {});
    }
    await pool.query(`CREATE TABLE IF NOT EXISTS error_log (
      id BIGSERIAL PRIMARY KEY, source TEXT NOT NULL, where_at TEXT, message TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW())`);
    await pool.query('INSERT INTO error_log(source,where_at,message) VALUES($1,$2,$3)', ['dashboard', where, msg]);
    await pool.query('DELETE FROM error_log WHERE id IN (SELECT id FROM error_log ORDER BY id DESC OFFSET 500)').catch(() => {});
  } catch { /* التسجيل اختياري — منكسرش الطلب عشانه */ }
}

export async function onRequestError(err, request, context) {
  try {
    const where = `dashboard:${context?.routePath || request?.path || 'unknown'}`;
    const msg = String(err?.stack || err?.message || err).slice(0, 1500);
    const key = `${where}:${msg.slice(0, 200)}`;
    const now = Date.now();
    if ((recent.get(key) || 0) > now - 60000) return;
    recent.set(key, now);
    if (recent.size > 100) recent.delete(recent.keys().next().value);
    await logToDb(where, msg);
    const url = process.env.ERROR_WEBHOOK_URL;
    if (!url) return;
    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: 'M̷e̷G̷z̷ errors',
        content: `🚨 **${where}** (${request?.method || ''} ${request?.path || ''})\n\`\`\`\n${msg.replace(/```/g, "'''")}\n\`\`\``,
      }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => {});
  } catch { /* الإبلاغ اختياري — منكسرش الطلب عشانه */ }
}
