'use client';
import { AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// بطاقة إحالة الاشتراكات: رابط مشاركة خاص بالسيرفر — لما سيرفر جديد يشترك عن طريقه
// بيوصلك +30 يوم على اشتراكك (تمديد فوري أو رصيد بيُطبق مع أول تفعيل).
export default function SubReferralCard({ guildId }) {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/guilds/${guildId}/refshare`).then((x) => x.json()).catch(() => ({}));
    if (r.ok) setData(r);
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  if (!data) return null;
  const st = data.stats || {};
  async function copy() {
    try { await navigator.clipboard.writeText(data.link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ }
  }

  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>🔗 إحالة الاشتراكات — اكسب {data.rewardDays} يوم</h3>
      <p className="muted">شارك رابط سيرفرك مع أصحاب سيرفرات تانية. لو سيرفر جديد ضاف M̷e̷G̷z̷ من رابطك واشترك لأول مرة، بيوصلك <b>{data.rewardDays} يوم</b> زيادة على اشتراكك — تمديد فوري لو اشتراكك شغال، أو رصيد بيُطبق مع أول تجديد.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <AxTextInput readOnly value={data.link} onFocus={(e) => e.target.select()} style={{ flex: '1 1 280px', direction: 'ltr' }} />
        <button type="button" className="btn" onClick={copy}>{copied ? 'اتنسخ ✅' : 'نسخ الرابط'}</button>
      </div>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 12 }}>
        <span>🎯 سيرفرات جت عن طريقك: <b>{st.referred || 0}</b></span>
        <span>🏆 اشتراكات مدفوعة منهم: <b>{st.rewarded || 0}</b></span>
        <span>📅 أيام كسبتها: <b>{st.earnedDays || 0}</b></span>
        {(st.pendingDays || 0) > 0 && <span>⏳ رصيد بانتظار التفعيل: <b>{st.pendingDays}</b> يوم</span>}
      </div>
    </AxCard>
  );
}
