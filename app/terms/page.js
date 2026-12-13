import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
export const metadata = { title: 'شروط الاستخدام | M̷e̷G̷z̷', description: 'Terms of Service for M̷e̷G̷z̷.' };
export default function Page() { return <LegalPage doc={LEGAL.terms} />; }
