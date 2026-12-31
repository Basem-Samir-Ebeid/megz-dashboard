'use client';
import { AxSelect } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// تحليلات السيرفر + درجة الصحة: بتتحدث لوحدها كل 30 ثانية من بيانات البوت الحية.
export default function AnalyticsPanel({ guilds }) {
  const [gid, setGid] = useState(guilds[0]?.id || '');
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!gid) return;
    const r = await fetch(`/api/guilds/${gid}/analytics?days=${days}`).then((x) => x.json()).catch(() => ({}));
    if (r.ok) { setData(r); setErr(''); } else setErr(r.error || 'معرفتش أجيب التحليلات');
  }, [gid, days]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 60000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  const maxMsgs = Math.max(1, ...(data?.daily || []).map((d) => d.messages));
  const h = data?.health;
  return (
    <div>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>📊 تحليلات السيرفر ودرجة الصحة</h2>
        <p className="muted">نشاط ونمو وتفاعل وإشراف من بيانات البوت الفعلية — بتتحدث تلقائيًا كل 30 ثانية.</p>
        {guilds.length ? (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <label>السيرفر:{' '}
              <AxSelect value={gid} onChange={(e) => setGid(e.target.value)}>
                {guilds.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </AxSelect>
            </label>
            <span>
              {[7, 14, 30].map((d) => (
                <button key={d} type="button" className="btn sm" onClick={() => setDays(d)}
                  style={days === d ? { outline: '2px solid currentColor' } : undefined}>{d} يوم</button>
              ))}
            </span>
          </div>
        ) : <p className="muted">سجّل دخولك بحساب ديسكورد عشان تشوف تحليلات سيرفرك.</p>}
        {err && <p>{err}</p>}
      </AxCard>

      {data && h && (
        <>
          <AxCard className="card" style={{ marginBottom: 16, textAlign: 'center' }}>
            <div style={{ fontSize: 56, fontWeight: 800 }}>{h.total}<span style={{ fontSize: 22 }}>/100</span></div>
            <div>درجة صحة «{data.guild.name}» — <b>{h.grade}</b> · {data.guild.member_count} عضو · آخر {data.days} يوم</div>
            <div style={{ height: 12, borderRadius: 6, background: 'rgba(127,127,127,.25)', margin: '12px auto', maxWidth: 520, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${h.total}%`, background: h.total >= 60 ? '#2ecc71' : h.total >= 40 ? '#f39c12' : '#e74c3c' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 10, textAlign: 'start' }}>
              {h.factors.map((f) => (
                <div key={f.key} style={{ border: '1px solid rgba(127,127,127,.3)', borderRadius: 10, padding: 10 }}>
                  <b>{f.label}</b> — {f.score}/{f.max}
                  <div className="muted" style={{ fontSize: 13 }}>{f.note}</div>
                </div>
              ))}
            </div>
            {!!h.tips.length && (
              <ul style={{ textAlign: 'start', marginTop: 12 }}>
                {h.tips.map((t) => <li key={t}>💡 {t}</li>)}
              </ul>
            )}
          </AxCard>

          <AxCard className="card" style={{ marginBottom: 16 }}>
            <h3 style={{ marginTop: 0 }}>💬 الرسائل يوميًا</h3>
            {data.daily.length ? (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 120 }}>
                {data.daily.map((d) => (
                  <div key={d.day} title={`${d.day}: ${d.messages} رسالة، +${d.joins} انضمام، -${d.leaves} مغادرة`}
                    style={{ flex: 1, minWidth: 6, height: `${Math.max(3, (d.messages / maxMsgs) * 100)}%`, background: '#7c5cff', borderRadius: 3 }} />
                ))}
              </div>
            ) : <p className="muted">لسه مفيش بيانات نشاط مسجلة في الفترة دي.</p>}
            <p className="muted">
              الإجمالي: {data.metrics.messages} رسالة · انضم {data.metrics.joins} · غادر {data.metrics.leaves} ·
              {' '}{data.metrics.voiceMinutes} دقيقة صوت · {data.metrics.activeMembers} عضو نشط ·
              {' '}{data.metrics.commandUses} استخدام أمر · {data.metrics.warnings} تحذير
              {data.xp.total ? ` · ${data.xp.total} XP اتوزعت على ${data.xp.users} عضو` : ''}
            </p>
          </AxCard>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
            <AxCard className="card">
              <h3 style={{ marginTop: 0 }}>⌨️ أكتر أوامر استخدامًا</h3>
              {data.topCommands.length
                ? <ol>{data.topCommands.map((c) => <li key={c.command}><code>/{c.command}</code> — {c.uses}</li>)}</ol>
                : <p className="muted">مفيش استخدام أوامر مسجل في الفترة دي.</p>}
            </AxCard>
            <AxCard className="card">
              <h3 style={{ marginTop: 0 }}>🔥 أنشط الرومات</h3>
              {data.topChannels.length
                ? <ol>{data.topChannels.map((c) => <li key={c.channel_id}><code>{c.channel_id}</code> — {c.messages} رسالة</li>)}</ol>
                : <p className="muted">مفيش بيانات رومات في الفترة دي.</p>}
            </AxCard>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>آخر تحديث: {new Date(data.generated_at).toLocaleTimeString('ar-EG')}</p>
        </>
      )}
    </div>
  );
}
