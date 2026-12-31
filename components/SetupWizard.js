'use client';
import { AxSelect } from './AstryxFields';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import FCard from './FCard';
import { ask } from './Dialog';

function Pick({ label, hint, value, onChange, items, createLabel, current }) {
  // value: { mode: 'skip' | 'existing' | 'create', id }
  const sel = value.mode === 'create' ? '__create' : value.mode === 'existing' ? value.id : '';
  return (
    <div className="field">
      <label className="lbl">{label}{current && <span className="badge green" style={{ marginInlineStart: 8 }}>متظبط حاليًا</span>}</label>
      <AxSelect value={sel} onChange={(e) => { const v = e.target.value; onChange(v === '' ? { mode: 'skip' } : v === '__create' ? { mode: 'create' } : { mode: 'existing', id: v }); }}>
        <option value="">— تخطي —</option>
        {createLabel && <option value="__create">➕ {createLabel}</option>}
        {items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </AxSelect>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export default function SetupWizard({ guildId, text, cats, roles, current }) {
  const router = useRouter();
  const init = (id) => (id ? { mode: 'existing', id } : { mode: 'skip' });
  const [welcome, setWelcome] = useState(init(current.welcome));
  const [logs, setLogs] = useState(init(current.logs));
  const [autorole, setAutorole] = useState(current.autorole || '');
  const [cat, setCat] = useState(init(current.category));
  const [support, setSupport] = useState(current.supportRole || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function apply() {
    if (!(await ask('هيطبّق الاختيارات دي على السيرفر. الرومات اللي اخترت «إنشاء» ليها هتتعمل (أو يتستخدم اللي بنفس الاسم لو موجود). الخطوات المتخطّية مش هتتغيّر. متأكد؟'))) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/setup-wizard`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ welcome, logs, autorole: autorole || null, ticket_category: cat, ticket_role: support || null }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setMsg({ ok: true, t: `تم ✅ اتحفظ: ${j.done.length} خدمة${j.created.length ? ` · اتعمل: ${j.created.join('، ')}` : ''}${j.reused.length ? ` · اتستخدم الموجود: ${j.reused.join('، ')}` : ''}` }); router.refresh(); }
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  return (
    <>
      <div className="fstack">
        <FCard icon="👋" title="1. الترحيب" sub="الروم اللي هيتبعت فيه ترحيب الأعضاء الجداد." body="is-grid">
          <Pick label="روم الترحيب" value={welcome} onChange={setWelcome} items={text} createLabel="إنشاء روم #الترحيب" current={!!current.welcome} hint="رسالة الترحيب نفسها بتعدّلها من خدمة «الترحيب والمغادرة»." />
        </FCard>
        <FCard icon="📜" title="2. السجلات" sub="روم بيسجّل فيه البوت أحداث السيرفر والإشراف." body="is-grid">
          <Pick label="روم السجلات" value={logs} onChange={setLogs} items={text} createLabel="إنشاء روم #سجلات-البوت (خاص بالإدارة)" current={!!current.logs} hint="لو اخترت «إنشاء»، الروم بيتعمل مخفي عن الأعضاء العاديين." />
        </FCard>
        <FCard icon="🏷️" title="3. الرتبة التلقائية" sub="رتبة بتتدّي لكل عضو جديد أول ما يدخل." body="is-grid">
          <div className="field">
            <label className="lbl">الرتبة{current.autorole && <span className="badge green" style={{ marginInlineStart: 8 }}>متظبطة حاليًا</span>}</label>
            <AxSelect value={autorole} onChange={(e) => setAutorole(e.target.value)}>
              <option value="">— تخطي —</option>
              {roles.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </AxSelect>
            <div className="hint">لازم تكون أقل من رتبة البوت في ترتيب الرتب.</div>
          </div>
        </FCard>
        <FCard icon="🎫" title="4. التذاكر" sub="كاتيجوري لقنوات التذاكر ورتبة فريق الدعم." body="is-grid">
          <Pick label="كاتيجوري التذاكر" value={cat} onChange={setCat} items={cats} createLabel="إنشاء كاتيجوري «التذاكر»" current={!!current.category} />
          <div className="field">
            <label className="lbl">رتبة الدعم{current.supportRole && <span className="badge green" style={{ marginInlineStart: 8 }}>متظبطة حاليًا</span>}</label>
            <AxSelect value={support} onChange={(e) => setSupport(e.target.value)}>
              <option value="">— تخطي —</option>
              {roles.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </AxSelect>
            <div className="hint">لوحة التذاكر نفسها بتبعتها من خدمة «التذاكر».</div>
          </div>
        </FCard>
      </div>
      <div className="savebar">
        <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'اختار اللي عايزه واضغط تطبيق.'}</span>
        <button className="btn primary" onClick={apply} disabled={busy}>{busy ? 'بيطبّق…' : 'تطبيق الإعداد'}</button>
      </div>
    </>
  );
}
