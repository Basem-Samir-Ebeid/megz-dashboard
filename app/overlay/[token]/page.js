import { notFound } from 'next/navigation';
import OverlayClient from '@/components/OverlayClient';
import { configByOverlayToken } from '@/lib/stream';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'أوفرلاي البث',
  robots: { index: false, follow: false },
};

// صفحة عامة ل OBS (Browser Source) — التوكن في الرابط هو الحماية،
// وأي توكن غلط بياخد 404 عادي من غير ما يبان إن الصفحة موجودة أصلًا.
export default async function OverlayPage({ params }) {
  params = await params; // Next 15: params is a Promise
  const cfg = await configByOverlayToken(params.token).catch(() => null);
  if (!cfg) notFound();
  return <OverlayClient token={params.token} />;
}
