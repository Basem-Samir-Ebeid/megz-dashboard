'use client';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// حزم إعداد جاهزة: تفعيل مجموعة خدمات بزرار واحد. الحزمة بتفعّل الخدمات المقفولة بس،
// ومش بتلمس أي خدمة شغالة بإعداداتها الحالية.
const STATUS = {
  on: ['✅ شغالة', 'green'],
  off: ['⬜ مقفولة', ''],
  locked: ['👑 للمشتركين', ''],
  disabled: ['⛔ معطّلة من المنصة', 'red'],
};
const RESULT = {
  applied: (r) => `✅ ${r.title}: اتفعّلت`,
  already: (r) => `⏭️ ${r.title}: كانت مفعّلة أصلًا`,
  locked: (r) => `👑 ${r.title}: للمشتركين فقط`,
  disabled: (r) => `⛔ ${r.title}: معطّلة مؤقتًا من إدارة المنصة`,
  failed: (r) => `❌ ${r.title}: فشلت — ${r.error || 'خطأ غير معروف'}`,
};

export default function PacksCard({ guildId }) {
  const [packs, setPacks] = useState(null);
  const [busy, setBusy] = useState('');
  const [results, setResults] = useState(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/guilds/${guildId}/packs`).then((x) => x.json()).catch(() => ({}));
    if (r.ok) setPacks(r.packs);
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  async function apply(pack) {
    setBusy(pack.key); setResults(null);
    const r = await fetch(`/api/guilds/${guildId}/packs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pack: pack.key }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy('');
    if (r.ok) { setResults({ title: pack.title, items: r.results }); load(); }
    else setResults({ title: pack.title, items: [{ title: pack.title, status: 'failed', error: r.error || 'حصلت مشكلة' }] });
  }

  if (!packs) return null;
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>📦 حزم إعداد جاهزة</h3>
      <p className="muted">زرار واحد بيجهّز سيرفرك بمجموعة خدمات متناسقة. الحزمة بتفعّل الخدمات المقفولة بس، ومش بتغيّر إعدادات أي خدمة شغالة عندك.</p>
      <div className="grid g3">
        {packs.map((p) => (
          <AxCard key={p.key} className="card" style={{ margin: 0 }}>
            <h4 style={{ margin: '0 0 6px' }}>{p.icon} {p.title}</h4>
            <p className="muted" style={{ fontSize: '.85rem', minHeight: 40 }}>{p.desc}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 }}>
              {p.services.map((sv) => (
                <div key={sv.key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.85rem' }}>
                  <span>{sv.icon} {sv.title}</span>
                  <span className={`badge ${STATUS[sv.status]?.[1] || ''}`}>{STATUS[sv.status]?.[0] || sv.status}</span>
                </div>
              ))}
            </div>
            <button type="button" className="btn primary" disabled={busy === p.key} onClick={() => apply(p)}>
              {busy === p.key ? 'بيتطبّق…' : 'تطبيق الحزمة'}
            </button>
          </AxCard>
        ))}
      </div>
      {results && (
        <div style={{ marginTop: 12 }}>
          <b>نتيجة «{results.title}»:</b>
          <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
            {results.items.map((r, i) => <li key={i} style={{ marginBottom: 3 }}>{(RESULT[r.status] || RESULT.failed)(r)}</li>)}
          </ul>
        </div>
      )}
    </AxCard>
  );
}
