'use client';
import { AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import IslamicSetup from './IslamicSetup';

export default function ServicesHub({ guildId, categories, services }) {
  const key = `megz_pins_${guildId}`;
  const [pins, setPins] = useState([]);
  const [search, setSearch] = useState('');
  useEffect(() => { try { setPins(JSON.parse(localStorage.getItem(key) || '[]')); } catch { /* ignore */ } }, [key]);
  const togglePin = (k) => setPins((p) => {
    const n = p.includes(k) ? p.filter((x) => x !== k) : [...p, k];
    try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  });

  const plain = (t) => t.replace(/\u0337/g, '');
  const match = (s) => !search || plain(`${s.title} ${s.desc}`).includes(plain(search));
  const SvcCard = ({ s }) => (
    <AxCard className={`svc ${s.soon ? 'soon' : ''} ${s.locked ? 'locked' : ''}`}>
      <button className={`pin ${pins.includes(s.key) ? 'on' : ''}`} onClick={() => togglePin(s.key)} title="تثبيت">📌</button>
      <div className="svc-head"><span className="svc-ico">{s.icon}</span><b>{s.title}</b>{s.premium && <span className="crown">👑</span>}</div>
      <p>{s.desc}</p>
      {s.soon ? <span className="badge">قريبًا</span> : s.locked
        ? <AxButton href={`/dashboard/${guildId}/subscription`} label="🔒 اشتراك" variant="secondary" size="sm" style={{ minHeight: 40 }} />
        : <AxButton href={`/dashboard/${guildId}/s/${s.key}`} label="إعدادات ‹" variant="secondary" size="sm" style={{ minHeight: 40 }} />}
    </AxCard>
  );

  const pinned = services.filter((s) => pins.includes(s.key) && match(s));
  return (
    <>
      <AxTextInput type="text" className="search" placeholder="🔎 ابحث عن خدمة…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {pinned.length > 0 && (
        <section><h3 className="sec">📌 المثبّتة</h3><div className="svc-grid">{pinned.map((s) => <SvcCard key={s.key} s={s} />)}</div></section>
      )}
      {categories.map(([ck, cl]) => {
        const list = services.filter((s) => s.cat === ck && match(s));
        return list.length ? (
          <section key={ck}><h3 className="sec">{cl}</h3>{ck === 'islamic' && <IslamicSetup guildId={guildId} />}<div className="svc-grid">{list.map((s) => <SvcCard key={s.key} s={s} />)}</div></section>
        ) : null;
      })}
    </>
  );
}
