import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
export const metadata = { title: 'سياسة الاسترجاع | MeGz', description: 'Refund policy for MeGz subscriptions.' };
export default function Page() { return <LegalPage doc={LEGAL.refund} />; }
