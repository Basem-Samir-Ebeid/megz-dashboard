import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
// صفحة قانونية ديناميكية عمدًا: ترتيب اللغات بيتبع كوكي لغة المستخدم (LegalPage)،
// فمش بتتكاش HTML مشترك — المحتوى نفسه ثابت في lib/legal.js.
export const metadata = { title: 'شروط الاستخدام | M̷e̷G̷z̷', description: 'Terms of Service for M̷e̷G̷z̷.' };
export default function Page() { return <LegalPage doc={LEGAL.terms} />; }
