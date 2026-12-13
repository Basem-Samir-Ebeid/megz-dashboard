import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
export const metadata = { title: 'سياسة الاسترجاع | M̷e̷G̷z̷', description: 'Refund policy for M̷e̷G̷z̷ subscriptions.' };
export default function Page() { return <LegalPage doc={LEGAL.refund} />; }
