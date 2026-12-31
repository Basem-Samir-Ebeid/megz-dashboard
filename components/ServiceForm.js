'use client';
import { AxNumberInput, AxSelect, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { Switch as AxSwitch } from '@astryxdesign/core/Switch';
import AdhanField from './AdhanField';
import { useState } from 'react';
import MessageEditor from './MessageEditor';
import ImageUrlInput from './ImageUrlInput';
import WelcomePreview from './WelcomePreview';
import TemplatePicker from './TemplatePicker';
import FCard from './FCard';

const pick = (ctx, type) => ({ channel: ctx.text, voice: ctx.voice, category: ctx.categories, role: ctx.roles })[type] || [];
const blank = (f) => f.def ?? ({ bool: false, number: f.min ?? 0, roles: [], channels: [], vchannels: [], list: [], message: { content: '', embeds: [] }, color: '#7c5cff', image: '', hidden: '' }[f.type] ?? '');

function Hint({ f }) { return f.hint ? <div className="hint">{f.hint}</div> : null; }

function ChipsPicker({ f, value, onChange, items }) {
  const cur = new Set(value || []);
  const toggle = (id) => { const n = new Set(cur); n.has(id) ? n.delete(id) : n.add(id); onChange([...n]); };
  return (
    <div className="field"><label className="lbl">{f.label}</label>
      <div className="chips">
        {items.map((r) => (
          <label key={r.id} className={`chip ${cur.has(r.id) ? 'on' : ''}`}>
            <input type="checkbox" checked={cur.has(r.id)} onChange={() => toggle(r.id)} />{cur.has(r.id) ? "✓ " : ""}{r.name}
          </label>
        ))}
        {!items.length && <span className="muted" style={{ fontSize: '.85rem' }}>مفيش عناصر متاحة.</span>}
      </div><Hint f={f} /></div>
  );
}

function ImagePicker({ f, value, onChange }) {
  const [err, setErr] = useState('');
  function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) { setErr('الصورة أكبر من 1MB'); return; }
    setErr('');
    const r = new FileReader();
    r.onload = () => onChange(String(r.result));
    r.readAsDataURL(file);
  }
  return (
    <div className="field"><label className="lbl">{f.label}</label>
      {value && <img src={value} alt="" className="img-prev" />}
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 4 }}>
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={onFile} />
        {value && <button className="btn sm ghost" onClick={() => onChange('')}>إزالة</button>}
      </div>
      {err && <div className="msg err">{err}</div>}</div>
  );
}

