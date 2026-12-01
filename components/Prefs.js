'use client';
import { useEffect, useRef, useState } from 'react';
import { SKINS, SEASONS } from '@/lib/skins';

export default function Prefs({ lang }) {
  const [theme, setTheme] = useState('dark');
  useEffect(() => { setTheme(document.documentElement.dataset.theme || 'dark'); }, []);
  const [open, setOpen] = useState(false);
  const [skin, setSkin] = useState('space');
  const [auto, setAuto] = useState(false);
  const box = useRef(null);
  const en = lang === 'en';
  useEffect(() => {
    try { setSkin(localStorage.getItem('skin') || 'space'); setAuto(localStorage.getItem('themeAuto') === '1'); } catch { /* ignore */ }
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, []);
  const applySkin = (id) => {
    setSkin(id);
    try { localStorage.setItem('skin', id); } catch { /* ignore */ }
    const d = document.documentElement;
    if (id === 'default') delete d.dataset.skin; else if (id === 'auto') { delete d.dataset.skin; const n = new Date(), m = n.getMonth() + 1, dd = n.getDate(); let h = 0; try { h = +new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).format(n); } catch { /* ignore */ } const s = h === 9 ? 'ramadan' : (m === 12 && dd >= 15) || (m === 1 && dd <= 2) ? 'christmas' : m >= 6 && m <= 8 ? 'summer' : ''; if (s) d.dataset.skin = s; } else d.dataset.skin = id;
  };
  const applyAuto = (on) => {
    setAuto(on);
    try { localStorage.setItem('themeAuto', on ? '1' : '0'); } catch { /* ignore */ }
    if (on) { const H = new Date().getHours(); const t = H >= 6 && H < 18 ? 'light' : 'dark'; setTheme(t); document.documentElement.dataset.theme = t; }
  };
  const toggleTheme = () => {
    setAuto(false); try { localStorage.setItem('themeAuto', '0'); } catch { /* ignore */ }
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* ignore */ }
  };
  const toggleLang = () => {
    document.cookie = `lang=${lang === 'en' ? 'ar' : 'en'};path=/;max-age=31536000;samesite=lax`;
    window.location.reload();
  };
  return (
    <div className="prefs" ref={box}>
      <button type="button" className="icon-btn" onClick={() => setOpen((o) => !o)} title={en ? 'Themes' : 'الثيمات'} aria-label="skin" aria-expanded={open}>🎨</button>
      {open && (
        <div className="skin-pop" role="dialog">
          <div className="skin-h">{en ? 'Color theme' : 'ثيم الألوان'}</div>
          <div className="skin-grid">
            {SKINS.map((k) => (
              <button key={k.id} type="button" className={`skin-opt ${skin === k.id ? 'on' : ''}`} onClick={() => applySkin(k.id)}>
                <span className="skin-sw" style={{ background: `linear-gradient(135deg, ${k.c[0]}, ${k.c[1]})` }} />{en ? k.en : k.ar}
              </button>
            ))}
            {SEASONS.map((k) => (
              <button key={k.id} type="button" className={`skin-opt ${skin === k.id ? 'on' : ''}`} onClick={() => applySkin(k.id)}>
                <span className="skin-sw" style={{ background: `linear-gradient(135deg, ${k.c[0]}, ${k.c[1]})` }} />{en ? k.en : k.ar}
              </button>
            ))}
          </div>
          <button type="button" className={`skin-opt wide ${skin === 'auto' ? 'on' : ''}`} onClick={() => applySkin('auto')}>
            <span className="skin-sw" style={{ background: 'conic-gradient(#d4a017, #dc2626, #f97316, #1fa89a, #d4a017)' }} />{en ? 'Auto seasons (Ramadan, Christmas, summer)' : 'مواسم تلقائي (رمضان، كريسماس، صيف)'}
          </button>
          <label className="skin-auto"><input type="checkbox" checked={auto} onChange={(e) => applyAuto(e.target.checked)} /> {en ? 'Auto light/dark by time of day' : 'فاتح/داكن تلقائي حسب الوقت'}</label>
        </div>
      )}
      <button type="button" className="icon-btn" onClick={toggleTheme} title={lang === 'en' ? 'Light / dark mode' : 'الوضع الفاتح / الداكن'} aria-label="theme">
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
      <button type="button" className="icon-btn lang" onClick={toggleLang} title={lang === 'en' ? 'العربية' : 'English'} aria-label="language">
        {lang === 'en' ? 'ع' : 'EN'}
      </button>
    </div>
  );
}
