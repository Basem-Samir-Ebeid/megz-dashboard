'use client';
import { useEffect, useState } from 'react';

export default function Prefs({ lang }) {
  const [theme, setTheme] = useState('dark');
  useEffect(() => { setTheme(document.documentElement.dataset.theme || 'dark'); }, []);
  const toggleTheme = () => {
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
    <div className="prefs">
      <button type="button" className="icon-btn" onClick={toggleTheme} title={lang === 'en' ? 'Light / dark mode' : 'الوضع الفاتح / الداكن'} aria-label="theme">
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
      <button type="button" className="icon-btn lang" onClick={toggleLang} title={lang === 'en' ? 'العربية' : 'English'} aria-label="language">
        {lang === 'en' ? 'ع' : 'EN'}
      </button>
    </div>
  );
}
