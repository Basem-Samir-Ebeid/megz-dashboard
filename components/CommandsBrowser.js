'use client';
import { useMemo, useState } from 'react';

// متصفح الأوامر العام: بحث + فلاتر الفئات + كروت
export default function CommandsBrowser({ commands }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const cats = useMemo(() => {
    const m = new Map();
    for (const c of commands) m.set(c.category, (m.get(c.category) || 0) + 1);
    return [...m.entries()];
  }, [commands]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return commands.filter((c) =>
      (!cat || c.category === cat) &&
      (!t || c.name.toLowerCase().includes(t) || c.desc.toLowerCase().includes(t) || (c.subs || []).some((s) => s.name.toLowerCase().includes(t))));
  }, [commands, q, cat]);
  return (
    <>
      <div className="cmd-toolbar">
        <input className="cmd-search" type="search" placeholder="🔍 دوّر على أمر... زي mute أو play" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="cmd-chips">
        <button className={`chip ${cat === '' ? 'on' : ''}`} onClick={() => setCat('')}>الكل <span className="chip-count">{commands.length}</span></button>
        {cats.map(([k, n]) => (
          <button key={k} className={`chip ${cat === k ? 'on' : ''}`} onClick={() => setCat(cat === k ? '' : k)}>{k} <span className="chip-count">{n}</span></button>
        ))}
      </div>
      <div className="cmd-grid">
        {list.map((c) => (
          <div key={c.name} className="card cmd-card">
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
          </div>
        ))}
        {!list.length && <p className="muted" style={{ textAlign: 'center', padding: 30 }}>مفيش أوامر مطابقة لبحثك.</p>}
      </div>
    </>
  );
}
