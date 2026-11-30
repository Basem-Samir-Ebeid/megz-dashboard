import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
export const metadata = { title: 'سياسة الخصوصية | MeGz', description: 'Privacy Policy for MeGz.' };
export default function Page() { return <LegalPage doc={LEGAL.privacy} />; }
