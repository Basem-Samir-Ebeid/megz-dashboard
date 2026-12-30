// قوالب سيرفرات جاهزة (Vetox-style): كتالوج عربي بيتبني فوق السيرفر الحالي
// بوضع الدمج (merge) بس — البوت بينشئ الناقص فقط ومبيحذفش ولا يعدّل أي حاجة موجودة.
// البنية: roles (name/color/hoist/staff/perms من قائمة آمنة) + categories فيها قنوات
// [الاسم] نصية، [الاسم,'v'] صوتية، [الاسم,'t',{topic,slow,mode}] بخصائص إضافية.
// mode: 'readonly' (الكل يقرأ ومحدش يكتب) أو 'staff' (إدارة بس تشوف).
// premium: true = القالب الوحيد اللي تطبيقه محتاج اشتراك نشط في أي خطة (بوابة سيرفر في route).
// الصلاحيات المسموحة للرتب محصورة في SAFE_PERMS — مفيش Administrator ولا ManageGuild
// ولا ManageRoles في أي قالب، والبوت بيرفض أي صلاحية برّه القائمة دي أصلًا.
export const SAFE_PERMS = [
  'ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AddReactions', 'EmbedLinks',
  'AttachFiles', 'Connect', 'Speak', 'Stream', 'UseVAD', 'ChangeNickname',
  'ManageMessages', 'ModerateMembers', 'KickMembers', 'MoveMembers', 'MentionEveryone',
];

const R = (name, color, opts = {}) => ({ name, color, ...opts });
const staff = (name, color, perms) => R(name, color, { hoist: true, staff: true, perms });
const MOD = ['ManageMessages', 'ModerateMembers', 'KickMembers', 'MoveMembers', 'ViewChannel', 'SendMessages', 'Connect', 'Speak'];

