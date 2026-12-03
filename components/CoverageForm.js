'use client';
import { useState } from 'react';

export default function CoverageForm({ guildId, services, channels }) {
  const labelOf = Object.fromEntries(services);
  const [extra, setExtra] = useState({}); // خدمات اتفعّلت من الصفحة دي في الجلسة دي
  const [picks, setPicks] = useState(() => Object.fromEntries(
    channels.filter((c) => !c.services.length && c.suggestion).map((c) => [c.id, [...c.suggestion.services]])));
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);

  const eff = (c) => extra[c.id] || c.services;
  const covered = channels.filter((c) => eff(c).length);
  const uncovered = channels.filter((c) => !eff(c).length);

  const togglePick = (cid, k) => setPicks((p) => {
    const cur = new Set(p[cid] || []);
    cur.has(k) ? cur.delete(k) : cur.add(k);
    return { ...p, [cid]: [...cur] };
  });

  async function apply(list) {
    const rules = {};
    for (const c of list) { const pk = picks[c.id] || []; if (pk.length) rules[c.id] = pk; }
    if (!Object.keys(rules).length) { setMsg({ ok: false, t: 'اختار خدمة واحدة على الأقل لكل روم.' }); return; }
    setBusy(list.length === 1 ? list[0].id : 'all'); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/channels`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ merge: true, rules }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setExtra((p) => ({ ...p, ...rules }));
        setMsg({ ok: true, t: 'تم الحفظ ✅ — بيتطبق خلال 30 ثانية.' });
      } else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy('');
  }

  let lastCat = null;
  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>🔍 فحص الرومات</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: '.9rem' }}>
          الصفحة دي بتفحص كل رومات السيرفر وتبيّن كل روم مربوطة بأنهي خدمات وشغالة ولا لأ.
          الروم اللي من غير أي خدمة بنقترح لها خدمات حسب اسمها — راجع الاقتراح وعدّله وفعّله لو مناسب.
        </p>
        <div className="grid g3">
          <div className="card stat"><div className="label">📡 إجمالي الرومات</div><div className="value">{channels.length}</div><div className="sub">نصية وإعلانات وصوتية</div></div>
          <div className="card stat"><div className="label">🟢 شغالة</div><div className="value">{covered.length}</div><div className="sub">مربوطة بخدمة واحدة على الأقل</div></div>
          <div className="card stat"><div className="label">🔴 بدون خدمات</div><div className="value">{uncovered.length}</div><div className="sub">البوت مش بيقدم فيها أي خدمة</div></div>
        </div>
        <p className="muted" style={{ marginTop: 12, fontSize: '.85rem' }}>
          🔊 الرومات الصوتية بتظهر هنا كمان: تفعيل خدمة في روم صوتية بيتحكم في الأوامر اللي الأعضاء بيكتبوها في شات الروم الصوتية نفسها.
        </p>
      </div>

      {!!uncovered.length && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>🔴 رومات بدون خدمات</h2>
          <p className="muted" style={{ marginBottom: 8, fontSize: '.9rem' }}>دوس على الخدمات عشان تعدّل الاقتراح، وبعدين فعّله.</p>
          {uncovered.map((c) => (
            <div key={c.id} style={{ borderTop: '1px solid var(--border)', padding: '12px 0' }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span>
                  <b>{c.type === 2 ? '🔊' : '#'} {c.name}</b>{' '}
                  <span className="badge red">بدون خدمات</span>{' '}
                  {c.suggestion?.general && <span className="badge">اقتراح عام</span>}
                  {!!c.category && <span className="muted" style={{ fontSize: '.8rem' }}> · {c.category}</span>}
                </span>
                <button className="btn sm primary" disabled={busy === c.id || !(picks[c.id] || []).length} onClick={() => apply([c])}>
                  {busy === c.id ? 'بيفعّل…' : 'تفعيل الاقتراح'}
                </button>
              </div>
              <div className="chips" style={{ marginTop: 8 }}>
                {services.map(([k, l]) => (
                  <button key={k} type="button" className={`chip ${(picks[c.id] || []).includes(k) ? 'on' : ''}`} onClick={() => togglePick(c.id, k)}>{l}</button>
                ))}
              </div>
              {c.type === 2 && <div className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>الأوامر هنا بتتكتب في شات الروم الصوتية دي.</div>}
              {c.suggestion?.general && <div className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>معرفناش نحدد نوع الروم من اسمها، فاقترحنا كل الخدمات — شيل اللي مش مناسب.</div>}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>🟢 رومات شغالة</h2>
        <div className="table-wrap">
          <table className="matrix">
            <thead><tr><th>الروم</th><th>الخدمات</th><th>الحالة</th></tr></thead>
            <tbody>
              {covered.map((c) => {
                const head = c.category !== lastCat ? (lastCat = c.category, true) : false;
                return [
                  head && <tr key={`cat-${c.category}`} className="cat"><td colSpan={3}>{c.category || 'بدون كاتيجوري'}</td></tr>,
                  <tr key={c.id}>
                    <td>{c.type === 2 ? '🔊' : '#'} {c.name}</td>
                    <td>{eff(c).map((k) => <span key={k} className="badge" style={{ marginInlineEnd: 4 }}>{labelOf[k] || k}</span>)}</td>
                    <td><span className="badge green">شغالة</span></td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>
        {!covered.length && <div className="empty">مفيش رومات شغالة لسه.</div>}
        {!channels.length && <div className="empty">مفيش رومات.</div>}
      </div>

      <div className="savebar">
        <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'التفعيل من هنا بيضيف قاعدة للروم دي بس، ومش بيغيّر إعدادات أي روم تانية.'}</span>
        <button className="btn primary" disabled={!!busy || !uncovered.length} onClick={() => apply(uncovered)}>
          {busy === 'all' ? 'بيفعّل…' : 'تطبيق كل الاقتراحات'}
        </button>
      </div>
    </>
  );
}
