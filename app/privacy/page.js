import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
export const metadata = { title: 'سياسة الخصوصية | M̷e̷G̷z̷', description: 'Privacy Policy for M̷e̷G̷z̷.' };
export default function Page() { return <LegalPage doc={LEGAL.privacy} />; }
