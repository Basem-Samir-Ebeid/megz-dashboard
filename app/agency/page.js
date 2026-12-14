import { AgencyCheckout } from '@/components/AgencyPanels';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'باقات الوكالات — M̷e̷G̷z̷',
  description: 'باقة واحدة تغطي كل سيرفراتك بفاتورة InstaPay واحدة، والتفعيل على الكل مرة واحدة.',
};

export default function AgencyPage() {
  return (
    <main className="container">
      <AgencyCheckout />
    </main>
  );
}
