'use client';
import { useRef } from 'react';
import ImageUrlInput from './ImageUrlInput';

const SAMPLE = {
  user: '@Basem', userName: 'Basem', displayName: 'Basem', userCreatedDate: '1 يناير 2021', userCreatedDays: '1420', memberCount: '40',
  joinedDate: 'اليوم', joinedDays: '0', prize: 'نيترو', starEmoji: '🎉', hoster: '@Admin', endsAt: 'بعد ساعة', winners: '@Sara', winnersCount: '1',
  roleName: 'VIP', oldLevel: '4', newLevel: '5', level: '5', boostCount: '3', reportId: '12', reportType: 'سبام', reportStatus: 'مقبول', response: '-',
};
export const fillSample = (t, guild) => String(t || '').replace(/\[(\w+)\]|\{(\w+)\}/g, (m, a, b) => {
  const k = a || b;
  return k === 'serverName' ? (guild || 'MeGz') : (SAMPLE[k] ?? m);
});

function Md({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|`[^`]+`|<@[!&]?\d+>|<#\d+>|<t:\d+(?::\w)?>)/g);
  return parts.map((p, i) => {
    if (/^\*\*.+\*\*$/.test(p)) return <b key={i}>{p.slice(2, -2)}</b>;
    if (/^__.+__$/.test(p)) return <u key={i}>{p.slice(2, -2)}</u>;
    if (/^\*.+\*$/.test(p)) return <i key={i}>{p.slice(1, -1)}</i>;
    if (/^`.+`$/.test(p)) return <code key={i}>{p.slice(1, -1)}</code>;
    if (/^<@/.test(p)) return <span key={i} className="mention">@mention</span>;
    if (/^<#/.test(p)) return <span key={i} className="mention">#channel</span>;
    if (/^<t:/.test(p)) return <span key={i} className="mention">الوقت</span>;
    return p;
  });
}

function insertVar(name, root) {
  const el = document.activeElement;
  const tag = el?.tagName;
  if (!root.current?.contains(el) || (tag !== 'TEXTAREA' && tag !== 'INPUT')) { navigator.clipboard?.writeText(`[${name}]`); return; }
  const proto = tag === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const set = Object.getOwnPropertyDescriptor(proto, 'value').set;
  const s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? s;
  set.call(el, `${el.value.slice(0, s)}[${name}]${el.value.slice(e)}`);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export default function MessageEditor({ f, value, onChange, guildName, guildId }) {
  const root = useRef(null);
  const m = value && typeof value === 'object' ? value : { content: '', embeds: [] };
  const embeds = m.embeds || [];
  const setEmbed = (i, k, v) => onChange({ ...m, embeds: embeds.map((e, n) => (n === i ? { ...e, [k]: v } : e)) });

  return (
    <div className="field" ref={root}>
      <label className="lbl">{f.label}</label>
      {f.hint && <div className="hint" style={{ marginBottom: 6 }}>{f.hint}</div>}
      <div className="msg-ed">
        <div className="msg-form">
          <label className="mini">المحتوى <span className="muted">{(m.content || '').length}/2000</span></label>
          <textarea maxLength={2000} value={m.content || ''} onChange={(e) => onChange({ ...m, content: e.target.value })} placeholder="نص الرسالة (اختياري)" />
          {embeds.map((e, i) => (
            <div key={i} className="embed-form">
              <div className="embed-head">
                <b>أمبد {i + 1}</b>
                <input type="color" value={e.color || '#7c5cff'} onChange={(ev) => setEmbed(i, 'color', ev.target.value)} title="اللون" />
                <button className="btn sm ghost" onClick={() => onChange({ ...m, embeds: embeds.filter((_, n) => n !== i) })}>🗑️</button>
              </div>
              <input type="text" maxLength={256} placeholder="العنوان" value={e.title || ''} onChange={(ev) => setEmbed(i, 'title', ev.target.value)} />
              <label className="mini">الوصف <span className="muted">{(e.description || '').length}/4000</span></label>
              <textarea maxLength={4000} value={e.description || ''} onChange={(ev) => setEmbed(i, 'description', ev.target.value)} />
              <div className="item-grid">
                <ImageUrlInput guildId={guildId} placeholder="رابط صورة كبيرة (https)" value={e.image || ''} onChange={(v) => setEmbed(i, 'image', v)} />
                <ImageUrlInput guildId={guildId} placeholder="رابط صورة مصغّرة (https)" value={e.thumbnail || ''} onChange={(v) => setEmbed(i, 'thumbnail', v)} />
              </div>
              <input type="text" maxLength={200} placeholder="نص أسفل الأمبد (Footer)" value={e.footer || ''} onChange={(ev) => setEmbed(i, 'footer', ev.target.value)} />
            </div>
          ))}
          {embeds.length < 3 && (
            <button className="btn sm" onClick={() => onChange({ ...m, embeds: [...embeds, { title: '', description: '', color: '#7c5cff', image: '', thumbnail: '', footer: '' }] })}>+ إضافة أمبد</button>
          )}
          {f.vars?.length > 0 && (
            <div className="vars">
              <div className="mini">المتغيرات (اضغط لإدراجها في الحقل اللي واقف فيه)</div>
              <div className="chips">
                {f.vars.map(([k, l]) => (
                  <button key={k} type="button" className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => insertVar(k, root)}><code>[{k}]</code> {l}</button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="dc">
          <div className="dc-av">M</div>
          <div className="dc-body">
            <div className="dc-name">MeGz <span className="dc-app">APP</span></div>
            {m.content ? <div className="dc-text"><Md text={fillSample(m.content, guildName)} /></div> : null}
            {embeds.map((e, i) => (
              <div key={i} className="dc-embed" style={{ borderInlineStartColor: e.color || '#7c5cff' }}>
                {e.thumbnail && /^https?:/.test(e.thumbnail) && <img className="dc-thumb" src={e.thumbnail} alt="" />}
                {e.title && <div className="dc-title"><Md text={fillSample(e.title, guildName)} /></div>}
                {e.description && <div className="dc-text"><Md text={fillSample(e.description, guildName)} /></div>}
                {e.image && /^https?:/.test(e.image) && <img className="dc-img" src={e.image} alt="" />}
                {e.footer && <div className="dc-footer">{fillSample(e.footer, guildName)}</div>}
              </div>
            ))}
            {!m.content && !embeds.length && <div className="muted" style={{ fontSize: '.85rem' }}>المعاينة هتظهر هنا…</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
