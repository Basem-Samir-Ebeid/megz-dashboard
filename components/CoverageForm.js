'use client';
import { useState } from 'react';

export default function CoverageForm({ guildId, services, channels, bindValues: bindValuesProp, bindTargets }) {
  const labelOf = Object.fromEntries(services);
  const [extra, setExtra] = useState({}); // خدمات اتفعّلت من الصفحة دي في الجلسة دي
  const [picks, setPicks] = useState(() => Object.fromEntries(
    channels.filter((c) => !c.isCategory && !c.services.length && c.suggestion).map((c) => [c.id, [...c.suggestion.services]])));
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  // ===== الخدمة المستقلة: روابط اتعملت من الصفحة دي في الجلسة دي + قيم الخدمات القابلة للربط =====
  const [bound, setBound] = useState({}); // channelId -> [{service, serviceLabel, field}]
  const [bindValues, setBindValues] = useState(bindValuesProp || {});
  const [bindBusy, setBindBusy] = useState('');
  const [bindMsg, setBindMsg] = useState(null); // {cid, ok, t}
  // اختيار الخدمة المستقلة من صف الروم نفسه — الافتراضي هو الاقتراح حسب الاسم لو موجود
  const [bindPick, setBindPick] = useState(() => Object.fromEntries(
    channels.filter((c) => c.bindingSuggestion).map((c) => [c.id, c.bindingSuggestion.target])));

  const eff = (c) => extra[c.id] || c.services;
  const gateRows = channels.filter((c) => !c.isCategory);
  const covered = gateRows.filter((c) => eff(c).length);
  const uncovered = gateRows.filter((c) => !eff(c).length);
  const catRows = channels.filter((c) => c.isCategory);

  const effBindings = (c) => [...(c.bindings || []), ...(bound[c.id] || [])];
  const withBind = channels.filter((c) => effBindings(c).length);
  // أهداف الربط المناسبة لنوع الروم دي (حقول رومات للرومات، وحقول كاتيجوري للكاتيجوريات)
  const targetsFor = (c) => Object.entries(bindTargets || {}).filter(([, t]) => (t.kinds || []).includes(c.type));
  const pickOf = (c) => bindPick[c.id] || '';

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

  // ربط روم بخدمتها المستقلة (الهدف المختار من قايمة صف الروم نفسه): بيحفظ من
  // نفس مسار حفظ إعدادات الخدمة نفسه (قيم الخدمة الحالية كاملة + تعديل حقل
  // الروم بس)، فكل فحوصات الحفظ بتتطبق.
  async function bind(c) {
    const t = (bindTargets || {})[pickOf(c)];
    if (!t || t.mode !== 'bind') return;
    const base = bindValues[t.service];
    if (!base) { setBindMsg({ cid: c.id, ok: false, t: 'معرفتش أحمّل إعدادات الخدمة — افتح صفحة الخدمة واربط الروم من هناك.' }); return; }
    setBindBusy(c.id); setBindMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/config/${t.service}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: { ...base, [t.field]: c.id } }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        // تحديث نسخة القيم المحلية عشان أي ربط تاني لنفس الخدمة يبني على الحالة الجديدة
        setBindValues((p) => ({ ...p, [t.service]: { ...(p[t.service] || {}), [t.field]: c.id } }));
        setBound((p) => {
          const next = { ...p };
          // الحقل الواحد بياخد روم واحدة: أي ربط جلسة قديم لنفس الحقل بيتلغي من الروم التانية
          for (const [cid, arr] of Object.entries(next)) {
            const kept = (arr || []).filter((b) => !(b.service === t.service && b.field === t.fieldLabel));
            if (kept.length) next[cid] = kept; else delete next[cid];
          }
          next[c.id] = [...(next[c.id] || []), { service: t.service, serviceLabel: t.serviceLabel, field: t.fieldLabel }];
          return next;
        });
        setBindMsg({ cid: c.id, ok: true, t: 'اتربطت ✅ — بيتطبق خلال 30 ثانية.' });
      } else setBindMsg({ cid: c.id, ok: false, t: j.error || 'حصل خطأ' });
    } catch { setBindMsg({ cid: c.id, ok: false, t: 'مشكلة في الاتصال' }); }
    setBindBusy('');
  }

  // أدوات الربط اللي بتظهر في صف أي روم ملهاش خدمة مستقلة: قايمة بكل الخدمات
  // المستقلة المناسبة لنوع الروم (الاقتراح حسب الاسم متعلّم ومختار افتراضيًا)
  // + زر «ربط» للأهداف أحادية الحقل، أو «افتح الخدمة» للأهداف المعقّدة.
  const bindControl = (c) => {
    const opts = targetsFor(c);
    if (!opts.length) return null;
    const pick = pickOf(c);
    const t = pick ? (bindTargets || {})[pick] : null;
    return (
      <div style={{ marginTop: 8 }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <select value={pick} onChange={(e) => { setBindPick((p) => ({ ...p, [c.id]: e.target.value })); setBindMsg(null); }} style={{ width: 'auto', minWidth: 180 }}>
            <option value="">— اختار خدمة —</option>
            {opts.map(([key, tt]) => (
              <option key={key} value={key}>{tt.label}{c.bindingSuggestion?.target === key ? ' · مقترحة حسب الاسم' : ''}</option>
            ))}
          </select>
          {t?.mode === 'link' ? (
            <a className="btn sm" href={`/dashboard/${guildId}/s/${t.service}`}>افتح الخدمة</a>
          ) : (
            <button className="btn sm primary" disabled={!t || bindBusy === c.id} onClick={() => bind(c)}>
              {bindBusy === c.id ? 'بيربط…' : 'ربط'}
            </button>
          )}
        </div>
        {t?.mode === 'link' && (
          <div className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>الخدمة دي إعداداتها أكتر من روم واحدة (لوحات/جداول)، فالربط بيتم من صفحتها.</div>
        )}
        {bindMsg?.cid === c.id && (
          <div className={bindMsg.ok ? 'msg ok' : 'msg err'} style={{ marginTop: 6 }}>{bindMsg.t}</div>
        )}
      </div>
    );
  };

  // خلية «خدمتها المستقلة»: الشارات لو مربوطة، أو شارة حمرا + أدوات الربط لو لأ
  const bindCell = (c) => (effBindings(c).length ? bindChips(c) : (
    <><span className="badge red">ملهاش خدمة مستقلة</span>{bindControl(c)}</>
  ));

  const bindChips = (c) => {
    const bs = effBindings(c);
    if (!bs.length) return <span className="badge red">ملهاش خدمة مستقلة</span>;
    return bs.map((b, i) => (
      <span key={i} className="badge" style={{ marginInlineEnd: 4 }} title={b.field || ''}>
        {b.serviceLabel}{b.field ? <span className="muted"> · {b.field}</span> : ''}
      </span>
    ));
  };

  let lastCat = null;
  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>🔍 فحص الرومات</h2>
        <p className="muted" style={{ marginBottom: 12, fontSize: '.9rem' }}>
          الصفحة دي بتفحص كل رومات السيرفر وتبيّن حاجتين مختلفتين: «خدمات مفعّلة فيها» وهي خدمات البوابة اللي بتشتغل جوه الروم (موسيقى، اقتصاد، مستويات...)،
          و«خدمتها المستقلة» وهي إن الروم دي مربوطة بخدمة بعينها من إعداداتها (زي روم الترحيب لخدمة الترحيب وروم المغادرة لخدمة المغادرة).
          الروم اللي من غير أي خدمة بنقترح لها خدمات حسب اسمها — راجع الاقتراح وعدّله وفعّله لو مناسب.
          والروم اللي ملهاش خدمة مستقلة تقدر تربطها من صفها على طول: اختار الخدمة من القايمة اللي قدامها ودوس «ربط».
        </p>
        <div className="grid g3">
          <div className="card stat"><div className="label">📡 إجمالي الرومات</div><div className="value">{channels.length}</div><div className="sub">نصية وإعلانات وصوتية وكاتيجوريات</div></div>
          <div className="card stat"><div className="label">🟢 شغالة</div><div className="value">{covered.length}</div><div className="sub">مربوطة بخدمة واحدة على الأقل</div></div>
          <div className="card stat"><div className="label">🔴 بدون خدمات</div><div className="value">{uncovered.length}</div><div className="sub">البوت مش بيقدم فيها أي خدمة</div></div>
        </div>
        <div className="grid g2" style={{ marginTop: 12 }}>
          <div className="card stat"><div className="label">🏷️ ليها خدمة مستقلة</div><div className="value">{withBind.length}</div><div className="sub">الروم مربوطة بخدمة بعينها (ترحيب، مغادرة، سجلات...)</div></div>
          <div className="card stat"><div className="label">⚪ ملهاش خدمة مستقلة</div><div className="value">{channels.length - withBind.length}</div><div className="sub">مش مربوطة بأي خدمة بعينها من إعداداتها</div></div>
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
              <div style={{ marginTop: 8, fontSize: '.85rem' }}><span className="muted">خدمتها المستقلة: </span>{bindCell(c)}</div>
              {c.type === 2 && <div className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>الأوامر هنا بتتكتب في شات الروم الصوتية دي.</div>}
              {c.suggestion?.general && <div className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>معرفناش نحدد نوع الروم من اسمها، فاقترحنا كل الخدمات — شيل اللي مش مناسب.</div>}
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2>🟢 رومات شغالة</h2>
        <div className="table-wrap">
          <table className="matrix">
            <thead><tr><th>الروم</th><th>خدمات مفعّلة فيها</th><th>خدمتها المستقلة</th><th>الحالة</th></tr></thead>
            <tbody>
              {covered.map((c) => {
                const head = c.category !== lastCat ? (lastCat = c.category, true) : false;
                return [
                  head && <tr key={`cat-${c.category}`} className="cat"><td colSpan={4}>{c.category || 'بدون كاتيجوري'}</td></tr>,
                  <tr key={c.id}>
                    <td>{c.type === 2 ? '🔊' : '#'} {c.name}</td>
                    <td>{eff(c).map((k) => <span key={k} className="badge" style={{ marginInlineEnd: 4 }}>{labelOf[k] || k}</span>)}</td>
                    <td>{bindCell(c)}</td>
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

      {!!catRows.length && (
        <div className="card">
          <h2>📂 الكاتيجوريات</h2>
          <p className="muted" style={{ marginBottom: 8, fontSize: '.9rem' }}>الكاتيجوريات ملهاش خدمات بوابة، لكن ممكن تكون مربوطة بخدمة مستقلة (زي كاتيجوري التذاكر).</p>
          <div className="table-wrap">
            <table className="matrix">
              <thead><tr><th>الكاتيجوري</th><th>خدمتها المستقلة</th></tr></thead>
              <tbody>
                {catRows.map((c) => (
                  <tr key={c.id}>
                    <td>📂 {c.name}</td>
                    <td>{bindCell(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="savebar">
        <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'التفعيل من هنا بيضيف قاعدة للروم دي بس، ومش بيغيّر إعدادات أي روم تانية.'}</span>
        <button className="btn primary" disabled={!!busy || !uncovered.length} onClick={() => apply(uncovered)}>
          {busy === 'all' ? 'بيفعّل…' : 'تطبيق كل الاقتراحات'}
        </button>
      </div>
    </>
  );
}
