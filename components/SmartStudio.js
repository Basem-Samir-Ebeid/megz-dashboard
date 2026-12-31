'use client';
import { AxCheckbox, AxNumberInput, AxSelect, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// 🧠 محرر الأوامر الذكية والإشراف — واجهة عربية سهلة فوق نفس تخزين الأوامر المخصصة:
// متغيرات بزر، شروط بسيطة (تفرّع)، أزرار، أوامر دخل بمضاعفات رتب،
// + استثناءات/تصعيد أوتومود، مراجعة استئنافات، عمليات رتب جماعية، تسمية السمعة.
const VARS = [
  ['{user}', 'منشن العضو'], ['{user.name}', 'اسم العضو'], ['{server}', 'اسم السيرفر'],
  ['{server.members}', 'عدد الأعضاء'], ['{channel}', 'الروم'], ['{args}', 'مدخلات العضو'],
  ['{choose:أ|ب|ج}', 'اختيار عشوائي'], ['{rand:1-100}', 'رقم عشوائي'], ['{count}', 'عدّاد استخدام'],
  ['{amount}', 'مبلغ الدخل'], ['{balance}', 'الرصيد بعد الدخل'], ['{wait}', 'وقت الانتظار'],
];
const RULE_LABELS = {
  phishing: 'روابط التصيّد', invites: 'دعوات سيرفرات تانية', links: 'الروابط العامة', words: 'الكلمات الممنوعة',
  regex: 'فلتر الريجكس', mentions: 'المنشنات الكتير', emoji: 'الإيموجي الكتير', caps: 'الحروف الكبيرة',
  repeat: 'الرسائل المكررة', attachments: 'المرفقات', spam: 'السبام', ai: 'الرقابة الذكية AI',
};
const COND_TYPES = [
  ['has_role', 'معاه رتبة'], ['no_role', 'مش معاه رتبة'], ['in_channel', 'في روم معينة'],
  ['args_contains', 'كلامه فيه كلمة'], ['chance', 'حظ (نسبة %)'],
];
const blankCmd = () => ({
  name: '', kind: 'reply', response: '', else_response: '', as_embed: false, embed_title: '', embed_color: '#7c5cff',
  roles_mode: 'all', roles: [], cooldown: 5, delete_trigger: false, actions_enabled: false,
  conditions: [], buttons: [],
  income: { min: 50, max: 150, multipliers: [], success_msg: '', cooldown_msg: '' },
});
const row = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 };
const lbl = { display: 'block', fontSize: '.85rem', margin: '10px 0 4px', opacity: .85 };

