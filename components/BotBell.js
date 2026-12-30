import { q, ensure } from '@/lib/db';
import { botWatch } from '@/lib/botwatch';
import BotBellMenu from '@/components/BotBellMenu';

const ago = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 1) return 'دلوقتي';
  if (m < 60) return `من ${m} دقيقة`;
  if (m < 1440) return `من ${Math.round(m / 60)} ساعة`;
  return `من ${Math.round(m / 1440)} يوم`;
};

// إشعارات صحة البوت في البار العلوي: جرس بعدّاد يظهر لما البوت يكون واقف أو سجّل خطأ جديد في آخر ساعة.
// نفس مصدر البيانات القديم (bot_status) وبيفضل ينادي botWatch عشان تنبيه الـ DM يفضل شغال.
export default async function BotBell({ guildId, userId }) {
  let b = null;
  let seenRow = null;
  try {
    await ensure();
    [{ rows: [b] }, { rows: [seenRow] }] = await Promise.all([
      q('SELECT * FROM bot_status WHERE id=1'),
      q('SELECT value FROM platform_settings WHERE key=$1', [`bot_err_seen:${userId}`]),
    ]);
    b = b || null;
  } catch { return null; }
  await botWatch(); // بيبعت تنبيه DM لو البوت واقف من فترة (مرة واحدة لكل انقطاع)
  if (!b) return null;
  const href = `/dashboard/${guildId}/health`;
  const items = [];
  const online = Date.now() - new Date(b.last_heartbeat).getTime() < 150000;
  if (!online) {
    items.push({ sev: 'bad', icon: '⛔', title: 'البوت مش شغال دلوقتي', subA: ` آخر ظهور ${ago(b.last_heartbeat)}`, subB: '. الأوامر والخدمات واقفة لحد ما يرجع.', href });
  } else {
    const recent = b.last_error_at && Date.now() - new Date(b.last_error_at).getTime() < 3600e3;
    // لو الخطأ اتعلّم كمقروء من صفحة صحة البوت (متخزن في القاعدة لكل حساب) بنخفي تنبيهه لحد ما يظهر خطأ أجدد
    const seen = Date.parse(typeof seenRow?.value === 'string' ? seenRow.value : '');
    const unseen = !seen || new Date(b.last_error_at).getTime() > seen;
    if (b.cmd_error) items.push({ sev: 'warn', icon: '⚠️', title: 'مشكلة في تسجيل أوامر البوت', subA: '', subB: ' افتح صحة البوت تشوف التفاصيل.', href });
    else if (recent && unseen) items.push({ sev: 'warn', icon: '⚠️', title: 'البوت سجّل خطأ جديد', subA: ` ${ago(b.last_error_at)}`, subB: '. افتح صحة البوت تشوف التفاصيل.', href });
  }
  if (!items.length) return null;
  return <BotBellMenu items={items} />;
}
