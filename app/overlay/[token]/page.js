import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import OverlayClient from '@/components/OverlayClient';
import { configByOverlayToken, overlayRateLimited } from '@/lib/stream';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'أوفرلاي البث',
  robots: { index: false, follow: false },
};

// صفحة عامة ل OBS (Browser Source) — التوكن في الرابط هو الحماية،
// وأي توكن غلط بياخد 404 عادي من غير ما يبان إن الصفحة موجودة أصلًا.
export default async function OverlayPage({ params }) {
  params = await params; // Next 15: params is a Promise
  const ip = ((await headers()).get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (overlayRateLimited(ip)) notFound();
  // عطل DB يرمي 500 (OBS يعيد المحاولة) — الـ404 للتوكن الغلط بس
  const cfg = await configByOverlayToken(params.token);
  if (!cfg) notFound();
  return <OverlayClient token={params.token} />;
}
