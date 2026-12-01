// نصوص الخصوصية والشروط (مسودة للمراجعة). {CONTACT} و{SUPPORT} بتتبدل من إعدادات المنصة.
export const UPDATED = '2026-11-30';
export const LEGAL = {
  privacy: {
    ar: { title: 'سياسة الخصوصية', intro: 'MeGz بوت ديسكورد ولوحة تحكم. الصفحة دي بتشرح إيه البيانات اللي بنجمعها وليه وإزاي تمسحها.', sections: [
      ['البيانات اللي بنخزّنها', 'ID حساب ديسكورد واسم المستخدم وصورته، وإعدادات السيرفر اللي بيحطها الإدارة من اللوحة، وبيانات الخدمات اللي بتفعّلها الإدارة: المستويات والنقاط والكوينز والاقتصاد، التحذيرات وأسبابها، التذاكر والبلاغات والتقديمات وطلبات الاستئناف ورسائل الإدارة والمودميل (ونسخ محادثاتها)، أعياد الميلاد، حالة AFK والتذكيرات، إحصائيات الدعوات، وسجل أحداث السيرفر اللي تفعّله الإدارة. في الاشتراكات اليدوية بنخزّن رقم المرجع وصورة إيصال الدفع.'],
      ['اللي مش بنخزّنه', 'مش بنخزّن محتوى الرسائل العادية في السيرفرات. البوت بيقراها لحظيًا عشان الأوامر والحماية والمستويات والردود التلقائية وبس. الاستثناء: رسائل الخدمات اللي ذكرناها فوق (تذاكر، مودميل، رسائل الإدارة، استئناف) بتتخزّن كجزء من الخدمة.'],
      ['ليه بنستخدمها', 'عشان نشغّل الخدمات اللي الإدارة فعّلتها، ونحمي السيرفر، ونتأكد من الاشتراكات، ونصلّح الأعطال. مش بنبيع بياناتك ولا بنستخدمها للإعلانات.'],
      ['جهات خارجية', 'ديسكورد (تسجيل الدخول والتشغيل). استضافة الموقع وقاعدة البيانات عند مزوّدين تجاريين. خدمة الذكاء الاصطناعي: لو الإدارة فعّلتها، الرسالة اللي بتكلّم بيها البوت بتتبعت لمزوّد الذكاء الاصطناعي عشان يرد. خدمة الترجمة: النص اللي بتترجمه بيتبعت لخدمة ترجمة جوجل. تنبيهات يوتيوب وتويتش بتستخدم نقاطهم العامة ومبنبعتش ليهم بيانات أعضاء.'],
      ['تسجيل الدخول للوحة', 'بنستخدم تسجيل الدخول بديسكورد (identify وguilds) عشان نعرف السيرفرات اللي تقدر تديرها. بنخزّن جلسة في كوكي لحد ما تسجّل خروج أو تنتهي.'],
      ['الاحتفاظ بالبيانات', 'بنحتفظ بالبيانات طول ما البوت في السيرفر. لو طردت البوت وعايز بيانات السيرفر تتمسح، اتواصل معانا. سجلات الدفع بتتحفظ للمحاسبة.'],
      ['حقوقك', 'تقدر تمسح بياناتك الشخصية من كل السيرفرات بأمر /forgetme في ديسكورد (بيطلب تأكيد). السجلات اللي بتتحفظ للمحاسبة (الدفع) مش بتتمسح بالأمر ده. ولأي طلب تاني (نسخة من بياناتك، تصحيح، مسح سيرفر كامل) كلّمنا على {CONTACT}.'],
      ['الأطفال', 'ديسكورد بيشترط سن 13 سنة على الأقل. مش بنجمع بيانات عن قصد من اللي أقل من كده.'],
      ['التغييرات', 'ممكن نحدّث السياسة دي، وتاريخ آخر تحديث مكتوب فوق. التغييرات الكبيرة بنعلنها في سيرفر الدعم.'],
      ['التواصل', 'للاستفسارات: {CONTACT} أو سيرفر الدعم {SUPPORT}.'],
    ] },
    en: { title: 'Privacy Policy', intro: 'MeGz is a Discord bot and web dashboard. This page explains what data we collect, why, and how you can delete it.', sections: [
      ['Data we store', 'Your Discord account ID, username and avatar; server settings configured by admins; and data for the features admins turn on: levels, points, coins and economy; warnings and their reasons; tickets, reports, applications, ban appeals, staff messages and modmail (including their transcripts); birthdays; AFK status and reminders; invite statistics; and event logs if enabled. For manual subscriptions we store the payment reference and receipt image.'],
      ['What we do not store', 'We do not store ordinary chat messages. The bot reads them in real time only for commands, protection, levels and auto-replies. The exception is the features listed above (tickets, modmail, staff messages, appeals), whose messages are stored as part of the feature.'],
      ['Why we use it', 'To run the features server admins enabled, protect servers, verify subscriptions and fix problems. We do not sell your data or use it for advertising.'],
      ['Third parties', 'Discord (login and operation). Commercial providers for website hosting and the database. AI provider: if admins enable AI chat, the message you send to the bot is sent to the AI provider to generate a reply. Translation: text you translate is sent to Google Translate. YouTube and Twitch alerts use their public endpoints and send no member data.'],
      ['Dashboard login', 'We use Discord login (identify and guilds scopes) to find the servers you can manage. A session cookie is kept until you log out or it expires.'],
      ['Retention', 'We keep data while the bot is in the server. If you remove the bot and want the server data deleted, contact us. Payment records are kept for accounting.'],
      ['Your rights', 'You can delete your personal data from all servers with the /forgetme command in Discord (it asks for confirmation). Records kept for accounting (payments) are not removed by it. For anything else (a copy of your data, corrections, deleting a whole server), contact {CONTACT}.'],
      ['Children', 'Discord requires users to be at least 13. We do not knowingly collect data from anyone younger.'],
      ['Changes', 'We may update this policy; the last update date is shown above. Major changes are announced in the support server.'],
      ['Contact', 'Questions: {CONTACT} or the support server {SUPPORT}.'],
    ] },
  },
  refund: {
    updated: '2026-12-01',
    ar: { title: 'سياسة الاسترجاع', intro: 'الدفع في MeGz بيتم يدوي عن طريق تحويل InstaPay، والاشتراك بيتفعّل بعد ما نراجع الإيصال ونتأكد من التحويل.', sections: [
      ['قبل التفعيل', 'لو دفعت وطلبك لسه مستني المراجعة، تقدر تلغي الطلب في أي وقت وفلوسك بترجع كاملة على نفس رقم InstaPay اللي حوّلت منه.'],
      ['بعد التفعيل', 'لو الاشتراك اتفعّل على سيرفرك بالفعل، المبلغ مش بيترجع، لأن الخدمة اتقدمت. لو حصلت مشكلة تقنية منعت الخدمة تمامًا لمدة أكتر من 3 أيام متواصلة، بنعوّضك بإضافة نفس المدة على اشتراكك أو بنرجعلك قيمة الأيام المتبقية - حسب اللي يناسبك.'],
      ['الغلط في التحويل', 'لو حوّلت مبلغ غلط أو لرقم تاني، كلمنا فورًا بإيصال التحويل وحنراجع الحالة ونرجع المبلغ لو التحويل ماتستخدمش في أي تفعيل.'],
      ['أكواد الاشتراك', 'الأكواد المجانية أو المشتراة من أي حد غير القناة الرسمية مش مسؤوليتنا، ومش بتسترجع.'],
      ['إزاي تطلب استرجاع', 'ابعتلنا على لينك التواصل الموجود في صفحة الاشتراك مع رقم العملية أو الإيصال، وبنرد خلال 48 ساعة كحد أقصى.'],
    ] },
    en: { title: 'Refund Policy', intro: 'MeGz payments are manual InstaPay transfers, and subscriptions activate after we review the receipt and confirm the transfer.', sections: [
      ['Before activation', 'If you paid and your request is still pending review, you can cancel it at any time and your money is returned in full to the same InstaPay number you sent from.'],
      ['After activation', 'Once the subscription is activated on your server, the amount is not refundable because the service has been delivered. If a technical issue fully blocks the service for more than 3 consecutive days, we compensate you by adding the same duration to your subscription or refunding the remaining days - whichever you prefer.'],
      ['Wrong transfer', 'If you transferred the wrong amount or to the wrong number, contact us immediately with the transfer receipt and we will review the case and refund the amount if the transfer was not used in any activation.'],
      ['Subscription codes', 'Free codes or codes bought from anyone outside the official channel are not our responsibility and are not refundable.'],
      ['How to request a refund', 'Message us through the contact link on the subscription page with the transaction number or receipt, and we reply within 48 hours at most.'],
    ] },
  },
  terms: {
    ar: { title: 'شروط الاستخدام', intro: 'باستخدامك MeGz (البوت أو اللوحة) أنت موافق على الشروط دي.', sections: [
      ['الاستخدام المسموح', 'لازم تلتزم بشروط ديسكورد وإرشادات المجتمع. ممنوع استخدام البوت في إزعاج الأعضاء أو إرسال محتوى مخالف أو محاولة استغلال البوت أو اللوحة أو تعطيلهما.'],
      ['مسؤولية الإدارة', 'إدارة السيرفر مسؤولة عن طريقة استخدامها للبوت في سيرفرها وعن إبلاغ أعضائها بالبيانات اللي بتجمعها الخدمات اللي فعّلتها (زي المودميل والتذاكر).'],
      ['الاشتراكات', 'الخدمات المدفوعة بتتفعّل للسيرفر للمدة المكتوبة وقت الاشتراك. الدفع حاليًا يدوي (InstaPay) وبعد مراجعة الإيصال. طلبات الاسترجاع بتتراجع حالة بحالة عن طريق الدعم.'],
      ['التوفر', 'بنبذل جهدنا إن البوت يشتغل دايمًا لكن مش بنضمن إنه يكون متاح من غير انقطاع، وممكن نغيّر الميزات أو نوقف بعضها.'],
      ['إيقاف الخدمة', 'نقدر نمنع سيرفر أو مستخدم من استخدام البوت لو خالف الشروط. وإنت تقدر توقف الاستخدام في أي وقت بطرد البوت.'],
      ['حدود المسؤولية', 'البوت بيتقدم "زي ما هو" من غير ضمانات. مش مسؤولين عن أي خسارة ناتجة عن استخدامه أو انقطاعه، في الحدود اللي بيسمح بيها القانون.'],
      ['الخصوصية', 'استخدامك للبوت خاضع لسياسة الخصوصية.'],
      ['التغييرات والتواصل', 'ممكن نعدّل الشروط، واستمرارك في الاستخدام معناه موافقتك. للتواصل: {CONTACT} أو {SUPPORT}.'],
    ] },
    en: { title: 'Terms of Service', intro: 'By using MeGz (the bot or the dashboard) you agree to these terms.', sections: [
      ['Acceptable use', 'You must follow the Discord Terms of Service and Community Guidelines. Do not use the bot to harass members, send prohibited content, or abuse, exploit or disrupt the bot or the dashboard.'],
      ['Server admin responsibility', 'Server admins are responsible for how they use the bot in their server and for telling their members about the data collected by the features they enable (for example modmail and tickets).'],
      ['Subscriptions', 'Paid features are enabled for the server for the period stated when subscribing. Payment is currently manual (InstaPay) and activated after the receipt is reviewed. Refund requests are reviewed case by case through support.'],
      ['Availability', 'We try to keep the bot running but do not guarantee uninterrupted service, and we may change or remove features.'],
      ['Suspension', 'We may block a server or user who breaks these terms. You can stop using the bot at any time by removing it.'],
      ['Limitation of liability', 'The bot is provided "as is" without warranties. To the extent allowed by law, we are not liable for any loss resulting from its use or downtime.'],
      ['Privacy', 'Your use of the bot is subject to the Privacy Policy.'],
      ['Changes and contact', 'We may update these terms; continued use means you accept them. Contact: {CONTACT} or {SUPPORT}.'],
    ] },
  },
};
