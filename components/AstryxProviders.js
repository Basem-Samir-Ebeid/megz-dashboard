'use client';

// Astryx (Meta design system, Beta 0.7.36) — تبنٍّ تدريجي من 2026-12-30.
// الثيم مخصص بهوية MeGz (موف غامق جدًا + دهبي + أبيض) فوق neutral،
// والهوية تكسب عند أي تعارض. لا نستورد reset.css عمدًا حتى لا نكسر
// تنسيقات الداشبورد القائمة؛ astryx.css + توكنز الثيم تكفي المكونات.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Theme, defineTheme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { LinkProvider } from '@astryxdesign/core/Link';
import { neutralTheme } from '@astryxdesign/theme-neutral';

const megzTheme = defineTheme({
  name: 'megz',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#b8860b', '#f5c542'],
    '--color-on-accent': ['#ffffff', '#241040'],
    '--color-background-body': ['#f6f2fc', '#12071f'],
    '--color-background-surface': ['#ffffff', '#1e0a33'],
    '--color-background-card': ['#ffffff', '#241040'],
    '--color-background-popover': ['#ffffff', '#2a1150'],
    '--color-text-primary': ['#241040', '#ffffff'],
    '--color-text-secondary': ['#5b4a7a', '#cdbfe8'],
    '--color-border': ['#e3d8f5', '#3a1d63'],
    '--color-border-emphasized': ['#b8860b', '#f5c542'],
    '--radius-element': '12px',
    '--radius-container': '20px',
  },
});

export default function AstryxProviders({ lang = 'ar', children }) {
  // مزوّد Theme يزامن data-theme على <html>، ومبدّل ثيم الداشبورد الحالي
  // يكتب نفس الخاصية — فنقرأها ونمررها mode حتى لا يلغي أحدهما الآخر.
  const [mode, setMode] = useState('dark');
  useEffect(() => {
    const read = () => setMode(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  return (
    <InternationalizationProvider locale={lang === 'ar' ? 'ar' : 'en'}>
      <Theme theme={megzTheme} mode={mode}>
        <LinkProvider component={Link}>{children}</LinkProvider>
      </Theme>
    </InternationalizationProvider>
  );
}
