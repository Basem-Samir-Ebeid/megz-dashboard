import { AgencyAdmin } from '@/components/AgencyPanels';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'باقات الوكالات — إدارة M̷e̷G̷z̷' };

// للمالك بس: الـAPI بيتحقق من الدور + بوابة كلمة سر الأدمن قبل أي بيانات أو إجراء.
export default function AdminAgencyPage() {
  return (
    <main className="container">
      <AgencyAdmin />
    </main>
  );
}
