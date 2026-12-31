'use client';
import { AxTable } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { notify } from './Dialog';

const KIND = { checkin: 'تسجيل يومي', streak: 'مكافأة تتابع', setup: 'إعداد', members: 'أعضاء', activity: 'نشاط', addbot: 'إضافة العيلة', feature: 'ميزة جديدة', renew: 'ولاء', game: 'ألعاب', purchase: 'شراء قالب', refund: 'استرجاع', admin: 'من المالك' };

export default function WalletView({ info, rows }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function claim() {
    setBusy(true);
    try {
      const r = await fetch('/api/coins/checkin', { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) notify(j.error || 'حصل خطأ', 'error');
      else notify(j.already ? 'سجّلت النهاردة قبل كده ✅' : `+${j.amount} عملة 🪙 (تتابع ${j.streak} يوم)`, 'success');
      router.refresh();
    } catch { notify('مشكلة في الاتصال', 'error'); }
    setBusy(false);
  }
  return (
    <div>
      {info.frozen && <div className="msg err">محفظتك متجمّدة حاليًا. كلّم المالك.</div>}
      <div className="wl-grid">
        <div className="wl-stat"><span className="muted">الرصيد</span><b>🪙 {info.balance.toLocaleString('en')}</b></div>
        <div className="wl-stat"><span className="muted">التتابع اليومي</span><b>🔥 {info.streak}</b></div>
        <div className="wl-stat"><span className="muted">النهاردة (استخدام)</span><b>{info.today}/{info.caps.general}</b></div>
        <div className="wl-stat"><span className="muted">النهاردة (ألعاب)</span><b>{info.todayGames}/{info.caps.games}</b></div>
      </div>
      <div className="btns" style={{ marginBottom: 16 }}>
        <AxButton label={info.checkedToday ? '✅ سجّلت النهاردة' : '🎁 تسجيل يومي (+5)'} variant="primary" isDisabled={busy || info.checkedToday || info.frozen} onClick={claim} style={{ minHeight: 44 }} />
        <AxButton href="/dashboard" label="افتح سيرفر وروح لمعرض القوالب" variant="secondary" style={{ minHeight: 44 }} />
      </div>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <b>إزاي تكسب</b>
        <ul style={{ margin: '8px 0 0', paddingInlineStart: 20, lineHeight: 1.9 }}>
          <li>تسجيل يومي +5. تتابع 7 أيام +10، و30 يوم +30.</li>
          <li>إعداد السيرفر (ترحيب، لوج، حماية، بانل تذاكر أو رتب) +20 لكل واحدة.</li>
          <li>أعضاء السيرفر 100 / 500 / 1000: +25 / +50 / +100. نشاط الأسبوع (رسائل) 100 / 500 / 1000 / 5000 / 10000: +25 / +50 / +100 / +250 / +500.</li>
          <li>إضافة العيلة لسيرفر تملكه +100. أول استخدام لميزة +10 (لحد 10 ميزات في السيرفر).</li>
          <li>تجديد اشتراك +50. ألعاب البوت: +20 لكل فوز (لحد {info.caps.games} في اليوم).</li>
          <li>مكافآت السيرفرات بتتحسب بس لو السيرفر فيه {info.min.members} عضو على الأقل ومر عليه {info.min.days} أيام، ولمالك السيرفر.</li>
        </ul>
      </AxCard>
      <AxCard className="card">
        <b>آخر العمليات</b>
        {rows.length === 0 ? <div className="muted" style={{ marginTop: 8 }}>لسه مفيش عمليات.</div> : (
          <AxTable className="wl-led"><tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={r.delta > 0 ? 'wl-pos' : 'wl-neg'}>{r.delta > 0 ? '+' : ''}{r.delta}</td>
                <td>{KIND[r.kind] || r.kind}{r.reversed ? ' (اتراجعت)' : ''}<div className="muted" style={{ fontSize: '.8rem' }}>{r.note}</div></td>
                <td className="muted">{r.balance_after}</td>
                <td className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(r.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' })}</td>
              </tr>
            ))}
          </tbody></AxTable>
        )}
      </AxCard>
    </div>
  );
}
