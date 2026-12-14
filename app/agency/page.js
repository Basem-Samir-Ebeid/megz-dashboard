import { redirect } from 'next/navigation';

// باقات الوكالات اتشالت بقرار المالك — أي رابط قديم يروح للأسعار.
export default function AgencyPage() {
  redirect('/#pricing');
}
