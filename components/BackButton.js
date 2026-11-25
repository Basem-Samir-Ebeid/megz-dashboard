'use client';
import { useRouter, usePathname } from 'next/navigation';

export default function BackButton({ label }) {
  const router = useRouter();
  const path = usePathname();
  if (path === '/') return null;
  const go = () => {
    if (window.history.length > 1) router.back();
    else router.push(path.startsWith('/dashboard/') ? '/dashboard' : '/');
  };
  return (
    <button type="button" className="back-btn" onClick={go} aria-label={label}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      <span>{label}</span>
    </button>
  );
}