function LogEvents({ f, value, onChange, ctx }) {
  const v = value || {};
  const [bulk, setBulk] = useState('');
  const get = (k) => ({ on: true, channel: null, color: '#8b43f9', ...(v[k] || {}) });
  const set = (k, patch) => onChange({ ...v, [k]: { ...get(k), ...patch } });
  const all = (patch) => { const n = { ...v }; for (const [, evs] of f.groups) for (const [k] of evs) n[k] = { ...get(k), ...patch }; onChange(n); };
  return (
    <div className="field">
      <label className="lbl">{f.label}</label>
      <AxCard className="card" style={{ marginBottom: 12 }}>
        <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
          <b>تطبيق روم على كل الأحداث:</b>
          <AxSelect value={bulk} onChange={(e) => setBulk(e.target.value)} style={{ width: 'auto', minWidth: 160 }}>
            <option value="">اختار روم…</option>
            {ctx.text.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </AxSelect>
          <button className="btn sm primary" disabled={!bulk} onClick={() => all({ channel: bulk })}>تطبيق على الكل</button>
          <button className="btn sm" onClick={() => all({ on: true })}>تفعيل الكل</button>
          <button className="btn sm ghost" onClick={() => all({ on: false })}>إيقاف الكل</button>
        </div>
      </AxCard>
      {f.groups.map(([title, evs]) => (
        <div key={title}>
          <h3 className="sec">{title}</h3>
          <div className="grid g3">
            {evs.map(([k, l]) => {
              const e = get(k);
              return (
                <AxCard key={k} className="card log-ev">
                  <div className="row" style={{ padding: 0 }}><b>{l}</b>
                    <label className="switch"><input type="checkbox" checked={e.on} onChange={(ev) => set(k, { on: ev.target.checked })} /><span /></label></div>
                  <AxSelect value={e.channel || ''} onChange={(ev) => set(k, { channel: ev.target.value || null })}>
                    <option value="">الروم الافتراضي</option>
                    {ctx.text.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </AxSelect>
                  <input type="color" value={e.color} onChange={(ev) => set(k, { color: ev.target.value })} title="لون الأمبد" />
                </AxCard>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}


// تجميع الحقول في كروت حسب النوع (شكل فقط، من غير تغيير في البيانات)
const KIND = { channel: 'target', voice: 'target', category: 'target', role: 'target', roles: 'target', channels: 'target', vchannels: 'target',
  imageurl: 'image', image: 'image', color: 'image', welcomepreview: 'image', template: 'image', message: 'message', list: 'list', logevents: 'bare', hidden: 'hidden' };
const META = { target: ['📍', 'الروم والرتب'], image: ['🖼️', 'الصورة والألوان'], other: ['⚙️', 'الإعدادات'], list: ['🗂️', ''], message: ['✉️', ''] };
function groupFields(fields) {
  const out = [];
  for (const f of fields) {
    let k = KIND[f.type] || 'other';
    if (k === 'other' && /^(\w+_)?image_/.test(f.key)) k = 'image';
    if (k === 'hidden') continue;
    const last = out[out.length - 1];
    if (last && last.kind === k && k !== 'message' && k !== 'list' && k !== 'bare') { last.fields.push(f); continue; }
    const m = META[k] || [];
    out.push({ kind: k, fields: [f], icon: m[0], title: k === "message" || k === "list" ? f.label : m[1], sub: k === 'message' ? f.hint : null });
  }
  return out;
}

function optLabel(sub, val) { return sub?.type === 'select' ? (sub.options.find(([k]) => k === val)?.[1] ?? val) : val; }


const suggestName = (f, ctx) => {
  if (f.suggest) return f.suggest;
  const base = String(f.label || '').replace(/\(.*?\)/g, '').replace(/^\s*(روم|قناة|كاتيجوري|الروم)\s+/, '').trim() || ctx.serviceTitle || 'room';
  return f.type === 'channel' ? base.replace(/\s+/g, '-') : base;
};
function CreateChannel({ f, ctx, onChange }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function go() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${ctx.guildId}/channel-create`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ service: ctx.service, kind: f.type, name }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg({ ok: false, t: j.error || 'حصل خطأ' });
      else {
        ctx.addChannel?.(f.type, { id: j.id, name: f.type === 'channel' ? `# ${j.name}` : f.type === 'voice' ? `🔊 ${j.name}` : j.name });
        onChange(j.id);
        setMsg({ ok: true, t: j.reused ? `فيه روم بنفس الاسم (${j.name}) واتختار بدل ما نعمل نسخة. لا تنسى «حفظ التغييرات».` : `اتعمل الروم «${j.name}» واتختار. لا تنسى «حفظ التغييرات».` });
        setOpen(false);
      }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  return (
    <div style={{ marginTop: 6 }}>
      {!open && <button type="button" className="btn sm ghost" onClick={() => { setName(suggestName(f, ctx)); setOpen(true); setMsg(null); }}>➕ إنشاء الروم لو مش موجود</button>}
      {open && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <AxTextInput type="text" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} style={{ flex: '1 1 180px' }} aria-label="اسم الروم" />
          <button type="button" className="btn sm primary" disabled={busy || !name.trim()} onClick={go}>{busy ? 'بينشئ…' : 'موافق'}</button>
          <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setOpen(false)}>إلغاء</button>
        </div>
      )}
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 6 }}>{msg.t}</div>}
    </div>
  );
}

function Field({ f, value, onChange, ctx, all, onItemAction }) {
  switch (f.type) {
    case 'hidden': return null;
    case 'template': return <TemplatePicker f={f} value={value} onChange={onChange} unlocked={ctx.unlocked || []} />;
    case 'welcomepreview': return <WelcomePreview all={all} guildName={ctx.guildName} prefix={f.prefix} kind={f.kind} />;
    case 'message': return <MessageEditor f={f} value={value} onChange={onChange} guildName={ctx.guildName} guildId={ctx.guildId} />;
    case 'bool':
      return (
        <div className="row">
          <div><b>{f.label}</b><Hint f={f} /></div>
          <AxSwitch label={f.label} isLabelHidden value={!!value} onChange={(checked) => onChange(checked)} />
        </div>
      );
    case 'channel': case 'voice': case 'category': case 'role':
      return (
        <div className="field">
          <label className="lbl">{f.label}</label>
          <AxSelect value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
            <option value="">— مش مفعّل —</option>
            {pick(ctx, f.type).map((o) => { const lock = f.safe && (o.risky || o.high) && o.id !== value; return <option key={o.id} value={o.id} disabled={lock}>{lock ? `⛔ ${o.name} (${o.risky ? 'صلاحيات إدارية' : 'أعلى من رتبة البوت'})` : o.name}</option>; })}
          </AxSelect>
          <Hint f={f} />
          {f.type !== 'role' && ctx.guildId && ctx.addChannel && <CreateChannel f={f} ctx={ctx} onChange={onChange} />}
        </div>
      );
    case 'select':
      return (
        <div className="field"><label className="lbl">{f.label}</label>
          <AxSelect value={value ?? f.def} onChange={(e) => onChange(e.target.value)}>
            {f.options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </AxSelect></div>
      );
    case 'number':
      return (
        <div className="field"><label className="lbl">{f.label}</label>
          <AxNumberInput type="number" min={f.min} max={f.max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} /><Hint f={f} /></div>
      );
    case 'time':
      return (
        <div className="field"><label className="lbl">{f.label}</label>
          <input type="time" value={value || f.def || ''} onChange={(e) => onChange(e.target.value)} /><Hint f={f} /></div>
      );
    case 'color':
      return (
        <div className="field"><label className="lbl">{f.label}</label>
          <input type="color" value={value || '#7c5cff'} onChange={(e) => onChange(e.target.value)} /></div>
      );
    case 'textarea':
      return (
        <div className="field"><label className="lbl">{f.label}</label>
          <AxTextArea maxLength={f.max} value={value || ''} onChange={(e) => onChange(e.target.value)} /><Hint f={f} /></div>
      );
    case 'roles': return <ChipsPicker f={f} value={value} onChange={onChange} items={ctx.roles} />;
    case 'channels': return <ChipsPicker f={f} value={value} onChange={onChange} items={ctx.text} />;
    case 'vchannels': return <ChipsPicker f={f} value={value} onChange={onChange} items={ctx.voice} />;
    case 'logevents': return <LogEvents f={f} value={value} onChange={onChange} ctx={ctx} />;
    case 'adhan': return <AdhanField guildId={ctx.guildId} f={f} value={value} onChange={onChange} />;
    case 'imageurl': return <ImageUrlInput guildId={ctx.guildId} label={f.label} hint={f.hint} value={value} onChange={onChange} />;
    case 'image': return <ImagePicker f={f} value={value} onChange={onChange} />;
    case 'list': {
      const items = value || [];
      const set = (i, k) => (v) => onChange(items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
      const titleSub = f.item.find((s) => s.key === f.itemTitle);
      return (
        <div className="field">
          <label className="lbl">{f.label} <span className="muted">({items.length}/{f.max || 20})</span></label>
          {items.map((it, i) => (
            <details key={i} className="item" open={items.length <= 2}>
              <summary>{optLabel(titleSub, it[f.itemTitle]) || `#${i + 1}`}</summary>
              <div className="item-grid">
                {f.item.map((sub) => <Field key={sub.key} f={sub} value={it[sub.key]} onChange={set(i, sub.key)} ctx={ctx} all={all} />)}
              </div>
              <div className="item-actions">
                {f.itemAction && <ItemAction act={f.itemAction} ctx={ctx} onRun={(ch) => onItemAction(f.itemAction.key, i, ch)} />}
                <button className="btn sm ghost" onClick={() => onChange(items.filter((_, n) => n !== i))}>🗑️ حذف</button>
              </div>
            </details>
          ))}
          {items.length < (f.max || 20) && (
            <button className="btn sm" onClick={() => onChange([...items, Object.fromEntries(f.item.map((s) => [s.key, s.type === 'hidden' ? '' : blank(s)]))])}>+ {f.addLabel || 'إضافة'}</button>
          )}
        </div>
      );
    }
    default:
      return (
        <div className="field"><label className="lbl">{f.label}</label>
          <AxTextInput type="text" maxLength={f.max || 200} value={value || ''} onChange={(e) => onChange(e.target.value)} /><Hint f={f} /></div>
      );
  }
}

function ItemAction({ act, ctx, onRun }) {
  const [ch, setCh] = useState('');
  return (
    <>
      <AxSelect value={ch} onChange={(e) => setCh(e.target.value)} style={{ width: 'auto', minWidth: 140 }}>
        <option value="">اختار روم…</option>
        {ctx.text.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </AxSelect>
      <button className="btn sm primary" disabled={!ch} onClick={() => onRun(ch)}>{act.label}</button>
    </>
  );
}

export default function ServiceForm({ guildId, service, svc, initial, ctx: ctx0 }) {
  const [extra, setExtra] = useState({ channel: [], voice: [], category: [] });
  const addChannel = (kind, item) => setExtra((p) => (p[kind].some((x) => x.id === item.id) ? p : { ...p, [kind]: [...p[kind], item] }));
  const has = (arr, add) => [...arr, ...add.filter((x) => !arr.some((y) => y.id === x.id))];
  const ctx = { ...ctx0, service, serviceTitle: svc.title, addChannel, text: has(ctx0.text || [], extra.channel), voice: has(ctx0.voice || [], extra.voice), categories: has(ctx0.categories || [], extra.category) };
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [act, setAct] = useState(() => Object.fromEntries((svc.actions || []).map((a) => [a.key, Object.fromEntries(a.fields.map((f) => [f.key, blank(f)]))])));
  const [actMsg, setActMsg] = useState({});

  async function post(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, t: j.message || 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' };
  }
  async function save() {
    setSaving(true); setMsg({ ok: true, t: '⏳ بيتطبق… بنحفظ الإعدادات وبنوصلها للبوت.' }); setActMsg({});
    try {
      const r = await post(`/api/guilds/${guildId}/config/${service}`, { values });
      setMsg(r.ok ? { ok: true, t: 'تم الحفظ ✅ — بيتطبق على البوت فورًا تقريبًا.' } : r);
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setSaving(false);
  }
  async function runItem(f, key, i, channel) {
    const slot = `${f.key}-${i}`;
    const item = (values[f.key] || [])[i] || {};
    if (Array.isArray(item.roles) && !item.roles.length) { setActMsg((m) => ({ ...m, [slot]: { ok: false, t: 'اختار رتبة واحدة على الأقل من القايمة فوق (اضغط عليها لتتلوّن) قبل الإرسال.' } })); return; }
    setActMsg((m) => ({ ...m, [slot]: { ok: true, t: 'بيحفظ ثم بيرسل…' } }));
    try {
      const sv = await post(`/api/guilds/${guildId}/config/${service}`, { values });
      if (!sv.ok) { setActMsg((m) => ({ ...m, [slot]: sv })); return; }
      setMsg({ ok: true, t: 'تم الحفظ ✅ — بيتطبق على البوت فورًا تقريبًا.' });
    } catch { setActMsg((m) => ({ ...m, [slot]: { ok: false, t: 'مشكلة في الاتصال' } })); return; }
    await run(key, { index: i, channel }, slot);
  }
  async function run(key, payload, slot = key) {
    setActMsg((m) => ({ ...m, [slot]: { ok: true, t: 'بينفّذ…' } }));
    try { const r = await post(`/api/guilds/${guildId}/action/${service}/${key}`, { payload }); setActMsg((m) => ({ ...m, [slot]: r })); }
    catch { setActMsg((m) => ({ ...m, [slot]: { ok: false, t: 'مشكلة في الاتصال' } })); }
  }

  return (
    <>
      {svc.fields.length > 0 && (
        <div className="fstack">
          {groupFields(svc.fields).map((g, gi) => {
            const body = g.fields.map((f) => (
              <Field key={f.key} f={f} value={values[f.key]} ctx={ctx} all={values}
                onChange={(v) => setValues((p) => ({ ...p, [f.key]: v }))}
                onItemAction={(k, i, channel) => runItem(f, k, i, channel)} />
            ));
            if (g.kind === 'bare') return <div key={gi}>{body}</div>;
            const hasPrev = g.fields.some((f) => f.type === 'welcomepreview');
            return (
              <AxCard key={gi} className="card fcard">
                <header className="fcard-head"><span className="card-ico fcard-ico">{g.icon}</span><div><h3>{g.fields.length === 1 ? g.fields[0].label : g.title}</h3>{g.sub && <p>{g.sub}</p>}</div></header>
                <div className={`fcard-body ${g.kind === 'message' ? 'is-msg' : hasPrev ? 'is-split' : 'is-grid'}`}>{body}</div>
              </AxCard>
            );
          })}
          {svc.fields.filter((f) => f.itemAction).map((f) => (values[f.key] || []).map((_, i) => actMsg[`${f.key}-${i}`] && (
            <div key={`${f.key}-${i}`} className={`msg ${actMsg[`${f.key}-${i}`].ok ? 'ok' : 'err'}`}>#{i + 1}: {actMsg[`${f.key}-${i}`].t}</div>
          )))}
        </div>
      )}

      {(svc.actions || []).map((a) => (
        <FCard key={a.key} icon="🚀" title={a.label} sub={a.note} body="is-grid" style={{ marginTop: 16 }}>
          {a.fields.map((f) => (
            <Field key={f.key} f={f} value={act[a.key][f.key]} ctx={ctx} all={act[a.key]}
              onChange={(v) => setAct((p) => ({ ...p, [a.key]: { ...p[a.key], [f.key]: v } }))} />
          ))}
          <div className="act-foot">
            <AxButton label={a.label} variant="primary" onClick={() => run(a.key, act[a.key])} style={{ minHeight: 44 }} />
            {actMsg[a.key] && <span className={`msg ${actMsg[a.key].ok ? 'ok' : 'err'}`}>{actMsg[a.key].t}</span>}
          </div>
        </FCard>
      ))}

      {svc.fields.length > 0 && (
        <div className="savebar">
          <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'عدّل واضغط حفظ.'}</span>
          <AxButton label={saving ? 'بيحفظ…' : 'حفظ التغييرات'} variant="primary" isDisabled={saving} onClick={save} style={{ minHeight: 44 }} />
        </div>
      )}
    </>
  );
}
