'use client';
import { AxNumberInput, AxSelect, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useState } from 'react';

export default function CreateRoomsForm({ guildId, categories }) {
  const [type, setType] = useState(0);
  const [mode, setMode] = useState('named');
  const [name, setName] = useState('');
  const [count, setCount] = useState(5);
  const [parentId, setParentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [result, setResult] = useState(null);

  async function submit() {
    setMsg(null); setResult(null);
    if (mode === 'named' && !name.trim()) { setMsg({ ok: false, t: 'اكتب اسم الروم' }); return; }
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 50) { setMsg({ ok: false, t: 'العدد لازم يكون من 1 لـ 50' }); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/guilds/${guildId}/create-channels`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, mode, name: name.trim(), count: n, parent_id: parentId || null }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setResult(j);
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  const created = result?.results?.filter((x) => x.ok) || [];
  const failed = result?.results?.filter((x) => !x.ok) || [];

  return (
    <>
      <AxCard className="card">
        <h2>➕ إنشاء الرومات</h2>
        <p className="muted" style={{ marginBottom: 14, fontSize: '.9rem' }}>
          اختار نوع الرومات وعددها وطريقة تسميتها، والبوت هيعملهم كلهم مرة واحدة (حد أقصى 50 روم في المرة).
        </p>

        <div className="field">
          <label className="lbl">نوع الروم</label>
          <div className="chips">
            <button type="button" className={`chip ${type === 0 ? 'on' : ''}`} onClick={() => setType(0)}>💬 نصية</button>
            <button type="button" className={`chip ${type === 2 ? 'on' : ''}`} onClick={() => setType(2)}>🔊 صوتية</button>
          </div>
        </div>

        <div className="field">
          <label className="lbl">طريقة التسمية</label>
          <div className="chips">
            <button type="button" className={`chip ${mode === 'named' ? 'on' : ''}`} onClick={() => setMode('named')}>اسم أساسي + ترقيم</button>
            <button type="button" className={`chip ${mode === 'random' ? 'on' : ''}`} onClick={() => setMode('random')}>أسماء عشوائية بالإنجليزية</button>
          </div>
        </div>

        <div className="grid g2">
          <div className="field">
            <label className="lbl">اسم الروم</label>
            <AxTextInput type="text" value={name} maxLength={100} disabled={mode === 'random'}
              placeholder="مثال: شات" onChange={(e) => setName(e.target.value)} />
            <div className="hint">
              {mode === 'random'
                ? 'في الوضع ده الاسم الأساسي مش مطلوب — كل روم هياخد اسم إنجليزي عشوائي زي crimson-river.'
                : 'لو العدد أكبر من 1، الرومات هتتسمى: الاسم-1، الاسم-2، وهكذا.'}
            </div>
          </div>
          <div className="field">
            <label className="lbl">العدد</label>
            <AxNumberInput type="number" min={1} max={50} value={count} onChange={(e) => setCount(e.target.value)} />
            <div className="hint">من 1 لـ 50 روم في المرة الواحدة.</div>
          </div>
        </div>

        <div className="field">
          <label className="lbl">الكاتيجوري (اختياري)</label>
          <AxSelect value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">بدون كاتيجوري</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </AxSelect>
        </div>
      </AxCard>

      <div className="savebar">
        <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'الإنشاء بيتم بالبوت، فمحتاج صلاحية إدارة القنوات (Manage Channels).'}</span>
        <button className="btn primary" onClick={submit} disabled={busy}>{busy ? 'جاري الإنشاء…' : '➕ إنشاء الرومات'}</button>
      </div>

      {result && (
        <AxCard className="card" style={{ marginTop: 16 }}>
          <h2>نتيجة الإنشاء</h2>
          <p style={{ marginBottom: 10 }}>
            تم إنشاء <b>{result.created}</b> من <b>{result.results.length}</b> روم
            {!!result.failed && <> — وفشل <b>{result.failed}</b></>}
          </p>
          {!!created.length && (
            <>
              <div className="muted" style={{ fontSize: '.85rem', marginBottom: 6 }}>الرومات اللي اتعملت:</div>
              <div style={{ marginBottom: failed.length ? 12 : 0 }}>
                {created.map((x, i) => (
                  <div key={i} style={{ padding: '4px 0' }}>
                    {type === 2 ? '🔊' : '#'} {x.name} <span className="badge green">تم</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {!!failed.length && (
            <>
              <div className="muted" style={{ fontSize: '.85rem', marginBottom: 6 }}>اللي فشل إنشاؤها:</div>
              <div>
                {failed.map((x, i) => (
                  <div key={i} style={{ padding: '4px 0' }}>
                    {type === 2 ? '🔊' : '#'} {x.name} <span className="badge red">فشل</span>{' '}
                    <span className="muted" style={{ fontSize: '.85rem' }}>{x.error}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </AxCard>
      )}
    </>
  );
}