export const TEMPLATES = [
  {
    key: 'megz-vip', icon: '👑', title: 'MeGz vip', cat: 'مميز', premium: true,
    desc: 'القالب الرسمي الكامل لسيرفر MêGz: مجتمع وإسلاميات وجيمنج ورومات صوتية ملكية وموسيقى وبث ودعم — بنية ضخمة جاهزة بالدمج. 👑 للمشتركين في أي خطة.',
    roles: [
      R("Subscribers💸", 0x95a5a6),
      R("غير متحقق", 0x95a5a6),
      R("MeGz • Weekly Mind", 0x95a5a6),
      R("MeGz • Diamond", 0x65b5ed),
      R("MeGz • Platinum", 0x98c9c5),
      R("MeGz • Bronze", 0xb58e63),
      R("MeGz • Silver", 0xb5c0d0),
      R("MeGz • Gold", 0xe7c35d),
      R("⟿ | 𝐆𝐢𝐫𝐥𝐬 🎀", 0xe91e63, { hoist: true }),
      staff("⟿ | 𝐌𝐎𝐃𝐄𝐑𝐀𝐓𝐎𝐑 🎇", 0x140052, MOD),
      staff("⟿ | 𝐀𝐝𝐦𝐢𝐧𝐬 🎇", 0x1abc9c, MOD),
      R("⟿ | 𝐕𝐢𝐩 💎", 0x130e0e, { hoist: true }),
      staff("🛡️ Support Team", 0x95a5a6, MOD),
      R("BOT", 0x3498db, { hoist: true }),
      R("My partners🔥🔥", 0x992d22, { hoist: true }),
      staff("👑 Owner 👑", 0xa0000, MOD),
    ],
    categories: [
      { name: "📊・SERVER STATS", channels: [["All Members: 39", 'v', { mode: 'readonly' }], ["Members: 13", 'v', { mode: 'readonly' }], ["Bots: 26", 'v', { mode: 'readonly' }]] },
      { name: "📌・START HERE", channels: [["🫶・welcome"], ["👋・leaving"], ["🎭・roles", 't', { mode: 'readonly' }], ["📜・records-logs", 't', { mode: 'staff' }], ["💬・how-to-use"], ["📢・announcements", 't', { mode: 'readonly' }], ["🎫・open-ticket", 't', { mode: 'readonly' }], ["💎・server-boosts", 't', { mode: 'readonly' }], ["🤬・reporting"], ["🎨・design"], ["🖊️・support-applications"], ["✉️・reminders"], ["💡・summaries-rss"]] },
      { name: "💬・COMMUNITY", channels: [["💬・general"], ["❓・questions", 't', { mode: 'readonly' }], ["😂・memes"], ["💡・suggestions"], ["🏆・levels"], ["💰・giveaways"], ["🥳・birthday-wishes"], ["🤖・bot-commands"], ["🧠・chat-gpt"], ["🪢・lottery"], ["🗝️・verification", 't', { mode: 'staff' }]] },
      { name: "🕌🕋🤲🌙 Muslims", channels: [["💥・azkar", 't', { mode: 'readonly' }], ["📒・3lmny-aya", 't', { mode: 'readonly' }], ["🤲・ad3ya", 't', { mode: 'readonly' }], ["📓・quran_reels", 't', { mode: 'readonly' }], ["🕋・quran", 't', { mode: 'readonly' }], ["📿・prayer-times", 't', { mode: 'readonly' }], ["👳‍♂️・islamic-occasions", 't', { mode: 'readonly' }], ["🎈・daily-quiz", 't', { mode: 'readonly' }], ["🌙・khatma", 't', { mode: 'readonly' }], ["🕊・islamic-library", 't', { mode: 'readonly' }], ["🕌・Quran Radio", 'v']] },
      { name: "🎮・GAMING", channels: [["🎮・games"], ["🔫・pubg-chat"], ["🎯・find-a-squad"], ["🎲・bot-games"], ["🕵️・among-us-code"]] },
      { name: "👑・ROYAL VOICE: 0", channels: [["🖤・THE LAST ROOM", 'v'], ["🍷・MIDNIGHT CLUB", 'v'], ["⚡・HIGH VOLTAGE", 'v'], ["🥀・AFTER DARK", 'v'], ["🃏・WILD CARDS", 'v'], ["💀・NO MERCY", 'v'], ["🕵️・among-us", 'v']] },
      { name: "🔊・MeGz Voice: 1", channels: [["➕・create Duo", 'v'], ["➕・create Squad", 'v']] },
      { name: "🔒・PRIVATE", channels: [["🔊💥• MêGz 🔥", 'v', { mode: 'staff' }]] },
      { name: "🎵・MUSIC", channels: [["🎵・music-chat"], ["🎵・music-room", 'v']] },
      { name: "📺・STREAMS", channels: [["🔴・live-now"], ["📸・media", 't', { mode: 'readonly' }], ["📺・series-room", 'v'], ["🔴・megz-stream", 'v', { mode: 'staff' }], ["🔴・el-big-stream", 'v', { mode: 'staff' }]] },
      { name: "🎬・WATCH PARTY", channels: [["🎬・watch-chat", 't', { mode: 'readonly' }], ["🎬・movie-room", 'v'], ["🎬・action-movies", 'v', { mode: 'staff' }]] },
      { name: "🎀・GIRLS", channels: [["🎀・girls-chat", 't', { mode: 'staff' }], ["🎀・girls-voice", 'v', { mode: 'staff' }]] },
      { name: "🎫・SUPPORT", channels: [["⚡・closed-tickets", 't', { mode: 'readonly' }], ["🛡️・vip-support", 't', { mode: 'readonly' }], ["⚡・priority-help", 't', { mode: 'staff' }]] },
      { name: "🗂️・LEGACY", channels: [["📂・shadow-archives", 'v', { mode: 'staff' }], ["🔒・phantom-lounge", 'v', { mode: 'staff' }], ["🔒・sovereign-suite", 'v', { mode: 'staff' }]] },
      { name: "🛡️・STAFF", channels: [["🛡️・security-log", 't', { mode: 'staff' }], ["📣・bot-updates", 't', { mode: 'staff' }]] },
      { name: "🎙️・Radio", channels: [] },
      { name: "💤・AFK", channels: [["💤・AFK", 'v']] },
    ],
  },
  {
    key: 'gaming', icon: '🎮', title: 'سيرفر جيمنج', cat: 'ألعاب',
    desc: 'دردشة ولعب ورومات صوتية للفرق والسحوبات — الأساس الكامل لأي سيرفر ألعاب.',
    roles: [staff('👑 الإدارة', 0xf1c40f, MOD), staff('🛡️ المشرفين', 0xe74c3c, MOD),
      R('🎮 لاعب محترف', 0x9b59b6, { hoist: true }), R('⭐ عضو مميز', 0x3498db, { hoist: true }),
      R('👤 عضو', 0x95a5a6), R('🔇 معاقب', 0x2c3e50)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }], ['🎁・السحوبات']] },
      { name: '💬 | الدردشة', channels: [['💬・الدردشة-العامة'], ['🖼️・الميديا'], ['😂・الميمز'], ['🤖・أوامر-البوت'], ['🏆・الإنجازات']] },
      { name: '🎮 | اللعب', channels: [['🔍・البحث-عن-فريق'], ['🎯・التحديات'], ['📸・لقطات-اللعب']] },
      { name: '🔊 | الصوتيات', channels: [['🔊・لوبي', 'v'], ['🎮・فريق-1', 'v'], ['🎮・فريق-2', 'v'], ['🎧・استراحة', 'v'], ['🎵・الموسيقى', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }], ['🧾・السجلات', 't', { mode: 'staff' }], ['🎫・التذاكر']] },
    ],
  },
  {
    key: 'pubg-clan', icon: '🪖', title: 'كلان ببجي موبايل', cat: 'ألعاب',
    desc: 'تنظيم كلان ببجي: تجنيد وتدريب وبطولات ورومات سكواد جاهزة للرومات والاسكريمات.',
    roles: [staff('👑 قائد الكلان', 0xf39c12, MOD), staff('⚔️ نائب القائد', 0xe67e22, MOD),
      staff('🛡️ مشرف', 0xe74c3c, MOD), R('🏆 لاعب بطولات', 0x9b59b6, { hoist: true }),
      R('🎯 عضو كلان', 0x27ae60, { hoist: true }), R('🧪 تحت التجربة', 0x7f8c8d), R('👀 زائر', 0x95a5a6)],
    categories: [
      { name: '📢 | الكلان', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・قوانين-الكلان', 't', { mode: 'readonly' }], ['📣・إعلانات-الكلان', 't', { mode: 'readonly' }], ['📝・التقديم-للكلان']] },
      { name: '💬 | المجتمع', channels: [['💬・الدردشة'], ['🖼️・لقطات-ولقطات-فوز'], ['🔫・إعدادات-وحساسية'], ['🤖・أوامر-البوت']] },
      { name: '🏆 | البطولات', channels: [['🏆・البطولات-والرومات'], ['📅・جدول-التدريب', 't', { mode: 'readonly' }], ['📊・النتائج', 't', { mode: 'readonly' }]] },
      { name: '🔊 | السكوادات', channels: [['🔊・لوبي-الكلان', 'v'], ['🎯・سكواد-1', 'v'], ['🎯・سكواد-2', 'v'], ['🎯・سكواد-3', 'v'], ['🏋️・تدريب', 'v']] },
      { name: '🛡️ | القيادة', channels: [['👑・غرفة-القيادة', 't', { mode: 'staff' }], ['🧾・سجل-الأعضاء', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'streamer', icon: '📺', title: 'سيرفر ستريمر / صانع محتوى', cat: 'محتوى',
    desc: 'لليوتيوبر والستريمر: تنبيهات بث ومقاطع واقتراحات ورومات للمتابعين والمشتركين.',
    roles: [staff('👑 صاحب القناة', 0xe74c3c, MOD), staff('🛡️ مشرفين البث', 0x9b59b6, MOD),
      R('💎 مشترك مميز', 0xf1c40f, { hoist: true }), R('🔔 متابع', 0x3498db, { hoist: true }), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📺 | القناة', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['🔴・تنبيهات-البث', 't', { mode: 'readonly' }], ['🎬・أحدث-المقاطع', 't', { mode: 'readonly' }], ['📅・جدول-البث', 't', { mode: 'readonly' }]] },
      { name: '💬 | المتابعين', channels: [['💬・الدردشة'], ['💡・اقتراحات-المحتوى'], ['🎨・فن-المعجبين'], ['😂・ميمز-القناة'], ['🤖・أوامر-البوت']] },
      { name: '💎 | المميزين', channels: [['💎・غرفة-المميزين'], ['🎁・سحوبات-المشتركين']] },
      { name: '🔊 | الصوتيات', channels: [['🔊・لوبي', 'v'], ['🎮・لعب-مع-المتابعين', 'v'], ['🎧・استراحة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإشراف', 't', { mode: 'staff' }], ['🎫・التذاكر']] },
    ],
  },
  {
    key: 'community', icon: '💬', title: 'مجتمع وتواصل', cat: 'مجتمع',
    desc: 'سيرفر مجتمع عام: نقاشات واهتمامات وفعاليات ومساحة آمنة للتعارف.',
    roles: [staff('👑 الإدارة', 0x6c63ff, MOD), staff('🛡️ المشرفين', 0xe74c3c, MOD),
      R('⭐ عضو نشيط', 0xf39c12, { hoist: true }), R('👤 عضو', 0x95a5a6), R('🌱 عضو جديد', 0x2ecc71)],
    categories: [
      { name: '📢 | البداية', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['🙋・عرّف-بنفسك'], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '💬 | النقاش', channels: [['💬・الدردشة-العامة'], ['🗣️・موضوع-اليوم'], ['🖼️・الميديا'], ['🤖・أوامر-البوت']] },
      { name: '🎯 | الاهتمامات', channels: [['🎮・ألعاب'], ['🎬・أفلام-ومسلسلات'], ['📚・كتب'], ['⚽・رياضة'], ['🎵・موسيقى']] },
      { name: '🎉 | الفعاليات', channels: [['🎉・الفعاليات'], ['🎁・السحوبات'], ['🗳️・التصويتات']] },
      { name: '🔊 | الصوتيات', channels: [['🔊・دردشة-صوتية', 'v'], ['🎧・استراحة', 'v'], ['🎵・موسيقى-صوتية', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }], ['🎫・الدعم']] },
    ],
  },
  {
    key: 'study', icon: '📚', title: 'مذاكرة ودراسة', cat: 'تعليم',
    desc: 'سيرفر طلاب: مواد وملخصات وأسئلة ورومات مذاكرة صوتية بتركيز وهدوء.',
    roles: [staff('👑 الإدارة', 0x2980b9, MOD), staff('🧑‍🏫 مشرفين', 0x16a085, MOD),
      R('🎓 طالب متفوق', 0xf1c40f, { hoist: true }), R('📖 طالب', 0x3498db), R('👀 زائر', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📅・جدول-المحاضرات', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '📚 | المواد', channels: [['🔢・رياضيات'], ['🧪・علوم'], ['🌍・لغات'], ['💻・برمجة'], ['📝・ملخصات-ومذكرات']] },
      { name: '❓ | المساعدة', channels: [['❓・أسئلة-وأجوبة'], ['🤝・مساعدة-زملاء'], ['🎯・تحديات-يومية']] },
      { name: '💬 | الاستراحة', channels: [['💬・دردشة-خفيفة'], ['☕・استراحة']] },
      { name: '🔊 | المذاكرة الصوتية', channels: [['🔇・مذاكرة-صامتة', 'v'], ['📖・مذاكرة-جماعية', 'v'], ['🧑‍🏫・شرح-مباشر', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'store', icon: '🛒', title: 'متجر ودعم فني', cat: 'أعمال',
    desc: 'متجر رقمي متكامل: منتجات وطلبات وتذاكر دعم وآراء عملاء وسجل مبيعات للإدارة.',
    roles: [staff('👑 صاحب المتجر', 0xf39c12, MOD), staff('🛡️ فريق الدعم', 0xe67e22, MOD),
      R('💎 عميل VIP', 0x9b59b6, { hoist: true }), R('🛍️ عميل', 0x27ae60, { hoist: true }), R('👤 زائر', 0x95a5a6)],
    categories: [
      { name: '🛒 | المتجر', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['🛍️・المنتجات', 't', { mode: 'readonly' }], ['💰・الأسعار-والعروض', 't', { mode: 'readonly' }], ['⭐・آراء-العملاء'], ['❓・الأسئلة-الشائعة', 't', { mode: 'readonly' }]] },
      { name: '🎫 | الطلبات والدعم', channels: [['🎫・افتح-تذكرة'], ['📦・حالة-الطلبات'], ['🛠️・الدعم-الفني']] },
      { name: '💬 | المجتمع', channels: [['💬・الدردشة'], ['🎁・العروض-والسحوبات'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['🔊・لوبي', 'v'], ['🎧・دعم-صوتي', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }], ['🧾・سجل-المبيعات', 't', { mode: 'staff' }], ['📋・الطلبات-الداخلية', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'islamic', icon: '🕌', title: 'مجتمع إسلامي', cat: 'مجتمع',
    desc: 'مساحة هادئة: قرآن وأذكار ودروس وفتاوى ورومات تلاوة — مع إذاعة القرآن من M̷e̷G̷z̷.',
    roles: [staff('👑 الإدارة', 0x1e8449, MOD), staff('🛡️ المشرفين', 0x148f77, MOD),
      R('📖 حافظ', 0xf1c40f, { hoist: true }), R('🌙 طالب علم', 0x2ecc71, { hoist: true }), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '🕌 | البداية', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '📖 | القرآن والذكر', channels: [['📻・إذاعة-القرآن'], ['🌅・أذكار-الصباح', 't', { mode: 'readonly' }], ['🌇・أذكار-المساء', 't', { mode: 'readonly' }], ['🤲・أدعية'], ['📿・ورد-يومي']] },
      { name: '🎓 | العلم الشرعي', channels: [['📚・دروس-ومحاضرات'], ['❓・أسئلة-شرعية'], ['🕌・فقه-وعبادات'], ['🌙・السيرة-النبوية']] },
      { name: '💬 | التواصل', channels: [['💬・الدردشة'], ['🤝・نصائح-وتجارب']] },
      { name: '🔊 | الصوتيات', channels: [['📖・تلاوة-وتسميع', 'v'], ['🎧・استراحة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'anime', icon: '🌸', title: 'أنمي ومانجا', cat: 'ترفيه',
    desc: 'لمحبي الأنمي: حلقات ونقاشات وترشيحات وفن ورسومات ورومات مشاهدة جماعية.',
    roles: [staff('👑 الإدارة', 0xe91e63, MOD), staff('🛡️ المشرفين', 0x9c27b0, MOD),
      R('🌸 أوتاكو', 0xff80ab, { hoist: true }), R('🎨 رسام', 0x00bcd4, { hoist: true }), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '🌸 | الأنمي', channels: [['💬・نقاش-الحلقات'], ['⭐・ترشيحات'], ['🔥・أنمي-الموسم'], ['📖・مانجا'], ['⚠️・حرق-سبويلر']] },
      { name: '🎨 | الإبداع', channels: [['🎨・رسومات-الأعضاء'], ['🖼️・خلفيات-وصور'], ['🎵・أغاني-أنمي']] },
      { name: '💬 | الدردشة', channels: [['💬・الدردشة-العامة'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['🍿・مشاهدة-جماعية', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'football', icon: '⚽', title: 'كرة قدم ورياضة', cat: 'رياضة',
    desc: 'مباريات مباشرة وتوقعات وأخبار انتقالات ونقاشات الدوريات والمنتخبات.',
    roles: [staff('👑 الإدارة', 0x27ae60, MOD), staff('🛡️ المشرفين', 0xe74c3c, MOD),
      R('🏆 خبير توقعات', 0xf1c40f, { hoist: true }), R('⚽ مشجع', 0x3498db), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📅・جدول-المباريات', 't', { mode: 'readonly' }]] },
      { name: '⚽ | المباريات', channels: [['🔴・مباشر-المباريات'], ['🎯・التوقعات'], ['📊・النتائج-والترتيب', 't', { mode: 'readonly' }]] },
      { name: '📰 | الأخبار', channels: [['📰・أخبار-الكرة'], ['🔁・الانتقالات'], ['🇪🇬・الدوري-المصري'], ['🌍・الدوريات-العالمية']] },
      { name: '💬 | النقاش', channels: [['💬・الدردشة'], ['😂・ميمز-كروية'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['📺・مشاهدة-المباراة', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'dev', icon: '💻', title: 'برمجة وتقنية', cat: 'تعليم',
    desc: 'مجتمع مطورين: لغات وأطر ومشاريع ومساعدة برمجية وفرص عمل ومصادر تعلم.',
    roles: [staff('👑 الإدارة', 0x2c3e50, MOD), staff('🛡️ المشرفين', 0xe74c3c, MOD),
      R('🧑‍💻 مطور', 0x3498db, { hoist: true }), R('🎨 مصمم', 0xe91e63, { hoist: true }),
      R('🌱 مبتدئ', 0x2ecc71), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📚・مصادر-التعلم', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '💻 | البرمجة', channels: [['🌐・تطوير-ويب'], ['📱・تطبيقات'], ['🤖・ذكاء-اصطناعي'], ['🗄️・قواعد-بيانات'], ['❓・مساعدة-برمجية']] },
      { name: '🚀 | المشاريع والعمل', channels: [['🚀・عرض-المشاريع'], ['💼・فرص-عمل'], ['🤝・ابحث-عن-شريك']] },
      { name: '💬 | الدردشة', channels: [['💬・الدردشة'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['🧑‍💻・برمجة-جماعية', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'music', icon: '🎵', title: 'موسيقى وطرب', cat: 'ترفيه',
    desc: 'سيرفر موسيقى: طلبات ورومات استماع وقوائم تشغيل واكتشاف أغاني جديدة.',
    roles: [staff('👑 الإدارة', 0x8e44ad, MOD), staff('🛡️ المشرفين', 0xe74c3c, MOD),
      R('🎧 دي جي', 0xf39c12, { hoist: true }), R('🎵 مستمع', 0x9b59b6), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '🎵 | الموسيقى', channels: [['🎶・طلبات-الأغاني'], ['📃・قوائم-التشغيل'], ['🔥・اكتشاف-جديد'], ['🎤・كلمات-أغاني']] },
      { name: '💬 | الدردشة', channels: [['💬・الدردشة'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | رومات الاستماع', channels: [['🎧・استماع-1', 'v'], ['🎧・استماع-2', 'v'], ['🎤・كاريوكي', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'friends', icon: '👥', title: 'أصحاب وشلة', cat: 'مجتمع',
    desc: 'سيرفر صغير وخفيف للشلة: دردشة وصور ورومات صوتية للسهر واللعب.',
    roles: [staff('👑 صاحب السيرفر', 0xf1c40f, MOD), R('⭐ الشلة', 0x3498db, { hoist: true }), R('👤 ضيف', 0x95a5a6)],
    categories: [
      { name: '💬 | الشلة', channels: [['💬・الدردشة'], ['🖼️・صور-وميديا'], ['😂・ميمز'], ['🤖・أوامر-البوت']] },
      { name: '🎮 | اللعب', channels: [['🎮・تنظيم-اللعب'], ['🏆・نتائج-وتحديات']] },
      { name: '🔊 | السهرة', channels: [['🔊・السهرة', 'v'], ['🎮・لعب', 'v'], ['🎵・موسيقى-صوتية', 'v']] },
    ],
  },
  {
    key: 'rp', icon: '🎭', title: 'رول بلاي (RP)', cat: 'ألعاب',
    desc: 'سيرفر تمثيل أدوار: تقديمات شخصيات وقوانين RP ورومات داخل وخارج الشخصية.',
    roles: [staff('👑 الإدارة', 0xc0392b, MOD), staff('🛡️ مشرفين RP', 0xe67e22, MOD),
      R('🎭 ممثل معتمد', 0x9b59b6, { hoist: true }), R('🧪 تحت التجربة', 0x7f8c8d), R('👀 متفرج', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・قوانين-الرول-بلاي', 't', { mode: 'readonly' }], ['📝・التقديم'], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '🎭 | داخل الشخصية', channels: [['🏙️・المدينة'], ['🚓・الشرطة'], ['🏥・المستشفى'], ['💼・الأعمال']] },
      { name: '💬 | خارج الشخصية', channels: [['💬・دردشة-عامة'], ['❓・مساعدة'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['🎭・رول-بلاي-صوتي', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }], ['🎫・التقارير']] },
    ],
  },
  {
    key: 'design', icon: '🎨', title: 'تصميم وفن', cat: 'محتوى',
    desc: 'مجتمع مصممين وفنانين: معرض أعمال ونقد بنّاء وطلبات ومسابقات وموارد مجانية.',
    roles: [staff('👑 الإدارة', 0xe91e63, MOD), staff('🛡️ المشرفين', 0x9c27b0, MOD),
      R('🎨 مصمم', 0x00bcd4, { hoist: true }), R('🖌️ رسام', 0xff9800, { hoist: true }), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・القوانين', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '🎨 | المعرض', channels: [['🖼️・معرض-الأعمال'], ['🔍・نقد-وتقييم'], ['🏆・مسابقات-التصميم']] },
      { name: '🛠️ | الموارد والطلبات', channels: [['📦・موارد-مجانية'], ['📝・طلبات-تصميم'], ['❓・مساعدة-تصميم']] },
      { name: '💬 | الدردشة', channels: [['💬・الدردشة'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['🎨・تصميم-جماعي', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'business', icon: '💼', title: 'شركة وفريق عمل', cat: 'أعمال',
    desc: 'سيرفر داخلي لفريق: إعلانات واجتماعات ومهام وأقسام ورومات اجتماعات صوتية.',
    roles: [staff('👑 المدير', 0x2c3e50, MOD), staff('🧑‍💼 رؤساء أقسام', 0x2980b9, MOD),
      R('👨‍💻 موظف', 0x27ae60, { hoist: true }), R('🧪 متدرب', 0xf39c12), R('👀 ضيف', 0x95a5a6)],
    categories: [
      { name: '📢 | الشركة', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📣・إعلانات-الشركة', 't', { mode: 'readonly' }], ['📅・الاجتماعات', 't', { mode: 'readonly' }], ['📚・سياسات-العمل', 't', { mode: 'readonly' }]] },
      { name: '💼 | العمل', channels: [['✅・المهام'], ['📊・تقارير-الأقسام'], ['💡・أفكار-ومقترحات'], ['❓・دعم-تقني-داخلي']] },
      { name: '💬 | التواصل', channels: [['💬・دردشة-الفريق'], ['☕・استراحة']] },
      { name: '🔊 | الاجتماعات', channels: [['🧑‍💼・اجتماع-عام', 'v'], ['👥・اجتماع-قسم', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }], ['🧾・ملفات-داخلية', 't', { mode: 'staff' }]] },
    ],
  },
  {
    key: 'giveaway-events', icon: '🎉', title: 'فعاليات وسحوبات', cat: 'ترفيه',
    desc: 'سيرفر فعاليات: سحوبات ومسابقات وبطولات خفيفة وجوائز وإعلانات فائزين.',
    roles: [staff('👑 الإدارة', 0xf39c12, MOD), staff('🛡️ منظمي الفعاليات', 0xe67e22, MOD),
      R('🏆 فائز', 0xf1c40f, { hoist: true }), R('🎉 مشارك', 0x9b59b6), R('👤 عضو', 0x95a5a6)],
    categories: [
      { name: '📢 | المعلومات', channels: [['👋・الترحيب', 't', { mode: 'readonly' }], ['📜・قوانين-السحوبات', 't', { mode: 'readonly' }], ['📣・الإعلانات', 't', { mode: 'readonly' }]] },
      { name: '🎉 | الفعاليات', channels: [['🎁・السحوبات'], ['🏆・المسابقات'], ['🥇・الفائزين', 't', { mode: 'readonly' }], ['📅・جدول-الفعاليات', 't', { mode: 'readonly' }]] },
      { name: '💬 | الدردشة', channels: [['💬・الدردشة'], ['🤖・أوامر-البوت']] },
      { name: '🔊 | الصوتيات', channels: [['🎉・فعالية-صوتية', 'v'], ['🔊・دردشة', 'v']] },
      { name: '🛡️ | الإدارة', channels: [['🛡️・غرفة-الإدارة', 't', { mode: 'staff' }], ['🎫・استلام-الجوائز']] },
    ],
  },
];

export const getTemplate = (key) => TEMPLATES.find((t) => t.key === key) || null;

export function templateCounts(t) {
  const channels = t.categories.reduce((n, c) => n + c.channels.length, 0);
  const voice = t.categories.reduce((n, c) => n + c.channels.filter((ch) => ch[1] === 'v').length, 0);
  return {
    categories: t.categories.length, channels, text: channels - voice, voice,
    roles: t.roles.length,
    size: channels <= 12 ? 'صغير' : channels <= 18 ? 'متوسط' : 'كبير',
  };
}

// تطبيع الاسم للمقارنة مع الموجود (دمج): من غير مسافات زايدة وبأحرف صغيرة
export const normName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '-');
