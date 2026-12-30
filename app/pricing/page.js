import { redirect } from 'next/navigation';

// الأسعار قسم في الصفحة الرئيسية (#pricing) — /pricing بيحوّل ليه بدل 404.
// (فيه كمان redirect في next.config.js؛ الصفحة دي شبكة أمان لو التحويل ما اتطبقش.)
export default function PricingPage() {
  redirect('/?section=pricing#pricing');
}
