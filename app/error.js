'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { tr } from '@/lib/en';

// صفحة خطأ عامة بهوية الموقع (بديل شاشة الخطأ الافتراضية بتاعة Next)
export default function Error({ reset }) {
  const [lang, setLang] = useState('ar');
  useEffect(() => { setLang(document.documentElement.lang || 'ar'); }, []);
  const t = (s) => tr(lang, s);
  return (
    <main className="container nf">
      <img src="/logo.png" alt="" className="nf-logo" width="96" height="96" />
      <h1>{t('حصل خطأ غير متوقع')}</h1>
      <p className="muted">{t('جرّب تاني، ولو المشكلة اتكررت ارجع للرئيسية وكمّل من هناك.')}</p>
      <div className="nf-actions">
        <button type="button" className="btn primary" onClick={() => reset()}>{t('حاول تاني')}</button>
        <Link href="/" className="btn">{t('الرئيسية')}</Link>
      </div>
    </main>
  );
}
