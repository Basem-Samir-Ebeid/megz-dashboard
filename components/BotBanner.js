import Link from 'next/link';
import { q, ensure } from '@/lib/db';
import { botWatch } from '@/lib/botwatch';

const ago = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 1) return 'دلوقتي';
  if (m < 60) return `من ${m} دقيقة`;
  if (m < 1440) return `من ${Math.round(m / 60)} ساعة`;
  return `من ${Math.round(m / 1440)} يوم`;
};

// تنبيه أعلى كل صفحات السيرفر: البوت مش شغال، أو فيه خطأ جديد في آخر ساعة. بيقرا من bot_status (نبض البوت وآخر خطأ).
export default async function BotBanner({ guildId }) {
  let b = null;
  try { await ensure(); b = (await q('SELECT * FROM bot_status WHERE id=1')).rows[0] || null; } catch { return null; }
  await botWatch(); // بيبعت تنبيه DM لو البوت واقف من فترة (مرة واحدة لكل انقطاع)
  const base = `/dashboard/${guildId}/health`;
  if (!b) return null;
  const online = Date.now() - new Date(b.last_heartbeat).getTime() < 90000;
  if (!online) {
    return (
      <div className="botbanner bad" role="alert">
        <span className="ic">⛔</span>
        <div><b>البوت مش شغال دلوقتي</b><span className="muted"> آخر ظهور {ago(b.last_heartbeat)}. الأوامر والخدمات واقفة لحد ما يرجع.</span></div>
        <Link href={base} className="btn sm">التفاصيل</Link>
      </div>
    );
  }
  const recent = b.last_error_at && Date.now() - new Date(b.last_error_at).getTime() < 3600e3;
  if (b.cmd_error || recent) {
    return (
      <div className="botbanner warn" role="status">
        <span className="ic">⚠️</span>
        <div><b>{b.cmd_error ? 'مشكلة في تسجيل أوامر البوت' : 'البوت سجّل خطأ جديد'}</b><span className="muted"> {b.cmd_error ? '' : ago(b.last_error_at)}. افتح صحة البوت تشوف التفاصيل.</span></div>
        <Link href={base} className="btn sm">صحة البوت</Link>
      </div>
    );
  }
  return null;
}
