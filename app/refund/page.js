import LegalPage from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
// صفحة تسويقية ثابتة (محتوى عربي من الكود، من غير جلسة/DB): SSG + ISR يومي.
// force-static بيخلي كوكي اللغة في الـlayout تتقرأ فاضية (عربي) فالصفحة تتكاش بأمان
// ومفيش أي حالة مستخدم بتتشارك. صفحات الداشبورد/الأدمن/المصادقة مش بتتكاش أبدًا.
export const dynamic = 'force-static';
export const revalidate = 86400;
export const metadata = { title: 'سياسة الاسترجاع | M̷e̷G̷z̷', description: 'Refund policy for M̷e̷G̷z̷ subscriptions.' };
export default function Page() { return <LegalPage doc={LEGAL.refund} />; }