export default function SmartStudio({ guildId }) {
  const [tab, setTab] = useState('commands');
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');
  const [prefix, setPrefix] = useState('!');
  const [cmds, setCmds] = useState([]);
  const [open, setOpen] = useState(0);
  const [esc, setEsc] = useState({});
  const [exemptions, setExemptions] = useState({});
  const [rep, setRep] = useState({ name: 'سمعة', emoji: '⭐' });
  const [bulk, setBulk] = useState({ op: 'add', role_id: '', filter: 'humans', filter_role_id: '', cap: 200 });
  const [notes, setNotes] = useState({});

  const load = useCallback(async () => {
    const r = await fetch(`/api/guilds/${guildId}/smart`).then((x) => x.json()).catch(() => ({}));
    if (!r.ok) { setMsg(r.error || 'مقدرتش أحمّل البيانات'); return; }
    setData(r);
    setPrefix(r.customcmds.prefix || '!');
    setCmds((r.customcmds.commands || []).map((c) => ({ ...blankCmd(), ...c, income: { ...blankCmd().income, ...(c.income || {}) } })));
    const a = r.automod || {};
    setEsc({
      escalation_enabled: a.escalation_enabled !== false,
      escalation_warn_at: a.escalation_warn_at ?? 2, escalation_timeout_at: a.escalation_timeout_at ?? 3,
      escalation_timeout_minutes: a.escalation_timeout_minutes ?? 10, escalation_ban_at: a.escalation_ban_at ?? 0,
      escalation_window_days: a.escalation_window_days ?? 7,
    });
    const ex = {};
    for (const rule of Object.keys(RULE_LABELS)) {
      ex[rule] = { roles: a[`${rule}_exempt_roles`] || [], channels: a[`${rule}_exempt_channels`] || [] };
    }
    setExemptions(ex);
    setRep({ name: r.reputation.name || 'سمعة', emoji: r.reputation.emoji || '⭐' });
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  async function post(body, okText) {
    setMsg('⏳ جارٍ الحفظ…');
    const r = await fetch(`/api/guilds/${guildId}/smart`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).then((x) => x.json()).catch(() => ({}));
    setMsg(r.ok ? okText : (r.error || 'حصلت مشكلة'));
    if (r.ok) load();
    return r;
  }
  const patchCmd = (i, patch) => setCmds((cs) => cs.map((c, n) => (n === i ? { ...c, ...patch } : c)));
  const roles = data?.roles || [], channels = data?.channels || [];
  const roleName = (id) => roles.find((r) => r.id === id)?.name || id;
  const multiSelect = (value, options, onChange, labelOf) => (
    <AxSelect multiple size={Math.min(5, Math.max(2, options.length))} value={value || []}
      onChange={(e) => onChange([...e.target.selectedOptions].map((o) => o.value))} style={{ minWidth: 180 }}>
      {options.map((o) => <option key={o.id} value={o.id}>{labelOf(o)}</option>)}
    </AxSelect>
  );

  if (!data) return <AxCard className="card"><p className="muted">{msg || '⏳ جارٍ التحميل…'}</p></AxCard>;

  return (
    <div>
      <div style={{ ...row, marginBottom: 16 }}>
        {[['commands', '🧩 الأوامر الذكية والدخل'], ['automod', '🤖 الأوتومود: استثناءات وتصعيد'],
          ['appeals', `⚖️ استئنافات الحظر (${(data.appeals || []).filter((a) => a.status === 'pending').length} مستنية)`],
          ['bulk', '👥 عمليات رتب جماعية'], ['rep', '⭐ تسمية السمعة']].map(([k, label]) => (
          <button key={k} type="button" className={`btn sm ${tab === k ? 'primary' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {msg && <p className="muted" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === 'commands' && (
        <AxCard className="card">
          <h3 style={{ marginTop: 0 }}>🧩 أوامرك الخاصة — من غير أكواد ولا قوالب معقدة</h3>
          <p className="muted">اكتب الرد عادي، ودوس على أي متغير يتحط في النص. الشروط بتفرّع الرد (لو الشرط اتحقق رد، ولو لأ رد تاني)،
            والأزرار بتظهر تحت الرد، وأمر «الدخل» بيدّي عملات بكولداون ومضاعفات حسب الرتبة. جرّب أي قالب في ديسكورد بـ <code>/customcmd preview</code>.</p>
          <div style={row}>
            <label>البريفكس <AxTextInput value={prefix} maxLength={3} onChange={(e) => setPrefix(e.target.value)} style={{ width: 60 }} /></label>
            <button type="button" className="btn sm" onClick={() => { setCmds((cs) => [...cs, blankCmd()]); setOpen(cmds.length); }}>➕ أمر جديد</button>
            <button type="button" className="btn sm primary" onClick={() => post({ action: 'save_customcmds', prefix, commands: cmds }, '✅ اتحفظت الأوامر — البوت هيطبّقها خلال نص دقيقة')}>💾 حفظ الكل</button>
          </div>
          {cmds.map((c, i) => (
            <details key={i} className="item" open={open === i} style={{ marginBottom: 10 }}>
              <summary onClick={() => setOpen(i)} style={{ cursor: 'pointer' }}>
                <code>{prefix}{c.name || '…'}</code> {c.kind === 'income' ? '💰 دخل' : '💬 رد'}
                {c.conditions?.length ? ' 🔀 شروط' : ''}{c.buttons?.length ? ' 🔘 أزرار' : ''}
              </summary>
              <div style={{ padding: '8px 2px' }}>
                <div style={row}>
                  <AxTextInput placeholder="اسم الأمر (من غير بريفكس)" value={c.name} maxLength={30}
                    onChange={(e) => patchCmd(i, { name: e.target.value })} />
                  <AxSelect value={c.kind} onChange={(e) => patchCmd(i, { kind: e.target.value, cooldown: e.target.value === 'income' ? 3600 : 5 })}>
                    <option value="reply">💬 أمر رد</option><option value="income">💰 أمر دخل (عملات)</option>
                  </AxSelect>
                  <label>كولداون (ثانية) <AxNumberInput type="number" min={0} max={2592000} value={c.cooldown} style={{ width: 100 }}
                    onChange={(e) => patchCmd(i, { cooldown: Number(e.target.value) })} /></label>
                  <button type="button" className="btn sm" onClick={() => setCmds((cs) => cs.filter((_, n) => n !== i))}>🗑️ حذف الأمر</button>
                </div>

                {c.kind === 'income' ? (
                  <>
                    <div style={row}>
                      <label>أقل مبلغ <AxNumberInput type="number" min={1} value={c.income.min} style={{ width: 100 }}
                        onChange={(e) => patchCmd(i, { income: { ...c.income, min: Number(e.target.value) } })} /></label>
                      <label>أكبر مبلغ <AxNumberInput type="number" min={1} value={c.income.max} style={{ width: 100 }}
                        onChange={(e) => patchCmd(i, { income: { ...c.income, max: Number(e.target.value) } })} /></label>
                    </div>
                    <span style={lbl}>مضاعفات الرتب (بيتاخد أعلى مضاعف مطابق بس، سقف ×10)</span>
                    {(c.income.multipliers || []).map((m, mi) => (
                      <div key={mi} style={row}>
                        <AxSelect value={m.role} onChange={(e) => patchCmd(i, { income: { ...c.income, multipliers: c.income.multipliers.map((x, n) => (n === mi ? { ...x, role: e.target.value } : x)) } })}>
                          <option value="">— اختار رتبة —</option>
                          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </AxSelect>
                        <label>× <AxNumberInput type="number" step="0.1" min={0.1} max={10} value={m.multiplier} style={{ width: 70 }}
                          onChange={(e) => patchCmd(i, { income: { ...c.income, multipliers: c.income.multipliers.map((x, n) => (n === mi ? { ...x, multiplier: Number(e.target.value) } : x)) } })} /></label>
                        <button type="button" className="btn sm" onClick={() => patchCmd(i, { income: { ...c.income, multipliers: c.income.multipliers.filter((_, n) => n !== mi) } })}>حذف</button>
                      </div>
                    ))}
                    <button type="button" className="btn sm" onClick={() => patchCmd(i, { income: { ...c.income, multipliers: [...(c.income.multipliers || []), { role: '', multiplier: 2 }] } })}>➕ مضاعف رتبة</button>
                    <span style={lbl}>رسالة النجاح (فاضية = الافتراضية) — متغيرات: {'{amount} {balance} {multiplier} {user}'}</span>
                    <AxTextArea rows={2} style={{ width: '100%' }} value={c.income.success_msg} placeholder="💰 {user} كسبت {amount} عملة! رصيدك {balance}"
                      onChange={(e) => patchCmd(i, { income: { ...c.income, success_msg: e.target.value } })} />
                    <span style={lbl}>رسالة الكولداون — متغيرات: {'{wait} {userName}'}</span>
                    <AxTextArea rows={2} style={{ width: '100%' }} value={c.income.cooldown_msg} placeholder="⏳ استنى {wait} وجرّب تاني"
                      onChange={(e) => patchCmd(i, { income: { ...c.income, cooldown_msg: e.target.value } })} />
                  </>
                ) : (
                  <>
                    <span style={lbl}>الرد (سطر لكل رد = بيتختار واحد عشوائي، إلا لو فيه شروط/بلوكات)</span>
                    <AxTextArea rows={3} style={{ width: '100%' }} value={c.response} id={`resp-${i}`}
                      onChange={(e) => patchCmd(i, { response: e.target.value })} />
                    <div style={row}>
                      {VARS.map(([v, label]) => (
                        <button key={v} type="button" className="btn sm" title={label}
                          onClick={() => patchCmd(i, { response: `${c.response || ''}${v}` })}>{v}</button>
                      ))}
                    </div>
                    <div style={row}>
                      <label><AxCheckbox type="checkbox" checked={!!c.as_embed} onChange={(e) => patchCmd(i, { as_embed: e.target.checked })} /> يرد كإمبد</label>
                      {c.as_embed && <AxTextInput placeholder="عنوان الإمبد" value={c.embed_title} onChange={(e) => patchCmd(i, { embed_title: e.target.value })} />}
                      <label><AxCheckbox type="checkbox" checked={!!c.delete_trigger} onChange={(e) => patchCmd(i, { delete_trigger: e.target.checked })} /> حذف رسالة العضو</label>
                    </div>
                  </>
                )}

                <span style={lbl}>🔀 شروط (كلها لازم تتحقق — لو شرط فشل بيتبعت «رد عدم التحقق»)</span>
                {(c.conditions || []).map((cond, ci) => (
                  <div key={ci} style={row}>
                    <AxSelect value={cond.type} onChange={(e) => patchCmd(i, { conditions: c.conditions.map((x, n) => (n === ci ? { ...x, type: e.target.value, value: '' } : x)) })}>
                      {COND_TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </AxSelect>
                    {(cond.type === 'has_role' || cond.type === 'no_role') && (
                      <AxSelect value={cond.value} onChange={(e) => patchCmd(i, { conditions: c.conditions.map((x, n) => (n === ci ? { ...x, value: e.target.value } : x)) })}>
                        <option value="">— رتبة —</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </AxSelect>)}
                    {cond.type === 'in_channel' && (
                      <AxSelect value={cond.value} onChange={(e) => patchCmd(i, { conditions: c.conditions.map((x, n) => (n === ci ? { ...x, value: e.target.value } : x)) })}>
                        <option value="">— روم —</option>{channels.map((ch) => <option key={ch.id} value={ch.id}>#{ch.name}</option>)}
                      </AxSelect>)}
                    {cond.type === 'args_contains' && (
                      <AxTextInput placeholder="الكلمة" value={cond.value} onChange={(e) => patchCmd(i, { conditions: c.conditions.map((x, n) => (n === ci ? { ...x, value: e.target.value } : x)) })} />)}
                    {cond.type === 'chance' && (
                      <label><AxNumberInput type="number" min={0} max={100} value={cond.value} style={{ width: 70 }}
                        onChange={(e) => patchCmd(i, { conditions: c.conditions.map((x, n) => (n === ci ? { ...x, value: Number(e.target.value) } : x)) })} /> %</label>)}
                    <button type="button" className="btn sm" onClick={() => patchCmd(i, { conditions: c.conditions.filter((_, n) => n !== ci) })}>حذف</button>
                  </div>
                ))}
                <button type="button" className="btn sm" onClick={() => patchCmd(i, { conditions: [...(c.conditions || []), { type: 'has_role', value: '' }] })}>➕ شرط</button>
                {c.conditions?.length > 0 && (
                  <>
                    <span style={lbl}>رد عدم تحقق الشروط (فاضي = سكوت)</span>
                    <AxTextArea rows={2} style={{ width: '100%' }} value={c.else_response}
                      onChange={(e) => patchCmd(i, { else_response: e.target.value })} />
                  </>
                )}

                <span style={lbl}>🔘 أزرار تحت الرد (حتى 5) — رد خاص، أو منح/إزالة/تبديل رتبة آمنة</span>
                {(c.buttons || []).map((b, bi) => (
                  <div key={bi} style={row}>
                    <AxTextInput placeholder="نص الزرار" value={b.label} maxLength={80} style={{ width: 130 }}
                      onChange={(e) => patchCmd(i, { buttons: c.buttons.map((x, n) => (n === bi ? { ...x, label: e.target.value } : x)) })} />
                    <AxTextInput placeholder="إيموجي" value={b.emoji} style={{ width: 70 }}
                      onChange={(e) => patchCmd(i, { buttons: c.buttons.map((x, n) => (n === bi ? { ...x, emoji: e.target.value } : x)) })} />
                    <AxSelect value={b.style} onChange={(e) => patchCmd(i, { buttons: c.buttons.map((x, n) => (n === bi ? { ...x, style: e.target.value } : x)) })}>
                      <option value="primary">أزرق</option><option value="secondary">رمادي</option>
                      <option value="success">أخضر</option><option value="danger">أحمر</option>
                    </AxSelect>
                    <AxSelect value={b.action} onChange={(e) => patchCmd(i, { buttons: c.buttons.map((x, n) => (n === bi ? { ...x, action: e.target.value, value: '' } : x)) })}>
                      <option value="reply">يرد برسالة</option><option value="give_role">يدّي رتبة</option>
                      <option value="remove_role">يشيل رتبة</option><option value="toggle_role">يبدّل رتبة</option>
                    </AxSelect>
                    {b.action === 'reply'
                      ? <AxTextInput placeholder="نص الرد" value={b.value} style={{ flex: '1 1 160px' }}
                          onChange={(e) => patchCmd(i, { buttons: c.buttons.map((x, n) => (n === bi ? { ...x, value: e.target.value } : x)) })} />
                      : <AxSelect value={b.value} onChange={(e) => patchCmd(i, { buttons: c.buttons.map((x, n) => (n === bi ? { ...x, value: e.target.value } : x)) })}>
                          <option value="">— رتبة —</option>
                          {roles.filter((r) => !r.managed && !r.dangerous).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </AxSelect>}
                    <button type="button" className="btn sm" onClick={() => patchCmd(i, { buttons: c.buttons.filter((_, n) => n !== bi) })}>حذف</button>
                  </div>
                ))}
                {(c.buttons || []).length < 5 && (
                  <button type="button" className="btn sm" onClick={() => patchCmd(i, { buttons: [...(c.buttons || []), { label: '', emoji: '', style: 'primary', action: 'reply', value: '', ephemeral: true }] })}>➕ زرار</button>
                )}

                <span style={lbl}>مين يقدر يستخدمه</span>
                <div style={row}>
                  <AxSelect value={c.roles_mode} onChange={(e) => patchCmd(i, { roles_mode: e.target.value })}>
                    <option value="all">كل الأعضاء</option><option value="only">أصحاب رتب معينة بس</option>
                  </AxSelect>
                  {c.roles_mode === 'only' && multiSelect(c.roles, roles, (v) => patchCmd(i, { roles: v }), (r) => r.name)}
                </div>
              </div>
            </details>
          ))}
          {!cmds.length && <p className="muted">لسه مفيش أوامر — دوس «أمر جديد» واعمل أول أمر (مثال: <code>{prefix}شغل</code> كأمر دخل كل ساعة).</p>}
        </AxCard>
      )}

      {tab === 'automod' && (
        <AxCard className="card">
          <h3 style={{ marginTop: 0 }}>🤖 سلّم التصعيد + استثناءات لكل قاعدة</h3>
          <p className="muted">المخالفات بتتسجل بقضية مرقمة في سجل الإشراف. السلّم: تحذير عند العتبة الأولى، تايم أوت عند التانية،
            وحظر عند التالتة <b>لو فعّلته بنفسك</b> (مقفول افتراضيًا، ومستحيل من الرقابة الذكية لوحدها).
            الاستثناءات هنا لكل قاعدة لوحدها، فوق الاستثناء العام في صفحة خدمة الأوتومود.</p>
          <div style={row}>
            <label><AxCheckbox type="checkbox" checked={!!esc.escalation_enabled}
              onChange={(e) => setEsc({ ...esc, escalation_enabled: e.target.checked })} /> تفعيل التصعيد</label>
            {[['escalation_warn_at', 'تحذير عند مخالفة رقم'], ['escalation_timeout_at', 'تايم أوت عند رقم'],
              ['escalation_timeout_minutes', 'مدة التايم أوت (دقيقة)'], ['escalation_ban_at', 'حظر عند رقم (0 = مقفول)'],
              ['escalation_window_days', 'نافذة العدّ (أيام)']].map(([k, label]) => (
              <label key={k}>{label} <AxNumberInput type="number" min={0} value={esc[k] ?? ''} style={{ width: 80 }}
                onChange={(e) => setEsc({ ...esc, [k]: Number(e.target.value) })} /></label>
            ))}
          </div>
          {Object.entries(RULE_LABELS).map(([rule, label]) => (
            <div key={rule} style={{ borderTop: '1px solid rgba(128,128,128,.25)', padding: '8px 0' }}>
              <b>{label}</b>
              <div style={row}>
                <span className="muted">رتب مستثناة</span>
                {multiSelect(exemptions[rule]?.roles, roles, (v) => setExemptions({ ...exemptions, [rule]: { ...exemptions[rule], roles: v } }), (r) => r.name)}
                <span className="muted">رومات مستثناة</span>
                {multiSelect(exemptions[rule]?.channels, channels, (v) => setExemptions({ ...exemptions, [rule]: { ...exemptions[rule], channels: v } }), (c) => `#${c.name}`)}
              </div>
            </div>
          ))}
          <button type="button" className="btn primary" onClick={() => post({ action: 'save_automod', ...esc, exemptions }, '✅ اتحفظت إعدادات الأوتومود')}>💾 حفظ الأوتومود</button>
        </AxCard>
      )}

      {tab === 'appeals' && (
        <AxCard className="card">
          <h3 style={{ marginTop: 0 }}>⚖️ مراجعة استئنافات الحظر</h3>
          <p className="muted">العضو المحظور بيقدّم من رسالة خاصة من البوت (نموذج أسئلة)، والقرار من هنا أو من أزرار روم الإدارة —
            القبول بيفك الحظر ويبعت دعوة، والرفض بيبلّغ العضو بالسبب. لازم تكون معاك صلاحية Ban Members أو رتبة الإدارة المضبوطة في خدمة الاستئناف.</p>
          {(data.appeals || []).map((a) => (
            <div key={a.id} style={{ borderTop: '1px solid rgba(128,128,128,.25)', padding: '10px 0' }}>
              <b>طلب #A-{a.id}</b> · عضو <code>{a.user_id}</code> · حالة: {a.status === 'pending' ? '⏳ مستني قرار' : a.status}
              <div className="muted">سبب الحظر: {a.ban_reason || 'مفيش سبب'}{a.banned_by ? ` · حظره: ${a.banned_by}` : ''}</div>
              <div>ليه اتحظر برأيه: {a.answers?.why || '-'}</div>
              <div>ليه نفك الحظر: {a.answers?.plan || '-'}</div>
              {a.answers?.extra && <div>إضافي: {a.answers.extra}</div>}
              {a.status === 'pending' && (
                <div style={{ ...row, marginTop: 8 }}>
                  <AxTextInput placeholder="سبب الرفض (اختياري — بيتبعت للعضو)" value={notes[a.id] || ''} style={{ flex: '1 1 220px' }}
                    onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} />
                  <button type="button" className="btn sm primary"
                    onClick={() => post({ action: 'appeal_decide', appeal_id: a.id, kind: 'acc' }, '✅ اتبعت قرار القبول للبوت — فك الحظر والدعوة خلال ثواني')}>✅ قبول وفك الحظر</button>
                  <button type="button" className="btn sm"
                    onClick={() => post({ action: 'appeal_decide', appeal_id: a.id, kind: 'rej', note: notes[a.id] || '' }, '✅ اتبعت قرار الرفض للبوت')}>❌ رفض</button>
                </div>
              )}
            </div>
          ))}
          {!(data.appeals || []).length && <p className="muted">مفيش طلبات استئناف لسه. فعّل خدمة «استئناف الحظر» من صفحة الخدمات وحدد روم الإدارة.</p>}
        </AxCard>
      )}

      {tab === 'bulk' && (
        <AxCard className="card">
          <h3 style={{ marginTop: 0 }}>👥 عمليات رتب جماعية</h3>
          <p className="muted">منح/إزالة رتبة من مجموعة أعضاء دفعة واحدة، بسقف أمان (حتى 500) وقضية مرقمة وسجل تدقيق.
            الرتب الخطرة (صلاحيات إدارية) ممنوع منحها جماعيًا، والبوت بيتحقق حيًا من صلاحيتك وترتيب الرتب قبل التنفيذ.</p>
          <div style={row}>
            <AxSelect value={bulk.op} onChange={(e) => setBulk({ ...bulk, op: e.target.value })}>
              <option value="add">منح رتبة</option><option value="remove">إزالة رتبة</option>
            </AxSelect>
            <AxSelect value={bulk.role_id} onChange={(e) => setBulk({ ...bulk, role_id: e.target.value })}>
              <option value="">— الرتبة —</option>
              {roles.filter((r) => !r.managed && (bulk.op === 'remove' || !r.dangerous))
                .map((r) => <option key={r.id} value={r.id}>{r.name}{r.dangerous ? ' ⚠️' : ''}</option>)}
            </AxSelect>
            <AxSelect value={bulk.filter} onChange={(e) => setBulk({ ...bulk, filter: e.target.value })}>
              <option value="humans">كل البشر</option><option value="all">الكل (بشر + بوتات)</option>
              <option value="bots">البوتات بس</option><option value="has_role">معاهم رتبة معينة</option>
              <option value="no_role">مش معاهم رتبة معينة</option>
            </AxSelect>
            {(bulk.filter === 'has_role' || bulk.filter === 'no_role') && (
              <AxSelect value={bulk.filter_role_id} onChange={(e) => setBulk({ ...bulk, filter_role_id: e.target.value })}>
                <option value="">— رتبة الفلتر —</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </AxSelect>
            )}
            <label>سقف الأعضاء <AxNumberInput type="number" min={1} max={500} value={bulk.cap} style={{ width: 80 }}
              onChange={(e) => setBulk({ ...bulk, cap: Number(e.target.value) })} /></label>
            <button type="button" className="btn primary" disabled={!bulk.role_id}
              onClick={() => { if (window.confirm(`متأكد؟ ${bulk.op === 'add' ? 'منح' : 'إزالة'} رتبة ${roleName(bulk.role_id)} جماعيًا (سقف ${bulk.cap})`)) post({ action: 'bulk_roles', ...bulk }, '✅ اتبعتت العملية للبوت — النتيجة هتظهر تحت وفي سجل الإشراف'); }}>
              تنفيذ
            </button>
          </div>
          {(data.bulkOps || []).map((o) => (
            <div key={o.id} className="muted" style={{ borderTop: '1px solid rgba(128,128,128,.25)', padding: '6px 0' }}>
              #{o.id} · {o.status} · {o.result || 'جارٍ التنفيذ…'} · بواسطة {o.created_by_name || '-'}
            </div>
          ))}
        </AxCard>
      )}

      {tab === 'rep' && (
        <AxCard className="card">
          <h3 style={{ marginTop: 0 }}>⭐ سمّي نظام السمعة على مزاجك</h3>
          <p className="muted">الاسم والإيموجي بيظهروا في /rep ولوحة المتصدرين وسجل الشكر وريأكشن الشكر التلقائي.
            النظام منفصل تمامًا عن XP والعملات — تغيير الاسم مش بيأثر على النقاط.</p>
          <div style={row}>
            <label>الاسم <AxTextInput value={rep.name} maxLength={30} placeholder="سمعة / نقاط الشرف / كرمة…"
              onChange={(e) => setRep({ ...rep, name: e.target.value })} /></label>
            <label>الإيموجي <AxTextInput value={rep.emoji} maxLength={32} style={{ width: 80 }}
              onChange={(e) => setRep({ ...rep, emoji: e.target.value })} /></label>
            <span>معاينة: {rep.emoji} نقاط {rep.name}: <b>42</b></span>
            <button type="button" className="btn primary"
              onClick={() => post({ action: 'save_reputation', ...rep }, '✅ اتحفظ الاسم — بيظهر في البوت خلال نص دقيقة')}>💾 حفظ</button>
          </div>
        </AxCard>
      )}
    </div>
  );
}
