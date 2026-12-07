// صفحة التحقق عبر الويب: /verify/[token]
// بتعرض إشعار خصوصية عربي صريح الأول، والفحص مش بيشتغل غير لما العضو يدوس الزر بنفسه.
// لازم يكون مسجل دخول بنفس حساب Discord اللي البوت عمل له التوكن.
import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { isOwner } from '@/lib/platform';
import { findToken, tokenState } from '@/lib/webverify';
import VerifyButton from './VerifyButton';

export const dynamic = 'force-dynamic';

const STATE_MSG = {
  missing: 'رابط التحقق ده مش صالح. اطلب رابط جديد من البوت بأمر /verify-web start.',
  used: 'رابط التحقق ده اتستخدم خلاص. لو لسه مخلصتش، اطلب رابط جديد من البوت.',
  expired: 'رابط التحقق انتهت صلاحيته. اطلب رابط جديد من البوت بأمر /verify-web start.',
  wrong_user: 'رابط التحقق ده معمول لحساب Discord تاني غير اللي إنت مسجل بيه دخول دلوقتي. سجل دخول بالحساب الصح وافتح الرابط تاني.',
};

export default async function WebVerifyPage({ params }) {
  const { token } = await params;
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const row = await findToken(token).catch(() => null);
  const state = tokenState(row, s.user.id);

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container" style={{ maxWidth: 640 }}>
        <h1 style={{ textAlign: 'center' }}>🌐 التحقق عبر الويب</h1>
        {state !== 'ok' ? (
          <p style={{ textAlign: 'center', marginTop: 18 }}>❌ {STATE_MSG[state] || STATE_MSG.missing}</p>
        ) : (
          <>
            <div className="card" style={{ margin: '18px 0', lineHeight: 2 }}>
              <h3 style={{ marginTop: 0 }}>🔒 إشعار الخصوصية — إيه اللي بيحصل بالظبط؟</h3>
              <p>الصفحة دي جزء من تحقق سيرفر Discord اللي طلبته. لما تدوس زر «تشغيل الفحص» بيحصل الآتي:</p>
              <ul>
                <li>بنتأكد إن حساب Discord اللي إنت مسجل بيه هنا هو نفس الحساب اللي طلب التحقق في السيرفر.</li>
                <li>بنبص على عنوان الـIP بتاع اتصالك الحالي عشان نطلع منه <strong>إشارة واحدة بس</strong>: هل الاتصال جاي من VPN أو بروكسي أو سيرفر استضافة ولا لا (عن طريق خدمة ip-api.com).</li>
                <li>بنحسب <strong>درجة خطورة</strong> من 0 لـ100 من الإشارة دي + عمر حساب Discord بتاعك (دي بيانات Discord مشاركها معانا أصلًا لما سجلت دخول).</li>
                <li><strong>اللي بيتخزّن:</strong> الدرجة + نوع الإشارة + <strong>هاش SHA-256</strong> لعنوان الـIP + وقت الفحص. عنوان الـIP نفسه <strong>مش بيتخزّن أبدًا</strong> — الهاش ده مش ممكن يرجع منه العنوان الأصلي.</li>
                <li>النتيجة بتروح لبوت السيرفر: لو الدرجة قليلة هتاخد رتبة التحقق تلقائيًا، ولو عالية الإدارة هتراجع حسابك يدويًا.</li>
                <li>الفحص اختياري بالكامل: لو مش عايز تكمل، اقفل الصفحة واطلب من إدارة السيرفر طريقة تحقق تانية.</li>
              </ul>
            </div>
            <VerifyButton token={token} />
          </>
        )}
      </main>
    </>
  );
}
