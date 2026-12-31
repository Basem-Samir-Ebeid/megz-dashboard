'use client';
import { AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useMemo, useState } from 'react';
import { normalizeCommands, filterCommands } from '@/lib/commandsSearch';

// متصفح الأوامر العام: بحث + فلاتر الفئات + كروت
export default function CommandsBrowser({ commands: raw }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  // تطبيع قبل أي فلترة: حقول ناقصة (desc/category null) كانت بتوقع البحث
  const commands = useMemo(() => normalizeCommands(raw), [raw]);
  const cats = useMemo(() => {
    const m = new Map();
    for (const c of commands) m.set(c.category, (m.get(c.category) || 0) + 1);
    return [...m.entries()];
  }, [commands]);
  const list = useMemo(() => filterCommands(commands, q, cat), [commands, q, cat]);
  return (
    <>
      <div className="cmd-toolbar">
        <AxTextInput className="cmd-search" type="search" placeholder="🔍 دوّر على أمر... زي mute أو play" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="cmd-chips">
        <button className={`chip ${cat === '' ? 'on' : ''}`} onClick={() => setCat('')}>الكل <span className="chip-count">{commands.length}</span></button>
        {cats.map(([k, n]) => (
          <button key={k} className={`chip ${cat === k ? 'on' : ''}`} onClick={() => setCat(cat === k ? '' : k)}>{k} <span className="chip-count">{n}</span></button>
        ))}
      </div>
      <div className="cmd-grid">
        {list.map((c) => (
          <AxCard key={c.name} className="card cmd-card">
            <div className="cmd-head">
              <code className="cmd-name">{`/${c.name}`}</code>
              <span className="chip sm">{c.category}</span>
            </div>
            <p className="muted cmd-desc">{c.desc}</p>
            {(c.options?.length || c.subs?.length) ? (
              <div className="cmd-opts">
                {(c.subs || []).map((s) => <code key={s.name} className="cmd-opt">{`/${c.name} ${s.name}`}</code>)}
                {(c.options || []).map((o) => <code key={o.name} className={`cmd-opt ${o.required ? 'req' : ''}`}>{o.name}{o.required ? ' *' : ''}</code>)}
              </div>
            ) : null}
          </AxCard>
        ))}
        {!list.length && <p className="muted" style={{ textAlign: 'center', padding: 30 }}>مفيش أوامر مطابقة لبحثك.</p>}
      </div>
    </>
  );
}
