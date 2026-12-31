import { AxTable } from '../../../components/AstryxFields';
import { q, ensure } from '@/lib/db';
import { ensureAdminExtra } from '@/lib/adminExtra';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'إيصال دفع — M̷e̷G̷z̷' };

// إيصال/فاتورة العميل بعد موافقة الدفع: رابط خاص برمز عشوائي بيتبعت للعميل في الخاص.
// الصفحة للعرض والطباعة (PDF من المتصفح) — مفيش أي بيانات حساسة غير بيانات عمليته هو.
export default async function Receipt({ params }) {
  const { token } = await params;
  let r = null;
  if (/^[a-f0-9]{24,64}$/.test(String(token || ''))) {
    try {
      await ensure();
      await ensureAdminExtra();
      // اللقطة الثابتة أولًا: ما تتأثرش بتصفير الإيرادات/مسح الدفعات،
      // ولا تعرض انتهاء اشتراك حي لمالك لاحق. البديل للطلبات القديمة قبل اللقطات.
      const snap = await q(
        `SELECT payment_id AS id, guild_id, guild_name, user_name, plan_name, days,
                amount AS amount_num, amount_text, coupon_code, discount_pct, reference,
                created_at, decided_at, expires_at
         FROM payment_receipts WHERE token = $1`, [String(token)]).catch(() => ({ rows: [] }));
      r = snap.rows[0] || null;
      if (!r) {
        const { rows } = await q(
          `SELECT r.id, r.guild_id, r.user_name, r.days, r.amount_text, r.amount_num, r.reference,
                  r.coupon_code, r.discount_pct, r.created_at, r.decided_at,
                  p.name AS plan_name, g.name AS guild_name, NULL::timestamptz AS expires_at
           FROM payment_requests r
           LEFT JOIN plans p ON p.id = r.plan_id
           LEFT JOIN bot_guilds g ON g.guild_id = r.guild_id
           WHERE r.receipt_token = $1 AND r.status = 'approved'`, [String(token)]);
        r = rows[0] || null;
      }
    } catch { r = null; }
  }
  if (!r) {
    return (
      <main className="container">
        <div className="card empty">🧾 الإيصال ده مش موجود أو الرابط غلط.</div>
      </main>
    );
  }
  const fmtD = (d) => (d ? new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' }) : '—');
  const amount = r.amount_num != null ? `${Number(r.amount_num).toLocaleString('ar-EG')} جنيه` : (r.amount_text || '—');
  const rows = [
    ['رقم العملية', `#${r.id}`],
    ['السيرفر', r.guild_name || r.guild_id],
    ['مقدّم الطلب', r.user_name || '—'],
    ['الخطة', r.plan_name || '—'],
    ['المدة', `${r.days || 30} يوم`],
    ['المبلغ المدفوع', amount],
    ...(r.coupon_code ? [['كوبون الخصم', `${r.coupon_code} (-${r.discount_pct || 0}%)`]] : []),
    ['مرجع التحويل', r.reference || '—'],
    ['تاريخ الطلب', fmtD(r.created_at)],
    ['تاريخ التفعيل', fmtD(r.decided_at)],
    ...(r.expires_at ? [['الاشتراك مستمر لحد', fmtD(r.expires_at)]] : []),
  ];
  return (
    <main className="container">
      <div className="card" style={{ maxWidth: 560, margin: '24px auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>🧾 إيصال دفع</div>
          <div className="muted">M̷e̷G̷z̷ — اشتراك بوت ديسكورد</div>
        </div>
        <div className="table-wrap"><AxTable>
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}><td className="muted" style={{ width: '40%' }}>{k}</td><td><b>{v}</b></td></tr>
            ))}
          </tbody>
        </AxTable></div>
        <p className="muted" style={{ fontSize: '.85rem', marginTop: 14 }}>
          شكراً لاشتراكك في M̷e̷G̷z̷ 💜 الإيصال ده إثبات تفعيل اشتراكك. للطباعة أو الحفظ PDF استخدم زر الطباعة في متصفحك (Ctrl+P).
        </p>
      </div>
    </main>
  );
}
