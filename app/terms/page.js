import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
export const metadata = { title: 'شروط الاستخدام | MeGz', description: 'Terms of Service for MeGz.' };
export default function Page() { return <LegalPage doc={LEGAL.terms} />; }
