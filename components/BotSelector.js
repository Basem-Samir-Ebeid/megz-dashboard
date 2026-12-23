'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BOTS, BOT_COOKIE, normBot, botOf, botHome } from '@/lib/familyScope';

// اختيار البوت من عند البروفايل: MeGz / Pop / Rock / Jazz / Quran / Voice.
// الاختيار بيتحفظ في كوكي + localStorage + باراميتر ?bot= في الرابط،
// والسايد بار بيتفلتر على خدمات البوت المختار بس.
export default function BotSelector({ guildId, current }) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const cur = botOf(current);

  const persist = (id) => {
    try {
      document.cookie = `${BOT_COOKIE}=${id}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      localStorage.setItem(BOT_COOKIE, id);
      if (['pop', 'rock', 'jazz'].includes(id)) localStorage.setItem(`megz-music-bot-${guildId}`, id);
    } catch { /* ignore */ }
  };

  // لو الرابط فيه ?bot= مختلف عن الحالي: اعتمده واحفظه وحدّث
  useEffect(() => {
    const q = params.get('bot');
    if (q && normBot(q) !== cur.id) { persist(normBot(q)); router.refresh(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, []);

  const choose = (id) => {
    setOpen(false);
    persist(id);
    router.push(`${botHome(`/dashboard/${guildId}`, id)}?bot=${id}`);
    router.refresh();
  };

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button type="button" className="bot-sel-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} title="اختار البوت"
        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, cursor: 'pointer', background: 'transparent', color: 'inherit', border: `2px solid ${cur.color}`, fontWeight: 700 }}>
        <span>{cur.icon}</span><span>{cur.label}</span><span style={{ opacity: 0.7 }}>▾</span>
      </button>
      {open && (
        <div role="menu" className="bot-sel-pop" style={{ position: 'absolute', insetInlineEnd: 0, top: 'calc(100% + 8px)', minWidth: 210, zIndex: 60, borderRadius: 14, padding: 6, background: 'var(--card, #17122b)', border: '1px solid rgba(255,255,255,.14)', boxShadow: '0 18px 50px rgba(0,0,0,.45)' }}>
          <div style={{ padding: '6px 10px', opacity: 0.75, fontSize: 13 }}>🤖 اختار البوت</div>
          {BOTS.map((b) => (
            <button key={b.id} type="button" role="menuitem" onClick={() => choose(b.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'start', padding: '9px 10px', borderRadius: 10, cursor: 'pointer', background: b.id === cur.id ? 'rgba(139,92,246,.22)' : 'transparent', color: 'inherit', border: 'none', fontWeight: b.id === cur.id ? 800 : 500 }}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: b.color, flex: 'none' }} />
              <span>{b.icon} {b.label}</span>
              {b.id === cur.id && <span style={{ marginInlineStart: 'auto' }}>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
